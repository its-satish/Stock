"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { fetchSymbol, usePoll } from "@/components/ob/api";
import { ZoneBadge, PctText, fmtPrice, fmtPct, Spinner, SimTag, BuildUpChip } from "@/components/ob/ui";
import { ChartCanvas, type Toggles } from "@/components/ob/ChartCanvas";
import { SymbolSearch } from "@/components/ob/Dashboard";
import { TF_ORDER, TF_SPEC, type Timeframe } from "@/lib/market/timeframes";
import type { Candle, EngineStatus, OrderBlock, SymbolRow } from "@/lib/market/types";
import { cn } from "@/lib/utils";

export function ChartPanel({
  symbol,
  onPick,
  allSymbols,
  status,
}: {
  symbol: string;
  onPick: (s: string) => void;
  allSymbols: SymbolRow[];
  status: EngineStatus | null;
}) {
  const [tf, setTf] = useState<Timeframe>("5m");
  const { data, loading, error, refresh } = usePoll(() => fetchSymbol(symbol, tf), 30_000, `${symbol}|${tf}`);
  const [toggles, setToggles] = useState<Toggles>({ ob: true, fvg: true, liq: true, vp: true, ema: true, pivots: true, vwap: true });

  const quote = data?.quote ?? null;
  const analysis = data?.analysis ?? null;
  const candles: Candle[] = useMemo(() => data?.candles ?? [], [data]);
  const row = useMemo(() => allSymbols.find((r) => r.symbol === symbol) ?? null, [allSymbols, symbol]);

  const rank = useMemo(() => {
    if (!row || allSymbols.length === 0) return null;
    const sorted = [...allSymbols].sort((a, b) => b.score - a.score);
    return sorted.findIndex((r) => r.symbol === symbol) + 1;
  }, [allSymbols, row, symbol]);

  const nearestOb = useMemo(() => {
    if (!analysis) return null;
    const active = analysis.orderBlocks.filter((b) => !b.mitigated);
    if (active.length === 0) return null;
    return active.reduce((best, b) => {
      const dist = Math.abs((b.top + b.bottom) / 2 - analysis.price);
      const bestDist = Math.abs((best.top + best.bottom) / 2 - analysis.price);
      return dist < bestDist ? b : best;
    });
  }, [analysis]);

  const zoneLists = useMemo(() => {
    if (!analysis) return { obs: [] as OrderBlock[], fvgs: [], liq: [] };
    return { obs: analysis.orderBlocks, fvgs: analysis.fvgs, liq: analysis.liquidity };
  }, [analysis]);

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_300px]">
      <div className="min-w-0">
        {/* header */}
        <div className="rounded-t-lg border border-border bg-card px-4 py-3 flex flex-wrap items-center gap-x-5 gap-y-2">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="num text-lg font-bold tracking-tight">{symbol}</h2>
              {data && <SimTag mode={data.dataMode} />}
              <BuildUpChip bu={row?.buildUp} />
            </div>
            <span className="text-[11px] text-muted-foreground">{data?.name ?? allSymbols.find((s) => s.symbol === symbol)?.name ?? ""}</span>
          </div>
          <div>
            <div className="num text-lg font-semibold">{fmtPrice(quote?.price)}</div>
            <PctText v={quote?.changePct ?? 0} />
          </div>
          <div className="hidden sm:block text-xs text-muted-foreground">
            <div className="flex gap-3">
              <span>
                O <span className="num text-foreground">{fmtPrice(quote ? candles[candles.length - 1]?.open : undefined)}</span>
              </span>
              <span>
                H <span className="num text-primary">{fmtPrice(quote?.dayHigh)}</span>
              </span>
              <span>
                L <span className="num text-destructive">{fmtPrice(quote?.dayLow)}</span>
              </span>
            </div>
            <div className="mt-0.5 text-[10px]">
              {status?.marketOpen ? <span className="text-primary">market open · {TF_SPEC[tf].label} candles</span> : <span>{TF_SPEC[tf].label} candles · {candles.length} bars</span>}
              {data?.fetchError && <span className="ml-2 text-gold/80">({data.fetchError})</span>}
            </div>
          </div>
          <div className="ml-auto flex items-center gap-2">
            <SymbolSearch allSymbols={allSymbols} onPick={onPick} />
            <button onClick={refresh} className="h-8 rounded-md border border-border px-3 text-xs text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors">
              refresh
            </button>
          </div>
        </div>

        {/* metric tags — rank / OI / VWAP / conviction / OB */}
        <div className="border-x border-border bg-[#0c111a] px-4 py-2 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
          <MetricTag label="RANK" value={rank ? `#${rank}` : "—"} sub={rank ? `of ${allSymbols.length} by bias` : "universe loading"} />
          <MetricTag
            label="OI Δ (EST)"
            value={row?.buildUp ? fmtPct(row.buildUp.oiChgPct) : "—"}
            sub="vol-derived"
            tone={row?.buildUp && row.buildUp.oiChgPct > 4 ? "up" : row?.buildUp && row.buildUp.oiChgPct < -4 ? "down" : "flat"}
          />
          <MetricTag
            label="VWAP"
            value={analysis && analysis.vwap > 0 ? fmtPrice(analysis.vwap) : "—"}
            sub={analysis && analysis.vwap > 0 ? (quote && quote.price >= analysis.vwap ? "price above" : "price below") : ""}
            tone={analysis && analysis.vwap > 0 && quote ? (quote.price >= analysis.vwap ? "up" : "down") : "flat"}
          />
          <MetricTag label="CONV" value={analysis ? analysis.bias.label.replace("STRONG ", "S.") : "—"} sub={analysis ? `score ${analysis.bias.score > 0 ? "+" : ""}${analysis.bias.score}` : ""} tone={analysis ? (analysis.bias.score > 15 ? "up" : analysis.bias.score < -15 ? "down" : "flat") : "flat"} />
          <MetricTag
            label="NEAREST OB"
            value={nearestOb ? `${fmtPrice(nearestOb.bottom)}–${fmtPrice(nearestOb.top)}` : "none"}
            sub={nearestOb ? `${((Math.abs((nearestOb.top + nearestOb.bottom) / 2 - (analysis?.price ?? 0)) / (analysis?.price || 1)) * 100).toFixed(2)}% away · ${nearestOb.kind === "bullish" ? "bull" : "bear"}` : "no active zone"}
            tone={nearestOb ? (nearestOb.kind === "bullish" ? "up" : "down") : "flat"}
          />
        </div>

        {/* toggles + timeframe selector */}
        <div className="border-x border-border bg-[#0c111a] px-4 py-2 flex flex-wrap gap-x-4 gap-y-2 border-b border-border/60">
          {(Object.keys(toggles) as (keyof Toggles)[]).map((k) => (
            <label key={k} className="flex items-center gap-1.5 text-[11px] cursor-pointer select-none">
              <input type="checkbox" checked={toggles[k]} onChange={(e) => setToggles({ ...toggles, [k]: e.target.checked })} className="accent-[#22e584] h-3 w-3" />
              <span className="text-muted-foreground uppercase tracking-wider">{k === "ob" ? "order blocks" : k === "fvg" ? "FVG" : k === "liq" ? "liquidity" : k === "vp" ? "vol profile" : k === "ema" ? "EMA 9/21" : k === "pivots" ? "pivots R/S" : "VWAP"}</span>
            </label>
          ))}
          <div className="ml-auto flex items-center gap-2">
            <span className="text-[9px] tracking-[0.18em] text-muted-foreground hidden sm:inline">TIMEFRAME</span>
            <div className="flex rounded-md border border-border overflow-hidden" role="group" aria-label="Chart timeframe">
              {TF_ORDER.map((t) => (
                <button
                  key={t}
                  onClick={() => setTf(t)}
                  aria-pressed={tf === t}
                  className={cn(
                    "num px-2 py-1 text-[11px] font-semibold transition-colors",
                    tf === t ? "bg-primary/15 text-primary" : "text-muted-foreground hover:text-foreground hover:bg-secondary/60",
                  )}
                >
                  {TF_SPEC[t].label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* chart */}
        <div className="rounded-b-lg border border-t-0 border-border bg-[#080c12] overflow-hidden">
          {loading && !data ? (
            <div className="flex items-center justify-center gap-2 py-32 text-muted-foreground">
              <Spinner /> <span className="text-sm">Loading candles + zones…</span>
            </div>
          ) : error && !data ? (
            <div className="py-32 text-center text-sm text-destructive">{error}</div>
          ) : (
            <ChartCanvas candles={candles} analysis={analysis} toggles={toggles} height={440} symbol={symbol} tfKey={tf} />
          )}
        </div>
      </div>

      {/* side rail */}
      <aside className="space-y-4 min-w-0">
        {analysis && (
          <div className="rounded-lg border border-border bg-card p-4">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold tracking-widest text-muted-foreground">BIAS VERDICT</h3>
              <ZoneBadge kind={analysis.bias.score >= 0 ? "bullish" : "bearish"}>{analysis.bias.label}</ZoneBadge>
            </div>
            <div className="mt-3 h-2 rounded-full bg-secondary relative overflow-hidden">
              <div className="absolute inset-y-0 left-1/2 w-px bg-border" />
              <div
                className={cn("absolute inset-y-0", analysis.bias.score >= 0 ? "bg-primary" : "bg-destructive")}
                style={
                  analysis.bias.score >= 0
                    ? { left: "50%", width: `${Math.min(50, Math.abs(analysis.bias.score) / 2)}%` }
                    : { right: "50%", width: `${Math.min(50, Math.abs(analysis.bias.score) / 2)}%` }
                }
              />
            </div>
            <ul className="mt-3 space-y-1.5">
              {analysis.bias.drivers.map((d) => (
                <li key={d} className="flex gap-2 text-xs text-muted-foreground">
                  <span className="text-primary/60">▸</span>
                  {d}
                </li>
              ))}
            </ul>
            <div className="mt-3 pt-3 border-t border-border grid grid-cols-4 gap-2 text-center">
              <MiniStat label="ATR" value={fmtPrice(analysis.atr)} />
              <MiniStat label="EMA 9" value={fmtPrice(analysis.ema9)} />
              <MiniStat label="EMA 21" value={fmtPrice(analysis.ema21)} />
              <MiniStat label="VWAP" value={fmtPrice(analysis.vwap)} />
            </div>
          </div>
        )}

        {analysis?.pivots && (
          <div className="rounded-lg border border-border bg-card p-4">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold tracking-widest text-muted-foreground">PIVOT LEVELS</h3>
              <span className="text-[10px] text-muted-foreground">prev day H/L/C</span>
            </div>
            <PivotTable p={analysis.pivots} price={analysis.price} />
          </div>
        )}

        <ZoneListCard title="ORDER BLOCKS" items={zoneLists.obs.map((o) => ({
          left: o.kind === "bullish" ? "▲" : "▼",
          color: o.kind === "bullish" ? "text-primary" : "text-destructive",
          main: `${fmtPrice(o.bottom)} – ${fmtPrice(o.top)}`,
          sub: `vol ×${o.volumeRatio} · strength ${o.strength}${o.mitigated ? " · mitigated" : ""}`,
          dim: o.mitigated,
        }))} empty="No order blocks on this window." />

        <ZoneListCard title="FAIR VALUE GAPS" items={zoneLists.fvgs.map((g) => ({
          left: g.kind === "bullish" ? "▲" : "▼",
          color: g.kind === "bullish" ? "text-primary" : "text-destructive",
          main: `${fmtPrice(g.bottom)} – ${fmtPrice(g.top)}`,
          sub: `filled ${g.filledPct}% · size ${g.sizePct}%`,
          dim: g.filledPct > 80,
        }))} empty="No open FVGs." />

        <ZoneListCard title="LIQUIDITY POOLS" items={zoneLists.liq.map((l) => ({
          left: l.kind === "bearish" ? "◤" : "◣",
          color: l.kind === "bearish" ? "text-destructive" : "text-primary",
          main: `${fmtPrice(l.price)}`,
          sub: `${l.label} · ${l.touches} touch${l.touches > 1 ? "es" : ""}${l.swept ? " · swept" : ""}`,
          dim: l.swept,
        }))} empty="No liquidity mapped." />
      </aside>
    </div>
  );
}

function MiniStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded bg-secondary/60 px-2 py-1.5">
      <div className="text-[9px] tracking-wider text-muted-foreground">{label}</div>
      <div className="num text-xs font-semibold">{value}</div>
    </div>
  );
}

function MetricTag({ label, value, sub, tone = "flat" }: { label: string; value: string; sub?: string; tone?: "up" | "down" | "flat" }) {
  return (
    <div className="rounded border border-border bg-background/60 px-2.5 py-1.5 min-w-0">
      <div className="text-[9px] tracking-widest text-muted-foreground">{label}</div>
      <div className={cn("num text-xs font-bold truncate", tone === "up" ? "text-primary" : tone === "down" ? "text-destructive" : "text-foreground")}>{value}</div>
      {sub !== undefined && <div className="text-[9px] text-muted-foreground/70 truncate">{sub}</div>}
    </div>
  );
}

function PivotTable({ p, price }: { p: NonNullable<import("@/lib/market/types").Analysis["pivots"]>; price: number }) {
  const rows: [string, number, string][] = [
    ["R3", p.r3, "text-destructive"],
    ["R2", p.r2, "text-destructive"],
    ["R1", p.r1, "text-destructive"],
    ["P", p.pivot, "text-gold"],
    ["S1", p.s1, "text-primary"],
    ["S2", p.s2, "text-primary"],
    ["S3", p.s3, "text-primary"],
  ];
  return (
    <ul className="mt-2 divide-y divide-border/50">
      {rows.map(([label, val, color]) => {
        const dist = ((val - price) / price) * 100;
        return (
          <li key={label} className="flex items-center justify-between py-1">
            <span className={cn("num text-xs font-bold w-7", color)}>{label}</span>
            <span className="num text-xs">{fmtPrice(val)}</span>
            <span className={cn("num text-[10px] w-16 text-right", dist > 0 ? "text-destructive/80" : "text-primary/80")}>
              {dist > 0 ? "+" : ""}
              {dist.toFixed(2)}%
            </span>
          </li>
        );
      })}
      <li className="pt-1.5 text-[9px] text-muted-foreground/60 num">
        prev H {fmtPrice(p.prevHigh)} · L {fmtPrice(p.prevLow)} · C {fmtPrice(p.prevClose)}
      </li>
    </ul>
  );
}

function ZoneListCard({ title, items, empty }: { title: string; items: { left: string; color: string; main: string; sub: string; dim?: boolean }[]; empty: string }) {
  return (
    <div className="rounded-lg border border-border bg-card p-4">
      <h3 className="text-xs font-semibold tracking-widest text-muted-foreground">{title}</h3>
      {items.length === 0 ? (
        <p className="mt-2 text-xs text-muted-foreground/60">{empty}</p>
      ) : (
        <ul className="mt-2 divide-y divide-border/50 max-h-56 overflow-y-auto thin-scroll">
          {items.map((it, i) => (
            <li key={i} className={cn("flex gap-2 py-1.5", it.dim && "opacity-45")}>
              <span className={cn("text-xs mt-0.5", it.color)}>{it.left}</span>
              <div className="min-w-0">
                <div className="num text-xs font-semibold">{it.main}</div>
                <div className="text-[10px] text-muted-foreground truncate">{it.sub}</div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
