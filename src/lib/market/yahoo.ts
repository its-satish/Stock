// Yahoo Finance HTTP fetchers — no SDK needed, plain fetch against the public
// chart + spark endpoints. Includes a small concurrency pool, per-request
// timeout and exponential backoff on 429/5xx.

import type { Candle } from "./types";

const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36";

const HOSTS = ["https://query1.finance.yahoo.com", "https://query2.finance.yahoo.com"];

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

async function fetchJson(url: string, timeoutMs = 8000): Promise<unknown> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: ctrl.signal,
      headers: { "User-Agent": UA, Accept: "application/json" },
      cache: "no-store",
    });
    if (res.status === 429 || res.status >= 500) throw new Error(`yahoo-${res.status}`);
    if (!res.ok) throw new Error(`yahoo-${res.status}`);
    return (await res.json()) as unknown;
  } finally {
    clearTimeout(t);
  }
}

/** Fetch chart JSON, retrying with host rotation + backoff. Returns null on hard 404. */
async function chartJson(yahoo: string, interval: string, range: string): Promise<ChartPayload | null> {
  let lastErr: unknown = null;
  for (let attempt = 0; attempt < 3; attempt++) {
    const host = HOSTS[attempt % HOSTS.length];
    const url = `${host}/v8/finance/chart/${yahoo}?interval=${interval}&range=${range}&includePrePost=false`;
    try {
      const json = (await fetchJson(url)) as ChartPayload;
      return json;
    } catch (e) {
      lastErr = e;
      const msg = String(e);
      if (msg.includes("yahoo-404") || msg.includes("yahoo-422")) return null;
      await sleep(400 * (attempt + 1) * (attempt + 1));
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error("yahoo-failed");
}

interface ChartPayload {
  chart?: {
    result?: Array<{
      meta?: {
        regularMarketPrice?: number;
        chartPreviousClose?: number;
        previousClose?: number;
        regularMarketDayHigh?: number;
        regularMarketDayLow?: number;
      };
      timestamp?: number[];
      indicators?: {
        quote?: Array<{
          open?: (number | null)[];
          high?: (number | null)[];
          low?: (number | null)[];
          close?: (number | null)[];
          volume?: (number | null)[];
        }>;
      };
    }>;
    error?: { code?: string; description?: string } | null;
  };
}

export interface ChartData {
  candles: Candle[];
  meta: { price?: number; prevClose?: number; dayHigh?: number; dayLow?: number };
}

export async function fetchCandles(yahoo: string, interval: string, range: string): Promise<ChartData> {
  const json = await chartJson(yahoo, interval, range);
  const result = json?.chart?.result?.[0];
  if (!result || !result.timestamp) throw new Error("no-data");

  const q = result.indicators?.quote?.[0];
  if (!q) throw new Error("no-quote");

  const candles: Candle[] = [];
  const ts = result.timestamp;
  for (let i = 0; i < ts.length; i++) {
    const o = q.open?.[i];
    const h = q.high?.[i];
    const l = q.low?.[i];
    const c = q.close?.[i];
    if (o == null || h == null || l == null || c == null) continue;
    candles.push({
      time: ts[i],
      open: round2(o),
      high: round2(h),
      low: round2(l),
      close: round2(c),
      volume: q.volume?.[i] ?? 0,
    });
  }
  if (candles.length === 0) throw new Error("empty-candles");

  const m = result.meta ?? {};
  return {
    candles,
    meta: {
      price: m.regularMarketPrice,
      prevClose: m.chartPreviousClose ?? m.previousClose,
      dayHigh: m.regularMarketDayHigh,
      dayLow: m.regularMarketDayLow,
    },
  };
}

export interface SparkPoint {
  symbol: string;
  closes: number[];
  prevClose?: number;
}

/** Batched quotes for many symbols in one request. */
export async function fetchSparks(symbols: string[], range = "1d", interval = "5m"): Promise<Map<string, SparkPoint>> {
  const out = new Map<string, SparkPoint>();
  const url = `https://query1.finance.yahoo.com/v7/finance/spark?symbols=${encodeURIComponent(
    symbols.join(","),
  )}&range=${range}&interval=${interval}`;
  const json = (await fetchJson(url, 10000)) as {
    spark?: { result?: Array<{ symbol: string; response?: Array<{ timestamp: number[]; indicators?: { quote?: Array<{ close?: (number | null)[] }> }; meta?: { previousClose?: number; chartPreviousClose?: number } }> }> };
  };
  for (const item of json?.spark?.result ?? []) {
    const resp = item.response?.[0];
    if (!resp?.timestamp) continue;
    const closes = (resp.indicators?.quote?.[0]?.close ?? [])
      .map((v) => (v == null ? null : round2(v)))
      .filter((v): v is number => v != null);
    if (closes.length === 0) continue;
    out.set(item.symbol, {
      symbol: item.symbol,
      closes,
      prevClose: resp.meta?.chartPreviousClose ?? resp.meta?.previousClose,
    });
  }
  return out;
}

// ─── concurrency pool ─────────────────────────────────────────────────────────

export async function runPool<T, R>(
  items: T[],
  limit: number,
  worker: (item: T, index: number) => Promise<R>,
): Promise<PromiseSettledResult<R>[]> {
  const results: PromiseSettledResult<R>[] = new Array(items.length);
  let next = 0;
  const runners = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (true) {
      const i = next++;
      if (i >= items.length) break;
      try {
        const v = await worker(items[i], i);
        results[i] = { status: "fulfilled", value: v };
      } catch (e) {
        results[i] = { status: "rejected", reason: e };
      }
    }
  });
  await Promise.all(runners);
  return results;
}

function round2(v: number): number {
  return Math.round(v * 100) / 100;
}
