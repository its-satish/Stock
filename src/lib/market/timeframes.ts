// ─── Chart timeframe registry ─────────────────────────────────────────────────
// Each chart timeframe = one Yahoo base fetch (interval + range) plus an
// optional day-aware aggregation factor (10m = 2×5m bars, 5h = 5×60m bars).
// Session-anchored numbers (pivots, VWAP) are derived from the BASE series
// before aggregation so they stay identical across timeframes.

import type { Candle } from "./types";

export type Timeframe = "5m" | "10m" | "15m" | "30m" | "1h" | "5h" | "1d";

export interface TfSpec {
  tf: Timeframe;
  label: string; // button label
  yahooInterval: string; // base fetch interval passed to Yahoo chart API
  yahooRange: string; // base fetch range
  factor: number; // aggregate N base bars → 1 chart bar (1 = native)
  // sim fallback hints (base granularity of the generated series)
  baseMinutes: number;
  barsPerDay: number;
  days: number;
}

export const TF_ORDER: Timeframe[] = ["5m", "10m", "15m", "30m", "1h", "5h", "1d"];

export const TF_SPEC: Record<Timeframe, TfSpec> = {
  "5m": { tf: "5m", label: "5m", yahooInterval: "5m", yahooRange: "5d", factor: 1, baseMinutes: 5, barsPerDay: 25, days: 5 },
  "10m": { tf: "10m", label: "10m", yahooInterval: "5m", yahooRange: "5d", factor: 2, baseMinutes: 5, barsPerDay: 25, days: 5 },
  "15m": { tf: "15m", label: "15m", yahooInterval: "15m", yahooRange: "5d", factor: 1, baseMinutes: 15, barsPerDay: 25, days: 5 },
  "30m": { tf: "30m", label: "30m", yahooInterval: "30m", yahooRange: "15d", factor: 1, baseMinutes: 30, barsPerDay: 13, days: 15 },
  "1h": { tf: "1h", label: "1h", yahooInterval: "60m", yahooRange: "1mo", factor: 1, baseMinutes: 60, barsPerDay: 7, days: 22 },
  "5h": { tf: "5h", label: "5h", yahooInterval: "60m", yahooRange: "3mo", factor: 5, baseMinutes: 60, barsPerDay: 7, days: 44 },
  "1d": { tf: "1d", label: "1D", yahooInterval: "1d", yahooRange: "6mo", factor: 1, baseMinutes: 60, barsPerDay: 7, days: 120 },
};

export function isTimeframe(v: string | null | undefined): v is Timeframe {
  return !!v && (TF_ORDER as string[]).includes(v);
}

function dayKeyOf(epochSec: number): string {
  return new Date(epochSec * 1000 + 330 * 60000).toISOString().slice(0, 10);
}

/**
 * Day-aware OHLCV aggregation: groups every `factor` bars *within* each IST
 * session, so chunk edges never straddle a day boundary and each session
 * starts a fresh group at the 9:15 open. Partial trailing chunks are kept.
 */
export function aggregateCandles(candles: Candle[], factor: number): Candle[] {
  if (factor <= 1) return candles;
  const out: Candle[] = [];
  let curDay = "";
  let group: Candle[] = [];
  const flush = () => {
    if (group.length === 0) return;
    const first = group[0];
    const last = group[group.length - 1];
    let high = first.high;
    let low = first.low;
    let volume = 0;
    for (const c of group) {
      if (c.high > high) high = c.high;
      if (c.low < low) low = c.low;
      volume += c.volume;
    }
    out.push({
      time: first.time,
      open: first.open,
      high: Math.round(high * 100) / 100,
      low: Math.round(low * 100) / 100,
      close: last.close,
      volume,
    });
    group = [];
  };
  for (const c of candles) {
    const k = dayKeyOf(c.time);
    if (k !== curDay) {
      flush();
      curDay = k;
    }
    group.push(c);
    if (group.length >= factor) flush();
  }
  flush();
  return out;
}
