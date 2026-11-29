"use client";

// Typed client fetchers + polling hooks for the market API.

import { useCallback, useEffect, useRef, useState } from "react";
import type { Analysis, Candle, EngineStatus, Quote, SymbolRow } from "@/lib/market/types";
import type { Timeframe } from "@/lib/market/timeframes";

export interface OverviewPayload {
  rows: SymbolRow[];
  status: EngineStatus;
  generatedAt: number;
}

export interface SymbolDetail {
  symbol: string;
  name: string;
  quote: Quote | null;
  dataMode: "live" | "sim";
  timeframe: string;
  candles: Candle[];
  analysis: Analysis;
  fetchError: string | null;
}

export async function fetchOverview(): Promise<OverviewPayload> {
  const r = await fetch("/api/market/overview", { cache: "no-store" });
  if (!r.ok) throw new Error(`overview ${r.status}`);
  return (await r.json()) as OverviewPayload;
}

export async function fetchSymbol(symbol: string, tf: Timeframe = "5m"): Promise<SymbolDetail> {
  const r = await fetch(`/api/market/symbol?symbol=${encodeURIComponent(symbol)}&tf=${tf}`, { cache: "no-store" });
  if (!r.ok) throw new Error(`symbol ${r.status}`);
  return (await r.json()) as SymbolDetail;
}

export async function fetchMovers(): Promise<{ bullish: SymbolRow[]; bearish: SymbolRow[] }> {
  const r = await fetch("/api/market/movers", { cache: "no-store" });
  if (!r.ok) throw new Error(`movers ${r.status}`);
  return (await r.json()) as { bullish: SymbolRow[]; bearish: SymbolRow[] };
}

/** Poll an async getter on an interval, with loading/error state.
 *  Pass `key` to force an immediate re-fetch + data reset when it changes (e.g. symbol). */
export function usePoll<T>(getter: () => Promise<T>, intervalMs: number, key?: string): { data: T | null; error: string | null; loading: boolean; refresh: () => void } {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [tick, setTick] = useState(0);
  const getterRef = useRef(getter);
  getterRef.current = getter;
  const mounted = useRef(true);

  // reset stale data during render when the key changes (no stale chart on symbol switch)
  const [lastKey, setLastKey] = useState<string | undefined>(key);
  if (lastKey !== key) {
    setLastKey(key);
    setData(null);
    setError(null);
    setLoading(true);
  }

  useEffect(() => {
    mounted.current = true;
    const run = async () => {
      try {
        const d = await getterRef.current();
        if (mounted.current) {
          setData(d);
          setError(null);
        }
      } catch (e) {
        if (mounted.current) setError(String(e).slice(0, 120));
      } finally {
        if (mounted.current) setLoading(false);
      }
    };
    void run();
    const t = setInterval(() => void run(), intervalMs);
    return () => {
      mounted.current = false;
      clearInterval(t);
    };
  }, [intervalMs, key, tick]);

  return { data, error, loading, refresh: () => setTick((t) => t + 1) };
}
