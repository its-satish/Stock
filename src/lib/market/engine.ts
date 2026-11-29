// ─── MarketEngine ─────────────────────────────────────────────────────────────
// Singleton that owns all market state:
//   • startup sweep   — 15m candles for the whole universe (concurrency pool)
//   • spark refresh   — light quote poll every 60s (batched, ~6 requests)
//   • rotating sweep  — full 15m candle refresh, ~20 symbols/min, oldest first
//   • on-demand TF    — chart candles for any registered timeframe (5m…1D),
//                       fetched on first view + 90s TTL, sim fallback per TF
// Every symbol degrades to deterministic sim data if Yahoo fails for it.

import { UNIVERSE_CLEAN, bySymbol } from "./universe";
import { fetchCandles, fetchSparks, runPool } from "./yahoo";
import { simCandles, simQuote, simTfBase } from "./sim";
import { TF_SPEC, aggregateCandles, isTimeframe, type Timeframe } from "./timeframes";
import { analyze, computeBuildUp, computePivots } from "../smc";
import type { Analysis, Candle, DataMode, EngineStatus, Quote, SymbolRow, SymbolState } from "./types";

const SPARK_BATCH = 40;
const ROTATE_PER_MIN = 20;
const QUOTE_TTL_MS = 60_000;
const CANDLE15_TTL_MS = 5 * 60_000;
const CANDLE5_TTL_MS = 90_000;

interface TfBundle {
  candles: Candle[]; // chart-timeframe bars (aggregated when factor > 1)
  base: Candle[]; // pre-aggregation bars — session pivots derive from these
  mode: DataMode;
  at: number;
}

interface EngineStore {
  states: Map<string, SymbolState>;
  analysisCache: Map<string, { analysis: Analysis; key: string }>;
  tfCache: Map<string, TfBundle>;
  tfAnalysis: Map<string, { analysis: Analysis; key: string }>;
  rowCache: Map<string, { row: SymbolRow; at: number }>;
  startedAt: number;
  lastSweepAt: number | null;
  nextRefreshAt: number;
  warming: boolean;
  timers: NodeJS.Timeout[];
  sparkFailStreak: number;
}

const g = globalThis as unknown as { __obEngine?: EngineStore };

function store(): EngineStore {
  if (!g.__obEngine) {
    g.__obEngine = {
      states: new Map(),
      analysisCache: new Map(),
      tfCache: new Map(),
      tfAnalysis: new Map(),
      rowCache: new Map(),
      startedAt: 0,
      lastSweepAt: null,
      nextRefreshAt: Date.now() + QUOTE_TTL_MS,
      warming: false,
      timers: [],
      sparkFailStreak: 0,
    };
  }
  // backfill maps added in newer builds — the globalThis singleton survives
  // hot reloads, so its shape may lag behind the current code
  const s = g.__obEngine;
  if (!s.tfCache) s.tfCache = new Map();
  if (!s.tfAnalysis) s.tfAnalysis = new Map();
  return s;
}

function ensureState(symbol: string): SymbolState {
  const s = store();
  let st = s.states.get(symbol);
  if (!st) {
    const u = bySymbol.get(symbol);
    st = {
      symbol,
      name: u?.name ?? symbol,
      candles15: [],
      candles5: [],
      quote: null,
      candlesUpdatedAt: 0,
      dataMode: "sim",
    };
    s.states.set(symbol, st);
  }
  return st;
}

// ─── engine lifecycle ─────────────────────────────────────────────────────────

export function startEngine(): void {
  const s = store();
  if (s.timers.length > 0) return; // already running
  s.startedAt = Date.now();
  s.warming = true;

  // initial full sweep in the background
  void (async () => {
    const symbols = UNIVERSE_CLEAN.map((u) => u.symbol);
    await runPool(symbols, 6, async (sym) => {
      await refreshSymbol15(sym, true);
    });
    s.warming = false;
    s.lastSweepAt = Date.now();
  })();

  // quote poll every 60s
  const t1 = setInterval(() => void sparkRefresh(), QUOTE_TTL_MS);
  // rotating candle refresh every 60s
  const t2 = setInterval(() => void rotateRefresh(), QUOTE_TTL_MS + 5_000);
  t1.unref?.();
  t2.unref?.();
  s.timers.push(t1, t2);
}

function istNowParts() {
  const d = new Date(Date.now() + 330 * 60000);
  const hh = String(d.getUTCHours()).padStart(2, "0");
  const mm = String(d.getUTCMinutes()).padStart(2, "0");
  const ss = String(d.getUTCSeconds()).padStart(2, "0");
  const dow = d.getUTCDay();
  const mins = d.getUTCHours() * 60 + d.getUTCMinutes();
  const open = dow >= 1 && dow <= 5 && mins >= 555 && mins <= 930; // 9:15–15:30 IST
  return { istTime: `${hh}:${mm}:${ss} IST`, marketOpen: open };
}

// ─── refreshers ───────────────────────────────────────────────────────────────

async function refreshSymbol15(symbol: string, initial = false): Promise<void> {
  const u = bySymbol.get(symbol);
  if (!u) return;
  const st = ensureState(symbol);
  try {
    const data = await fetchCandles(u.yahoo, "15m", "5d");
    st.candles15 = data.candles;
    const last = data.candles[data.candles.length - 1];
    const prevClose = data.meta.prevClose ?? (data.candles.length > 25 ? data.candles[data.candles.length - 26].close : undefined);
    st.quote = {
      symbol,
      name: u.name,
      price: data.meta.price ?? last.close,
      prevClose: prevClose ?? last.close,
      changePct: prevClose ? Math.round(((last.close - prevClose) / prevClose) * 10000) / 100 : 0,
      dayHigh: data.meta.dayHigh ?? Math.max(...data.candles.map((c) => c.high)),
      dayLow: data.meta.dayLow ?? Math.min(...data.candles.map((c) => c.low)),
      updatedAt: Date.now(),
    };
    st.candlesUpdatedAt = Date.now();
    st.dataMode = "live";
    st.fetchError = undefined;
  } catch (e) {
    st.fetchError = String(e).slice(0, 80);
    if (st.candles15.length === 0 || st.dataMode === "sim" || !st.quote) {
      applySim(symbol);
    }
    if (!initial) throw e;
  }
}

function applySim(symbol: string) {
  const st = ensureState(symbol);
  const q = simQuote(symbol);
  st.candles15 = simCandles(symbol, 15, 25 * 2, 0);
  st.quote = { symbol, name: st.name, ...q, updatedAt: Date.now() };
  st.candlesUpdatedAt = Date.now();
  st.dataMode = "sim";
}

async function sparkRefresh(): Promise<void> {
  const s = store();
  const syms = UNIVERSE_CLEAN;
  let ok = 0;
  let fail = 0;
  for (let i = 0; i < syms.length; i += SPARK_BATCH) {
    const batch = syms.slice(i, i + SPARK_BATCH);
    try {
      const sparks = await fetchSparks(batch.map((u) => u.yahoo));
      for (const u of batch) {
        const sp = sparks.get(u.yahoo) ?? sparks.get(u.symbol);
        if (!sp || sp.closes.length === 0) continue;
        const st = ensureState(u.symbol);
        const price = sp.closes[sp.closes.length - 1];
        const prevClose = sp.prevClose ?? st.quote?.prevClose ?? price;
        if (st.dataMode === "live" || st.quote === null) {
          st.quote = {
            symbol: u.symbol,
            name: u.name,
            price,
            prevClose,
            changePct: Math.round(((price - prevClose) / prevClose) * 10000) / 100,
            dayHigh: st.quote?.dayHigh ?? price,
            dayLow: st.quote?.dayLow ?? price,
            updatedAt: Date.now(),
          };
        } else {
          // keep sim candles, just refresh the quote for realism
          st.quote = { ...st.quote, price, changePct: Math.round(((price - prevClose) / prevClose) * 10000) / 100, updatedAt: Date.now() };
        }
      }
      ok++;
    } catch {
      fail++;
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  s.sparkFailStreak = fail > ok ? s.sparkFailStreak + 1 : 0;
  s.nextRefreshAt = Date.now() + QUOTE_TTL_MS;
}

async function rotateRefresh(): Promise<void> {
  const s = store();
  const now = Date.now();
  // pick the 20 symbols with the stalest live candles (skip ones refreshed <5min ago)
  const stale = UNIVERSE_CLEAN.map((u) => ensureState(u.symbol))
    .filter((st) => now - st.candlesUpdatedAt > CANDLE15_TTL_MS)
    .sort((a, b) => a.candlesUpdatedAt - b.candlesUpdatedAt)
    .slice(0, ROTATE_PER_MIN);
  await runPool(stale.map((st) => st.symbol), 4, async (sym) => {
    try {
      await refreshSymbol15(sym);
    } catch {
      /* keep old data */
    }
  });
  s.lastSweepAt = now;
}

// ─── public getters ───────────────────────────────────────────────────────────

export async function getOverview(): Promise<SymbolRow[]> {
  startEngine();
  const s = store();
  const now = Date.now();
  const rows: SymbolRow[] = [];
  for (const u of UNIVERSE_CLEAN) {
    const cached = s.rowCache.get(u.symbol);
    const st = ensureState(u.symbol);
    const key = `${st.candlesUpdatedAt}|${st.quote?.price ?? 0}`;
    if (cached && now - cached.at < 30_000 && cached.row.price === (st.quote?.price ?? 0)) {
      rows.push(cached.row);
      continue;
    }
    const analysis = getAnalysisCached(u.symbol, "15m");
    const chg = st.quote?.changePct ?? 0;
    rows.push({
      symbol: u.symbol,
      name: st.name,
      price: st.quote?.price ?? analysis.price,
      changePct: chg,
      score: analysis.bias.score,
      label: analysis.bias.label,
      dataMode: st.dataMode,
      zone: nearestZone(analysis),
      buildUp: computeBuildUp(st.candles15, chg),
      pivots: analysis.pivots
        ? {
            pivot: analysis.pivots.pivot,
            r1: analysis.pivots.r1,
            r2: analysis.pivots.r2,
            r3: analysis.pivots.r3,
            s1: analysis.pivots.s1,
            s2: analysis.pivots.s2,
            s3: analysis.pivots.s3,
          }
        : null,
      vwap: analysis.vwap,
      spark: st.candles15.slice(-20).map((c) => ({ o: c.open, h: c.high, l: c.low, c: c.close })),
      candlesUpdatedAt: st.candlesUpdatedAt,
    });
    s.rowCache.set(u.symbol, { row: rows[rows.length - 1], at: now });
    void key;
  }
  return rows;
}

function nearestZone(a: Analysis): SymbolRow["zone"] {
  const active = a.orderBlocks.filter((b) => !b.mitigated);
  if (active.length === 0) return null;
  const sorted = active.sort((x, y) => Math.abs((x.top + x.bottom) / 2 - a.price) - Math.abs((y.top + y.bottom) / 2 - a.price));
  const z = sorted[0];
  return { kind: z.kind, top: z.top, bottom: z.bottom };
}

export function getAnalysisCached(symbol: string, timeframe: "15m" | "5m"): Analysis {
  const s = store();
  const st = ensureState(symbol);
  let candles: Candle[];
  if (timeframe === "5m") {
    candles = st.candles5.length > 0 ? st.candles5 : st.candles15;
  } else {
    candles = st.candles15;
  }
  const key = `${timeframe}|${candles.length}|${candles[candles.length - 1]?.close ?? 0}`;
  const hit = s.analysisCache.get(symbol);
  if (hit && hit.key === key) return hit.analysis;
  const analysis =
    candles.length >= 12 ? analyze(candles, symbol, timeframe) : analyze(simCandles(symbol, timeframe === "5m" ? 5 : 15, 60, 0), symbol, timeframe);
  s.analysisCache.set(symbol, { analysis, key });
  return analysis;
}

// ─── chart-timeframe bundles (on demand, 90s TTL) ─────────────────────────────

async function ensureTfCandles(yahoo: string, symbol: string, tf: Timeframe): Promise<TfBundle> {
  const s = store();
  const key = `${symbol}|${tf}`;
  const now = Date.now();
  const hit = s.tfCache.get(key);
  if (hit && now - hit.at < CANDLE5_TTL_MS) return hit;
  const spec = TF_SPEC[tf];
  try {
    const data = await fetchCandles(yahoo, spec.yahooInterval, spec.yahooRange);
    const bundle: TfBundle = { candles: aggregateCandles(data.candles, spec.factor), base: data.candles, mode: "live", at: now };
    s.tfCache.set(key, bundle);
    return bundle;
  } catch (e) {
    // deterministic sim fallback at the same granularity + range as the live fetch
    const base = simTfBase(symbol, tf);
    const bundle: TfBundle = { candles: aggregateCandles(base, spec.factor), base, mode: "sim", at: now };
    s.tfCache.set(key, bundle);
    ensureState(symbol).fetchError = String(e).slice(0, 80);
    return bundle;
  }
}

// Analysis for a chart timeframe. Session pivots are timeframe-independent, so
// they are recomputed from the pre-aggregation base series (daily bars pass
// minPrevBars=1); VWAP stays session-anchored via day filtering inside analyze().
function analyzeTfCached(symbol: string, tf: Timeframe, bundle: TfBundle): Analysis {
  const s = store();
  const last = bundle.candles[bundle.candles.length - 1];
  const key = `${bundle.candles.length}|${last?.close ?? 0}|${bundle.mode}`;
  const mapKey = `${symbol}|${tf}`;
  const hit = s.tfAnalysis.get(mapKey);
  if (hit && hit.key === key) return hit.analysis;
  const spec = TF_SPEC[tf];
  const candles =
    bundle.candles.length >= 12
      ? bundle.candles
      : aggregateCandles(simCandles(symbol, spec.baseMinutes, spec.barsPerDay, 0), spec.factor);
  const analysis = analyze(candles, symbol, tf);
  analysis.pivots = computePivots(bundle.base, tf === "1d" ? 1 : 3);
  s.tfAnalysis.set(mapKey, { analysis, key });
  return analysis;
}

export async function getSymbolDetail(
  symbol: string,
  tf?: string,
): Promise<{ state: SymbolState; candles: Candle[]; dataMode: DataMode; analysis: Analysis } | null> {
  startEngine();
  const u = bySymbol.get(symbol);
  if (!u) return null;
  const st = ensureState(symbol);
  const now = Date.now();

  // refresh quote if stale
  if (!st.quote || now - st.quote.updatedAt > QUOTE_TTL_MS) {
    try {
      await refreshSymbol15(symbol);
    } catch {
      if (!st.quote) applySim(symbol);
    }
  }

  const timeframe: Timeframe = isTimeframe(tf) ? tf : "5m";
  const bundle = await ensureTfCandles(u.yahoo, symbol, timeframe);
  if (bundle.mode === "live") st.fetchError = undefined;
  return { state: st, candles: bundle.candles, dataMode: bundle.mode, analysis: analyzeTfCached(symbol, timeframe, bundle) };
}

export function getStatus(): EngineStatus {
  const s = store();
  const { istTime, marketOpen } = istNowParts();
  let live = 0;
  let total = 0;
  for (const u of UNIVERSE_CLEAN) {
    const st = s.states.get(u.symbol);
    if (!st) continue;
    total++;
    if (st.dataMode === "live") live++;
  }
  const fetched = s.states.size;
  const liveRatio = total > 0 ? live / total : 0;
  const mode: EngineStatus["mode"] = s.warming && fetched < UNIVERSE_CLEAN.length ? "warming" : liveRatio > 0.6 ? "live" : liveRatio > 0.05 ? "degraded" : "sim";
  return {
    running: s.timers.length > 0,
    liveRatio: Math.round(liveRatio * 100) / 100,
    mode,
    universeSize: UNIVERSE_CLEAN.length,
    fetchedCount: fetched,
    lastSweepAt: s.lastSweepAt,
    nextRefreshAt: s.nextRefreshAt,
    marketOpen,
    istTime,
  };
}

export function getQuoteFor(symbol: string): Quote | null {
  return store().states.get(symbol)?.quote ?? null;
}
