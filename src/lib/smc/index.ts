// ─── SMC analysis engine ──────────────────────────────────────────────────────
// Computes swings, order blocks (ICT-style), fair value gaps, liquidity levels,
// volume profile and a composite bull/bear bias score from OHLCV candles.

import type {
  Analysis, BiasVerdict, BuildUp, Candle, FVG, LiquidityLevel, OrderBlock, PivotLevels, Swing, VolumeProfile, ZoneKind,
} from "../market/types";

// ─── primitives ───────────────────────────────────────────────────────────────

export function ema(values: number[], period: number): number {
  if (values.length === 0) return 0;
  const k = 2 / (period + 1);
  let e = values[0];
  for (let i = 1; i < values.length; i++) e = values[i] * k + e * (1 - k);
  return e;
}

export function atr(candles: Candle[], period = 14): number {
  const n = candles.length;
  if (n < 2) return 0;
  const trs: number[] = [];
  for (let i = 1; i < n; i++) {
    const c = candles[i];
    const p = candles[i - 1];
    trs.push(Math.max(c.high - c.low, Math.abs(c.high - p.close), Math.abs(c.low - p.close)));
  }
  const slice = trs.slice(-period);
  return slice.reduce((a, b) => a + b, 0) / slice.length;
}

export function findSwings(candles: Candle[], left = 2, right = 2): Swing[] {
  const out: Swing[] = [];
  for (let i = left; i < candles.length - right; i++) {
    const c = candles[i];
    let isHigh = true;
    let isLow = true;
    for (let j = i - left; j <= i + right; j++) {
      if (j === i) continue;
      if (candles[j].high >= c.high) isHigh = false;
      if (candles[j].low <= c.low) isLow = false;
    }
    if (isHigh) out.push({ time: c.time, price: c.high, type: "high" });
    if (isLow) out.push({ time: c.time, price: c.low, type: "low" });
  }
  return out;
}

// ─── order blocks ─────────────────────────────────────────────────────────────

export function findOrderBlocks(candles: Candle[], atrVal: number): OrderBlock[] {
  const n = candles.length;
  if (n < 20 || atrVal <= 0) return [];
  const avgVol = candles.slice(-40).reduce((a, c) => a + c.volume, 0) / Math.min(40, n);
  const blocks: OrderBlock[] = [];

  for (let i = 2; i < n; i++) {
    const c = candles[i];
    const body = Math.abs(c.close - c.open);
    const range = c.high - c.low;
    const displacement = body > 1.1 * atrVal && range > 1.4 * atrVal;
    const kind: ZoneKind = c.close > c.open ? "bullish" : "bearish";
    if (!displacement) continue;

    // find origin candle: last opposite candle within 3 bars before displacement
    let originIdx = -1;
    for (let j = i - 1; j >= Math.max(0, i - 3); j--) {
      const p = candles[j];
      const opposite = kind === "bullish" ? p.close < p.open : p.close > p.open;
      if (opposite) {
        originIdx = j;
        break;
      }
    }
    if (originIdx < 0) continue;

    const ob = candles[originIdx];
    const zoneTop = ob.high;
    const zoneBottom = ob.low;
    const volRatio = avgVol > 0 ? ob.volume / avgVol : 1;

    // mitigation: any close beyond the far edge after the displacement completes
    let mitigated = false;
    for (let j = i + 1; j < n; j++) {
      if (kind === "bullish" && candles[j].close < zoneBottom) mitigated = true;
      if (kind === "bearish" && candles[j].close > zoneTop) mitigated = true;
      if (mitigated) break;
    }

    const displacementPct = body / atrVal;
    const strength = Math.min(100, Math.round(volRatio * 32 + displacementPct * 26 + (mitigated ? 0 : 18)));

    blocks.push({
      kind,
      top: round2(zoneTop),
      bottom: round2(zoneBottom),
      time: ob.time,
      timeEnd: c.time,
      volumeRatio: Math.round(volRatio * 10) / 10,
      mitigated,
      strength,
    });
  }

  // keep the most recent, prefer unmitigated, max 4 per side
  const pick = (kind: ZoneKind) => {
    const list = blocks.filter((b) => b.kind === kind && b.top - b.bottom < atrVal * 4);
    const active = list.filter((b) => !b.mitigated).slice(-4);
    const mitigated = list.filter((b) => b.mitigated).slice(-1);
    return [...mitigated, ...active];
  };
  return [...pick("bullish"), ...pick("bearish")].sort((a, b) => a.time - b.time);
}

// ─── fair value gaps ──────────────────────────────────────────────────────────

export function findFVGs(candles: Candle[], atrVal: number): FVG[] {
  const n = candles.length;
  const out: FVG[] = [];
  for (let i = 2; i < n; i++) {
    const a = candles[i - 2];
    const c = candles[i];
    // bullish FVG: gap between a.high and c.low
    if (c.low > a.high) {
      const gap = c.low - a.high;
      if (gap > 0.12 * atrVal) {
        out.push({ kind: "bullish", top: round2(c.low), bottom: round2(a.high), time: a.time, filledPct: fillPct(candles, i, "bullish", a.high, c.low), sizePct: pct(gap, c.close) });
      }
    }
    // bearish FVG: gap between c.high and a.low
    if (c.high < a.low) {
      const gap = a.low - c.high;
      if (gap > 0.12 * atrVal) {
        out.push({ kind: "bearish", top: round2(a.low), bottom: round2(c.high), time: a.time, filledPct: fillPct(candles, i, "bearish", c.high, a.low), sizePct: pct(gap, c.close) });
      }
    }
  }
  // keep recent (last 60 bars), max 4 per side
  const cutoff = n - 60;
  const recent = out.filter((g) => candles.findIndex((c) => c.time === g.time) >= cutoff);
  const keep = (k: ZoneKind) =>
    recent.filter((g) => g.kind === k && g.filledPct < 100).slice(-4);
  return [...keep("bullish"), ...keep("bearish")];
}

function fillPct(candles: Candle[], fromIdx: number, kind: ZoneKind, bottom: number, top: number): number {
  const size = top - bottom;
  if (size <= 0) return 100;
  let deepest = 0;
  for (let j = fromIdx + 1; j < candles.length; j++) {
    const c = candles[j];
    const penetration = kind === "bullish" ? Math.min(size, Math.max(0, top - c.low)) : Math.min(size, Math.max(0, c.high - bottom));
    deepest = Math.max(deepest, penetration);
  }
  return Math.min(100, Math.round((deepest / size) * 100));
}

// ─── liquidity levels ─────────────────────────────────────────────────────────

export function findLiquidity(candles: Candle[], swings: Swing[], atrVal: number): LiquidityLevel[] {
  if (candles.length < 20) return [];
  const tol = 0.18 * atrVal;
  const last = candles[candles.length - 1];
  const out: LiquidityLevel[] = [];

  const cluster = (type: "high" | "low") => {
    const pts = swings.filter((s) => s.type === type).slice(-10);
    const used = new Set<number>();
    for (let i = 0; i < pts.length; i++) {
      if (used.has(i)) continue;
      const group = [pts[i]];
      for (let j = i + 1; j < pts.length; j++) {
        if (!used.has(j) && Math.abs(pts[j].price - pts[i].price) <= tol) {
          group.push(pts[j]);
          used.add(j);
        }
      }
      const price = type === "high" ? Math.max(...group.map((g) => g.price)) : Math.min(...group.map((g) => g.price));
      const firstTime = group[0].time;
      const touches = group.length;
      if (touches >= 2) {
        out.push({
          kind: type === "high" ? "bearish" : "bullish",
          price: round2(price),
          time: firstTime,
          touches,
          label: touches >= 3 ? (type === "high" ? "EQH×3" : "EQL×3") : type === "high" ? "EQH" : "EQL",
          swept: type === "high" ? last.high > price + tol * 0.2 : last.low < price - tol * 0.2,
        });
      } else {
        out.push({
          kind: type === "high" ? "bearish" : "bullish",
          price: round2(price),
          time: firstTime,
          touches: 1,
          label: type === "high" ? "SWING HIGH" : "SWING LOW",
          swept: false,
        });
      }
    }
  };
  cluster("high");
  cluster("low");

  // previous session high / low
  const todayKey = dayKey(candles[candles.length - 1].time);
  const prevDay = candles.filter((c) => dayKey(c.time) !== todayKey);
  if (prevDay.length > 0) {
    out.push({ kind: "bearish", price: round2(Math.max(...prevDay.map((c) => c.high))), time: prevDay[0].time, touches: 1, label: "PDH", swept: last.high > Math.max(...prevDay.map((c) => c.high)) });
    out.push({ kind: "bullish", price: round2(Math.min(...prevDay.map((c) => c.low))), time: prevDay[0].time, touches: 1, label: "PDL", swept: last.low < Math.min(...prevDay.map((c) => c.low)) });
  }

  // keep nearest 3 per side to current price
  const rank = (kind: ZoneKind) =>
    out
      .filter((l) => l.kind === kind && !l.swept)
      .sort((a, b) => Math.abs(a.price - last.close) - Math.abs(b.price - last.close))
      .slice(0, 3);
  const sweptOnes = out.filter((l) => l.swept).slice(-2);
  return [...rank("bearish"), ...rank("bullish"), ...sweptOnes];
}

// ─── volume profile ───────────────────────────────────────────────────────────

export function volumeProfile(candles: Candle[], binCount = 24): VolumeProfile {
  if (candles.length === 0) return { bins: [], poc: 0, vah: 0, val: 0 };
  const lo = Math.min(...candles.map((c) => c.low));
  const hi = Math.max(...candles.map((c) => c.high));
  const span = hi - lo || 1;
  const step = span / binCount;
  const bins = Array.from({ length: binCount }, (_, i) => ({
    priceLow: round2(lo + i * step),
    priceHigh: round2(lo + (i + 1) * step),
    volume: 0,
  }));
  for (const c of candles) {
    const from = Math.max(0, Math.floor((c.low - lo) / step));
    const to = Math.min(binCount - 1, Math.floor((c.high - lo) / step));
    const n = to - from + 1;
    if (n <= 0) continue;
    const per = c.volume / n;
    for (let b = from; b <= to; b++) bins[b].volume += per;
  }
  const total = bins.reduce((a, b) => a + b.volume, 0);
  let pocIdx = 0;
  for (let i = 1; i < bins.length; i++) if (bins[i].volume > bins[pocIdx].volume) pocIdx = i;
  // expand value area to 70%
  let acc = bins[pocIdx].volume;
  let loIdx = pocIdx;
  let hiIdx = pocIdx;
  while (acc < total * 0.7 && (loIdx > 0 || hiIdx < bins.length - 1)) {
    const nextLo = loIdx > 0 ? bins[loIdx - 1].volume : -1;
    const nextHi = hiIdx < bins.length - 1 ? bins[hiIdx + 1].volume : -1;
    if (nextHi >= nextLo) {
      hiIdx++;
      acc += Math.max(0, nextHi);
    } else {
      loIdx--;
      acc += Math.max(0, nextLo);
    }
  }
  return {
    bins,
    poc: round2((bins[pocIdx].priceLow + bins[pocIdx].priceHigh) / 2),
    vah: round2(bins[hiIdx].priceHigh),
    val: round2(bins[loIdx].priceLow),
  };
}

// ─── composite bias ───────────────────────────────────────────────────────────

export function computeBias(candles: Candle[], blocks: OrderBlock[], fvgs: FVG[], liq: LiquidityLevel[], atrVal: number): BiasVerdict {
  const n = candles.length;
  if (n < 10 || atrVal <= 0) return { score: 0, label: "NEUTRAL", drivers: ["insufficient data"] };
  const last = candles[n - 1];
  const drivers: string[] = [];
  let score = 0;

  // 1) structure via swings (±25)
  const swings = findSwings(candles);
  const highs = swings.filter((s) => s.type === "high").slice(-3);
  const lows = swings.filter((s) => s.type === "low").slice(-3);
  const hh = highs.length >= 2 && highs[highs.length - 1].price > highs[highs.length - 2].price;
  const hl = lows.length >= 2 && lows[lows.length - 1].price > lows[lows.length - 2].price;
  const lh = highs.length >= 2 && highs[highs.length - 1].price < highs[highs.length - 2].price;
  const ll = lows.length >= 2 && lows[lows.length - 1].price < lows[lows.length - 2].price;
  if (hh && hl) {
    score += 25;
    drivers.push("Higher highs + higher lows");
  } else if (lh && ll) {
    score -= 25;
    drivers.push("Lower highs + lower lows");
  } else if (hh || hl) {
    score += 12;
    drivers.push("Constructive structure");
  } else if (lh || ll) {
    score -= 12;
    drivers.push("Deteriorating structure");
  }

  // 2) EMA alignment (±15)
  const closes = candles.map((c) => c.close);
  const e9 = ema(closes.slice(-30), 9);
  const e21 = ema(closes.slice(-50), 21);
  if (e9 > e21 && last.close > e9) {
    score += 15;
    drivers.push("Price above 9/21 EMA");
  } else if (e9 < e21 && last.close < e9) {
    score -= 15;
    drivers.push("Price below 9/21 EMA");
  }

  // 3) momentum ROC (±20)
  const back = Math.min(n - 1, 8);
  const roc = (last.close - candles[n - 1 - back].close) / atrVal;
  const mom = Math.max(-2.5, Math.min(2.5, roc)) * 8;
  score += mom;
  if (Math.abs(mom) > 6) drivers.push(mom > 0 ? "Strong short-term momentum" : "Weak short-term momentum");

  // 4) volume pressure (±15)
  const recent = candles.slice(-10);
  let upVol = 0;
  let downVol = 0;
  for (const c of recent) {
    if (c.close >= c.open) upVol += c.volume;
    else downVol += c.volume;
  }
  const vp = upVol + downVol > 0 ? ((upVol - downVol) / (upVol + downVol)) * 15 : 0;
  score += vp;
  if (Math.abs(vp) > 5) drivers.push(vp > 0 ? "Buy-side volume dominance" : "Sell-side volume dominance");

  // 5) zone context (±25)
  let zoneScore = 0;
  const near = (a: number, b: number, tol: number) => Math.abs(a - b) <= tol;
  const activeBullOB = blocks.filter((b) => b.kind === "bullish" && !b.mitigated && b.top < last.close);
  const activeBearOB = blocks.filter((b) => b.kind === "bearish" && !b.mitigated && b.bottom > last.close);
  if (activeBullOB.some((b) => near(last.close, b.top, atrVal * 0.75))) {
    zoneScore += 14;
    drivers.push("Price testing bullish order block");
  } else if (activeBullOB.length > 0) {
    const nearest = Math.min(...activeBullOB.map((b) => last.close - b.top));
    zoneScore += Math.max(0, 6 - nearest / atrVal * 3);
  }
  if (activeBearOB.some((b) => near(last.close, b.bottom, atrVal * 0.75))) {
    zoneScore -= 14;
    drivers.push("Price testing bearish order block");
  } else if (activeBearOB.length > 0) {
    const nearest = Math.min(...activeBearOB.map((b) => b.bottom - last.close));
    zoneScore -= Math.max(0, 6 - nearest / atrVal * 3);
  }
  const unFilledBull = fvgs.filter((g) => g.kind === "bullish" && g.top < last.close && g.filledPct < 60);
  const unFilledBear = fvgs.filter((g) => g.kind === "bearish" && g.bottom > last.close && g.filledPct < 60);
  if (unFilledBull.some((g) => near(last.close, g.top, atrVal))) {
    zoneScore += 6;
    drivers.push("Open bullish FVG below");
  }
  if (unFilledBear.some((g) => near(last.close, g.bottom, atrVal))) {
    zoneScore -= 6;
    drivers.push("Open bearish FVG above");
  }
  score += zoneScore;

  // 6) sweep reactions (±8)
  const eqhSwept = liq.find((l) => l.kind === "bearish" && l.swept && (l.label.startsWith("EQH") || l.label === "PDH"));
  const eqlSwept = liq.find((l) => l.kind === "bullish" && l.swept && (l.label.startsWith("EQL") || l.label === "PDL"));
  if (eqlSwept && last.close > eqlSwept.price) {
    score += 8;
    drivers.push("Sell-side liquidity swept & reclaimed");
  }
  if (eqhSwept && last.close < eqhSwept.price) {
    score -= 8;
    drivers.push("Buy-side liquidity swept & rejected");
  }

  score = Math.max(-100, Math.min(100, Math.round(score)));
  const label: BiasVerdict["label"] =
    score > 50 ? "STRONG BULLISH" : score > 15 ? "BULLISH" : score >= -15 ? "NEUTRAL" : score >= -50 ? "BEARISH" : "STRONG BEARISH";
  if (drivers.length === 0) drivers.push("Mixed signals");
  return { score, label, drivers: drivers.slice(0, 4) };
}

// ─── session pivots (classic floor pivots) ───────────────────────────────────

export function computePivots(candles: Candle[], minPrevBars = 3): PivotLevels | null {
  if (candles.length < 10) return null;
  const days = new Map<string, Candle[]>();
  for (const c of candles) {
    const k = dayKey(c.time);
    const arr = days.get(k);
    if (arr) arr.push(c);
    else days.set(k, [c]);
  }
  const keys = [...days.keys()].sort();
  if (keys.length < 2) return null; // need a prior session
  const prev = days.get(keys[keys.length - 2]);
  // minPrevBars=1 supports daily bars (one candle = one full session)
  if (!prev || prev.length < minPrevBars) return null;
  const H = Math.max(...prev.map((c) => c.high));
  const L = Math.min(...prev.map((c) => c.low));
  const C = prev[prev.length - 1].close;
  const P = (H + L + C) / 3;
  const d = H - L;
  const r = (v: number) => Math.round(v * 100) / 100;
  return {
    pivot: r(P),
    r1: r(2 * P - L),
    r2: r(P + d),
    r3: r(H + 2 * (P - L)),
    s1: r(2 * P - H),
    s2: r(P - d),
    s3: r(L - 2 * (H - P)),
    prevHigh: r(H),
    prevLow: r(L),
    prevClose: r(C),
  };
}

// ─── session VWAP ─────────────────────────────────────────────────────────────

export function computeVWAP(candles: Candle[]): number {
  if (candles.length === 0) return 0;
  const todayKey = dayKey(candles[candles.length - 1].time);
  const today = candles.filter((c) => dayKey(c.time) === todayKey);
  const rows = today.length > 0 ? today : candles;
  let pv = 0;
  let vol = 0;
  for (const c of rows) {
    const tp = (c.high + c.low + c.close) / 3;
    pv += tp * c.volume;
    vol += c.volume;
  }
  if (vol <= 0) return rows[rows.length - 1].close;
  return Math.round((pv / vol) * 100) / 100;
}

// ─── OI build-up classification (volume-proxy) ────────────────────────────────

const SESSION_MINUTES = 375; // 9:15 → 15:30 IST
const SESSION_OPEN_MIN = 555; // 9:15 IST in minutes-since-midnight

export function computeBuildUp(candles: Candle[], priceChgPct: number): BuildUp | null {
  if (candles.length < 16) return null;
  const days = new Map<string, Candle[]>();
  for (const c of candles) {
    const k = dayKey(c.time);
    const arr = days.get(k);
    if (arr) arr.push(c);
    else days.set(k, [c]);
  }
  const keys = [...days.keys()].sort();
  if (keys.length < 2) return null;
  const today = days.get(keys[keys.length - 1]);
  if (!today || today.length < 4) return null;
  const prev = keys.slice(0, -1).map((k) => days.get(k)).filter((a): a is Candle[] => !!a && a.length > 2);
  if (prev.length === 0) return null;

  const barMin = Math.max(1, Math.round((today[today.length - 1].time - today[0].time) / 60 / Math.max(1, today.length - 1)));
  const elapsed = Math.max(barMin, Math.min(SESSION_MINUTES, istMinutesOfDay(today[today.length - 1].time) + barMin - SESSION_OPEN_MIN));
  const sessionDone = elapsed >= SESSION_MINUTES - 2;

  // cumulative volume of a session from open up to `upTo` minutes (complete bars only)
  const cumAt = (arr: Candle[], upTo: number): number => {
    let s = 0;
    for (const c of arr) {
      if (istMinutesOfDay(c.time) - SESSION_OPEN_MIN > upTo - barMin) break;
      s += c.volume;
    }
    return s;
  };

  // participation reference:
  //  • intraday  — today's cumulative volume vs the MEDIAN same-time cumulative of prior sessions
  //    (self-normalises the U-shaped intraday volume curve and resists outlier sessions)
  //  • completed — full-day total vs the MEDIAN of prior full days
  const todayVol = cumAt(today, elapsed);
  let base: number;
  if (!sessionDone) {
    const sameTime = prev.map((a) => cumAt(a, elapsed)).filter((v) => v > 0);
    if (sameTime.length === 0 || todayVol <= 0) return null;
    base = median(sameTime);
  } else {
    const fulls = prev.map((a) => a.reduce((acc, c) => acc + c.volume, 0)).filter((v) => v > 0);
    if (fulls.length === 0 || todayVol <= 0) return null;
    base = median(fulls);
  }

  // OI change proxy — volume-participation ratio mapped onto a believable
  // futures-OI band (typical daily OI change for NSE F&O is single-digit %,
  // spikes to ~30-40% on eventful sessions). Clamped so cards never show
  // absurd triple-digit prints.
  const ratio = Math.max(0.1, Math.min(2.5, todayVol / base));
  const oiChgPct = Math.max(-32, Math.min(42, Math.round((ratio - 1) * 20 * 10) / 10));

  const up = priceChgPct > 0.15;
  const down = priceChgPct < -0.15;
  const oiUp = oiChgPct > 4;
  const oiDown = oiChgPct < -4;

  let state: BuildUp["state"];
  let label: string;
  if (up && oiUp) {
    state = "LONG_BUILDUP";
    label = "LONG BUILD-UP";
  } else if (down && oiUp) {
    state = "SHORT_BUILDUP";
    label = "SHORT BUILD-UP";
  } else if (down && oiDown) {
    state = "LONG_UNWINDING";
    label = "LONG UNWINDING";
  } else if (up && oiDown) {
    state = "SHORT_COVERING";
    label = "SHORT COVERING";
  } else {
    state = "NEUTRAL";
    label = "NEUTRAL";
  }
  const intensity = Math.max(0, Math.min(100, Math.round(Math.abs(priceChgPct) * 3.5 + Math.abs(oiChgPct) * 1.15)));
  return { state, label, priceChgPct, oiChgPct, intensity };
}

function istMinutesOfDay(epochSec: number): number {
  const d = new Date(epochSec * 1000 + 330 * 60000);
  return d.getUTCHours() * 60 + d.getUTCMinutes();
}

function median(xs: number[]): number {
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

// ─── full analysis ────────────────────────────────────────────────────────────

export function analyze(candles: Candle[], symbol: string, timeframe: string): Analysis {
  const atrVal = atr(candles);
  const swings = findSwings(candles);
  const blocks = findOrderBlocks(candles, atrVal);
  const fvgs = findFVGs(candles, atrVal);
  const liq = findLiquidity(candles, swings, atrVal);
  const vp = volumeProfile(candles);
  const bias = computeBias(candles, blocks, fvgs, liq, atrVal);
  const closes = candles.map((c) => c.close);
  void blocks; // blocks used inside bias
  const last = candles[candles.length - 1];
  return {
    symbol,
    timeframe,
    price: last.close,
    swings: swings.slice(-14),
    orderBlocks: blocks,
    fvgs,
    liquidity: liq,
    volumeProfile: vp,
    bias,
    atr: Math.round(atrVal * 100) / 100,
    ema9: Math.round(ema(closes.slice(-30), 9) * 100) / 100,
    ema21: Math.round(ema(closes.slice(-50), 21) * 100) / 100,
    vwap: computeVWAP(candles),
    pivots: computePivots(candles),
    analyzedAt: Date.now(),
  };
}

// ─── utils ────────────────────────────────────────────────────────────────────

function round2(v: number): number {
  return Math.round(v * 100) / 100;
}
function pct(a: number, b: number): number {
  return b === 0 ? 0 : Math.round((a / b) * 1000) / 10;
}
function dayKey(epochSec: number): string {
  const d = new Date(epochSec * 1000 + 330 * 60000); // IST
  return d.toISOString().slice(0, 10);
}
