// Deterministic simulated market data — used when Yahoo is unreachable or a
// symbol fails. Seeded by symbol so charts are stable across reloads and look
// like a plausible intraday session (9:15–15:30 IST, 15m bars = 25 bars/day).

import type { Candle } from "./types";
import { TF_SPEC, aggregateCandles, type Timeframe } from "./timeframes";

function hashSeed(s: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// rough anchor prices so sim charts show believable rupee levels
const ANCHOR_HINTS: Record<string, number> = {
  NIFTY: 24800, BANKNIFTY: 54200, FINNIFTY: 25400, MIDCPNIFTY: 12800,
  RELIANCE: 1330, TCS: 3150, HDFCBANK: 1720, ICICIBANK: 1275, INFY: 1560,
  SBIN: 815, BHARTIARTL: 1940, ITC: 415, LT: 3620, KOTAKBANK: 1790,
  AXISBANK: 1130, HINDUNILVR: 2380, BAJFINANCE: 960, MARUTI: 12300,
  ASIANPAINT: 2450, HCLTECH: 1660, SUNPHARMA: 1700, TITAN: 3450,
  ULTRACEMCO: 11500, WIPRO: 245, ONGC: 245, NTPC: 340, POWERGRID: 275,
  TATAMOTORS: 690, TATASTEEL: 155, ADANIENT: 2350, ADANIPORTS: 1330,
  COALINDIA: 395, JSWSTEEL: 1010, M_M: 3050, BAJAJFINSV: 1950,
  TECHM: 1470, NESTLEIND: 2230, GRASIM: 2650, HINDALCO: 690,
  INDUSINDBK: 985, TATACONSUM: 1140, DRREDDY: 1220, CIPLA: 1500,
  EICHERMOT: 5450, BRITANNIA: 5600, DIVISLAB: 5900, APOLLOHOSP: 7300,
  HEROMOTOCO: 4650, BAJAJ_AUTO: 8200,
};

const BASE_PRICE = 520;

/** Bar timestamps for NSE session of `dayOffset` days back (0 = today), IST. */
function sessionTimes(dayOffset: number, intervalMin: number, bars: number): number[] {
  const now = new Date();
  const dayStartIst = new Date(now.getTime() + 330 * 60000);
  dayStartIst.setUTCHours(0, 0, 0, 0);
  const sessionOpenUtcMs = dayStartIst.getTime() - 330 * 60000 + (9 * 60 + 15) * 60000;
  const dayMs = 24 * 60 * 60000;
  // step back over weekends
  let day = new Date(sessionOpenUtcMs - dayOffset * dayMs);
  while (day.getUTCDay() === 0 || day.getUTCDay() === 6) {
    day = new Date(day.getTime() - dayMs);
  }
  const stepMs = intervalMin * 60000;
  const out: number[] = [];
  for (let i = 0; i < bars; i++) out.push(Math.floor((day.getTime() + i * stepMs) / 1000));
  return out;
}

export function simCandles(symbol: string, intervalMin: number, bars: number, dayOffset = 0): Candle[] {
  const seed = hashSeed(symbol + ":" + intervalMin + ":" + dayOffset);
  const rnd = mulberry32(seed);

  const key = symbol.replace(/[-&]/g, "_");
  const base = ANCHOR_HINTS[key] ?? BASE_PRICE + (hashSeed(symbol) % 4000);
  const vol = 0.0016 + (hashSeed(symbol + "v") % 100) / 100 * 0.0022; // per-bar sigma
  const times = sessionTimes(dayOffset, intervalMin, bars);

  // start slightly off the anchor so different days differ
  let price = base * (1 + (rnd() - 0.5) * 0.02);
  // regime: trend bias for the day
  const trend = (rnd() - 0.48) * 0.0006;
  const candles: Candle[] = [];
  const avgVol = 200000 + (hashSeed(symbol + "vol") % 900000);
  const idx = symbol.includes("^") || symbol === "NIFTY" || symbol === "BANKNIFTY";

  for (let i = 0; i < times.length; i++) {
    const uShape = 1 + 0.9 * Math.exp(-i / 4) + 0.7 * Math.exp(-(bars - i) / 5); // U-shaped volume
    const shock = rnd() < 0.04 ? (rnd() - 0.5) * vol * 8 : 0;
    const drift = trend + shock;
    const open = price;
    const move = (rnd() - 0.5) * vol * 2 + drift;
    const close = open * (1 + move);
    const wick = Math.abs(move) + vol * (0.3 + rnd());
    const high = Math.max(open, close) * (1 + wick * (0.4 + rnd() * 0.8));
    const low = Math.min(open, close) * (1 - wick * (0.4 + rnd() * 0.8));
    const volume = idx ? 0 : Math.round(avgVol * uShape * (0.5 + rnd()) * (1 + Math.abs(move) / vol) * 0.4);
    const r = (v: number) => Math.round(v * 100) / 100;
    candles.push({ time: times[i], open: r(open), high: r(high), low: r(low), close: r(close), volume });
    price = close;
  }
  return candles;
}

/**
 * Deterministic sim candles at the BASE granularity of a chart timeframe
 * (before aggregation) — mirrors what Yahoo would return for the same
 * request so pivots/VWAP are computed on session-level bars in sim mode too.
 */
export function simTfBase(symbol: string, tf: Timeframe): Candle[] {
  const spec = TF_SPEC[tf];
  if (tf === "1d") {
    // build daily candles by aggregating hourly sim sessions (realistic H/L span)
    const hourly: Candle[] = [];
    for (let d = spec.days - 1; d >= 0; d--) hourly.push(...simCandles(symbol, 60, 7, d));
    return aggregateCandles(hourly, 8); // ≥7 bars/session → 1 bar per day
  }
  const out: Candle[] = [];
  for (let d = spec.days - 1; d >= 0; d--) out.push(...simCandles(symbol, spec.baseMinutes, spec.barsPerDay, d));
  return out;
}

/** Sim quote derived from today's sim candles. */
export function simQuote(symbol: string, intervalMin = 15) {
  const candles = simCandles(symbol, intervalMin, 25, 0);
  const prev = simCandles(symbol, intervalMin, 25, 1);
  const last = candles[candles.length - 1];
  const prevClose = prev[prev.length - 1].close;
  const dayHigh = Math.max(...candles.map((c) => c.high));
  const dayLow = Math.min(...candles.map((c) => c.low));
  return {
    price: last.close,
    prevClose,
    changePct: Math.round(((last.close - prevClose) / prevClose) * 10000) / 100,
    dayHigh,
    dayLow,
  };
}
