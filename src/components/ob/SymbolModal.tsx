"use client";

// ─── Symbol detail modal ──────────────────────────────────────────────────────
// Clicking a flow / build-up card opens this drill-down: metric strip
// (RANK · OI · VWAP · ZONE · R:R · CONV · Δ · OB · R1/R2 · RULE), a static
// candle chart annotated with pivot levels + session VWAP + the active zone,
// and the demo paywall (ACCESS LOCKED → ₹22/day unlock, persisted locally).

import { useEffect, useMemo, useRef, useState } from "react";
import { fetchSymbol, usePoll } from "@/components/ob/api";
import { pivotContext, ruleCheck } from "@/components/ob/levels";
import { BuildUpChip, fmtPrice, fmtPct, PctText, Spinner } from "@/components/ob/ui";
import type { Analysis, Candle, SymbolRow } from "@/lib/market/types";
import { cn } from "@/lib/utils";

const BULL = "#22e584";
const BEAR = "#ff4d5e";
const GOLD = "#f0b350";
const VWAP_COL = "#b48cff";

const LS_KEY = "ob_unlocked";

function readUnlocked(): boolean {
  try {
    return typeof window !== "undefined" && window.localStorage.getItem(LS_KEY) === "1";
  } catch {
    return false;
  }
}

export function SymbolModal({
  symbol,
  rows,
  onClose,
  onOpenChart,
}: {
  symbol: string;
  rows: SymbolRow[];
  onClose: () => void;
  onOpenChart: (s: string) => void;
}) {
  const { data, loading, error } = usePoll(() => fetchSymbol(symbol), 30_000, symbol);
  const [unlocked, setUnlocked] = useState(() => readUnlocked());
  const [activating, setActivating] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [onClose]);

  const row = useMemo(() => rows.find((r) => r.symbol === symbol) ?? null, [rows, symbol]);
  const rank = useMemo(() => {
    if (rows.length === 0) return null;
    const sorted = [...rows].sort((a, b) => b.score - a.score);
    return sorted.findIndex((r) => r.symbol === symbol) + 1;
  }, [rows, symbol]);

  const analysis: Analysis | null = data?.analysis ?? null;
  const candles: Candle[] = data?.candles ?? [];
  const quote = data?.quote ?? null;

  const pc = pivotContext(quote?.price ?? analysis?.price ?? 0, analysis?.pivots ?? row?.pivots ?? null);

  const nearestOb = useMemo(() => {
    if (!analysis) return null;
    const active = analysis.orderBlocks.filter((b) => !b.mitigated);
    if (active.length === 0) return null;
    return active.reduce((best, b) => {
      const d = Math.abs((b.top + b.bottom) / 2 - analysis.price);
      const bd = Math.abs((best.top + best.bottom) / 2 - analysis.price);
      return d < bd ? b : best;
    });
  }, [analysis]);

  const rule = useMemo(() => {
    if (!analysis) return null;
    const activeBull = analysis.orderBlocks.some((b) => !b.mitigated && b.kind === "bullish" && b.top < analysis.price);
    const activeBear = analysis.orderBlocks.some((b) => !b.mitigated && b.kind === "bearish" && b.bottom > analysis.price);
    return ruleCheck({
      score: analysis.bias.score,
      changePct: quote?.changePct ?? row?.changePct ?? 0,
      price: analysis.price,
      vwap: analysis.vwap,
      pivots: analysis.pivots ?? row?.pivots ?? null,
      ema9: analysis.ema9,
      ema21: analysis.ema21,
      hasBullOB: activeBull,
      hasBearOB: activeBear,
      oiChgPct: row?.buildUp?.oiChgPct ?? 0,
    });
  }, [analysis, quote, row]);

  const unlock = () => {
    setActivating(true);
    setTimeout(() => {
      try {
        window.localStorage.setItem(LS_KEY, "1");
      } catch {
        /* private mode — unlock for the session anyway */
      }
      setUnlocked(true);
      setActivating(false);
    }, 1100);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6" role="dialog" aria-modal="true" aria-label={`${symbol} detail`}>
      <div className="absolute inset-0 bg-black/70 backdrop-blur-[3px]" onClick={onClose} />
      <div className="relative w-full max-w-3xl max-h-[92vh] overflow-y-auto thin-scroll rounded-xl border border-border bg-[#0a0e14] shadow-2xl glow-bull">
        {/* header */}
        <div className="sticky top-0 z-10 flex items-center gap-3 px-4 py-3 border-b border-border bg-[#0a0e14]/95 backdrop-blur">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="num text-lg font-bold tracking-tight">{symbol}</h2>
              <BuildUpChip bu={row?.buildUp} />
            </div>
            <span className="text-[10px] text-muted-foreground block truncate">{data?.name ?? row?.name ?? ""}</span>
          </div>
          <div className="ml-4 text-right">
            <div className="num text-base font-semibold">{fmtPrice(quote?.price ?? row?.price)}</div>
            <PctText v={quote?.changePct ?? row?.changePct ?? 0} />
          </div>
          <div className="ml-auto flex items-center gap-2">
            <button
              onClick={() => onOpenChart(symbol)}
              className="hidden sm:block h-8 rounded-md border border-border px-3 text-[11px] text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors"
            >
              full chart →
            </button>
            <button onClick={onClose} aria-label="Close" className="h-8 w-8 rounded-md border border-border text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors">
              ✕
            </button>
          </div>
        </div>

        {loading && !data ? (
          <div className="flex items-center justify-center gap-2 py-24 text-muted-foreground">
            <Spinner /> <span className="text-sm">Loading drill-down…</span>
          </div>
        ) : error && !data ? (
          <div className="py-24 text-center text-sm text-destructive">{error}</div>
        ) : (
          <>
            {/* metric strip */}
            <div className="grid grid-cols-3 sm:grid-cols-5 gap-px bg-border/60 border-b border-border">
              <Cell label="RANK" value={rank ? `#${rank}` : "—"} sub={rank ? `of ${rows.length} by bias` : ""} />
              <Cell
                label="OI Δ (EST)"
                value={row?.buildUp ? fmtPct(row.buildUp.oiChgPct) : "—"}
                tone={row?.buildUp && row.buildUp.oiChgPct > 4 ? "up" : row?.buildUp && row.buildUp.oiChgPct < -4 ? "down" : "flat"}
                sub="vol-derived"
              />
              <Cell
                label="VWAP"
                value={analysis && analysis.vwap > 0 ? fmtPrice(analysis.vwap) : "—"}
                tone={analysis && analysis.vwap > 0 && quote ? (quote.price >= analysis.vwap ? "up" : "down") : "flat"}
                sub={analysis && analysis.vwap > 0 && quote ? (quote.price >= analysis.vwap ? "above" : "below") : ""}
              />
              <Cell
                label="ZONE"
                value={nearestOb ? `${fmtPrice(nearestOb.bottom)}–${fmtPrice(nearestOb.top)}` : "none"}
                tone={nearestOb ? (nearestOb.kind === "bullish" ? "up" : "down") : "flat"}
                sub={nearestOb ? (nearestOb.kind === "bullish" ? "bullish OB" : "bearish OB") : "no active zone"}
              />
              <Cell label="R:R" value={pc.rr != null ? pc.rr.toFixed(1) : "—"} tone={pc.rr != null ? (pc.rr >= 1 ? "up" : "flat") : "flat"} sub="to first pivots" />
              <Cell
                label="CONV"
                value={analysis ? analysis.bias.label.replace("STRONG ", "S.") : "—"}
                tone={analysis ? (analysis.bias.score > 15 ? "up" : analysis.bias.score < -15 ? "down" : "flat") : "flat"}
                sub={analysis ? `score ${analysis.bias.score > 0 ? "+" : ""}${analysis.bias.score}` : ""}
              />
              <Cell label="Δ DAY" value={fmtPct(quote?.changePct ?? row?.changePct ?? 0)} tone={(quote?.changePct ?? row?.changePct ?? 0) > 0 ? "up" : (quote?.changePct ?? row?.changePct ?? 0) < 0 ? "down" : "flat"} sub="spot" />
              <Cell
                label="OB DIST"
                value={nearestOb ? `${(Math.abs((nearestOb.top + nearestOb.bottom) / 2 - (analysis?.price ?? 0)) / (analysis?.price || 1) * 100).toFixed(2)}%` : "—"}
                sub="to nearest OB"
              />
              <Cell
                label="R1 / R2"
                value={analysis?.pivots ? `${fmtPrice(analysis.pivots.r1)} / ${fmtPrice(analysis.pivots.r2)}` : "—"}
                sub={pc.support != null ? `nearest sup ${fmtPrice(pc.support)}` : "no pivots"}
              />
              <Cell
                label="RULE"
                value={rule ? `${rule.passed}/${rule.total}` : "—"}
                tone={rule ? (rule.passed >= 5 ? "up" : rule.passed <= 2 ? "down" : "flat") : "flat"}
                sub={rule ? rule.items.filter((i) => i.ok).map((i) => `✓ ${i.label}`).join(" · ") || "no confluence" : ""}
              />
            </div>

            {/* chart with paywall */}
            <div className="relative px-3 pt-3 pb-1">
              {analysis && analysis.pivots ? (
                <PivotChart candles={candles} analysis={analysis} />
              ) : (
                <div className="h-64 flex items-center justify-center text-xs text-muted-foreground">no prior session — pivots unavailable</div>
              )}

              {!unlocked && (
                <div className="absolute inset-3 rounded-md bg-[#080c12]/72 backdrop-blur-[5px] flex flex-col items-center justify-center text-center px-6">
                  <svg width="34" height="34" viewBox="0 0 24 24" fill="none" className="mb-3" aria-hidden>
                    <rect x="4" y="10" width="16" height="10" rx="2" stroke={GOLD} strokeWidth="1.6" />
                    <path d="M8 10V7a4 4 0 0 1 8 0v3" stroke={GOLD} strokeWidth="1.6" />
                    <circle cx="12" cy="15" r="1.4" fill={GOLD} />
                  </svg>
                  <p className="num text-sm font-black tracking-[0.3em] text-foreground">ACCESS LOCKED</p>
                  <p className="mt-1.5 text-[11px] text-muted-foreground max-w-xs">
                    Live build-up classification, pivot reaction stats and zone intelligence for <span className="num text-foreground">{symbol}</span> sit behind the day pass.
                  </p>
                  <button
                    onClick={unlock}
                    disabled={activating}
                    className="mt-4 h-9 rounded-md bg-gold text-[#221600] px-5 text-xs font-bold tracking-wide hover:brightness-110 transition disabled:opacity-70 flex items-center gap-2"
                  >
                    {activating ? (
                      <>
                        <Spinner className="text-[#221600]" /> activating pass…
                      </>
                    ) : (
                      "Unlock for ₹22 a day"
                    )}
                  </button>
                  <p className="mt-2 text-[9px] text-muted-foreground/60">demo replica — no real payment, unlock persists locally</p>
                </div>
              )}
            </div>

            {/* footer */}
            <div className="flex items-center justify-between px-4 py-2.5 border-t border-border text-[10px] num text-muted-foreground">
              <span className="flex items-center gap-2">
                <span className="h-1 w-1 rounded-full bg-gold animate-pulse" />
                waiting for the next update…
              </span>
              <button onClick={() => onOpenChart(symbol)} className="sm:hidden text-gold/90 underline underline-offset-2">
                full chart →
              </button>
              <span>{data?.dataMode === "sim" ? "SIM fallback data" : "yahoo finance · delayed"}</span>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function Cell({ label, value, sub, tone = "flat" }: { label: string; value: string; sub?: string; tone?: "up" | "down" | "flat" }) {
  return (
    <div className="bg-[#0c111a] px-3 py-2">
      <div className="text-[8.5px] tracking-[0.18em] text-muted-foreground">{label}</div>
      <div className={cn("num text-[11.5px] font-bold truncate", tone === "up" ? "text-primary" : tone === "down" ? "text-destructive" : "text-foreground")}>{value}</div>
      {sub ? <div className="text-[8.5px] text-muted-foreground/70 truncate" title={sub}>{sub}</div> : null}
    </div>
  );
}

// ─── static mini chart with pivot / vwap / zone annotations ───────────────────

function PivotChart({ candles, analysis }: { candles: Candle[]; analysis: Analysis }) {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const cv = ref.current;
    if (!cv || candles.length < 5) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = cv.clientWidth;
    const h = cv.clientHeight;
    cv.width = Math.round(w * dpr);
    cv.height = Math.round(h * dpr);
    const ctx = cv.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    const p = analysis.pivots!;
    const view = candles.slice(-48);
    const padL = 8;
    const padR = 74; // room for level labels
    const padT = 12;
    const padB = 8;

    let lo = Math.min(...view.map((c) => c.low), p.s2);
    let hi = Math.max(...view.map((c) => c.high), p.r2);
    if (hi - lo < 1e-9) hi = lo + 1;
    const y = (v: number) => padT + (1 - (v - lo) / (hi - lo)) * (h - padT - padB);
    const n = view.length;
    const slot = (w - padL - padR) / n;
    const bw = Math.max(1.5, Math.min(6, slot * 0.62));

    // zone rectangle (nearest active OB)
    const active = analysis.orderBlocks.filter((b) => !b.mitigated);
    if (active.length > 0) {
      const z = active.reduce((best, b) => {
        const d = Math.abs((b.top + b.bottom) / 2 - analysis.price);
        const bd = Math.abs((best.top + best.bottom) / 2 - analysis.price);
        return d < bd ? b : best;
      });
      const zy = Math.min(y(z.top), y(z.bottom));
      const zh = Math.max(2, Math.abs(y(z.top) - y(z.bottom)));
      ctx.fillStyle = z.kind === "bullish" ? "rgba(34,229,132,0.10)" : "rgba(255,77,94,0.10)";
      ctx.fillRect(padL, zy, w - padL - padR, zh);
      ctx.fillStyle = z.kind === "bullish" ? BULL : BEAR;
      ctx.font = "bold 9px ui-monospace, monospace";
      ctx.fillText(`Z ${z.kind === "bullish" ? "▲" : "▼"}`, padL + 4, zy + 10);
    }

    // candles
    for (let i = 0; i < n; i++) {
      const c = view[i];
      const x = padL + i * slot + slot / 2;
      const up = c.close >= c.open;
      ctx.strokeStyle = up ? BULL : BEAR;
      ctx.fillStyle = up ? BULL : BEAR;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x, y(c.high));
      ctx.lineTo(x, y(c.low));
      ctx.stroke();
      const yo = y(c.open);
      const yc = y(c.close);
      ctx.fillRect(x - bw / 2, Math.min(yo, yc), bw, Math.max(1, Math.abs(yc - yo)));
    }

    // VWAP path (today only)
    if (analysis.vwap > 0) {
      const lastTime = view[view.length - 1].time;
      const dayStart = lastTime - ((lastTime + 19800) % 86400); // IST midnight epoch approx
      ctx.strokeStyle = VWAP_COL;
      ctx.lineWidth = 1.2;
      ctx.globalAlpha = 0.9;
      ctx.beginPath();
      let started = false;
      let pv = 0;
      let vol = 0;
      for (let i = 0; i < n; i++) {
        const c = view[i];
        if (c.time < dayStart) continue;
        const tp = (c.high + c.low + c.close) / 3;
        pv += tp * c.volume;
        vol += c.volume;
        if (vol <= 0) continue;
        const v = pv / vol;
        const x = padL + i * slot + slot / 2;
        if (!started) {
          ctx.moveTo(x, y(v));
          started = true;
        } else ctx.lineTo(x, y(v));
      }
      ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.fillStyle = VWAP_COL;
      ctx.font = "9px ui-monospace, monospace";
      ctx.fillText("VWAP", padL + 4, y(analysis.vwap) - 4);
    }

    // pivot lines with labels
    const lines: [string, number, string][] = [
      ["R2", p.r2, BEAR],
      ["R1", p.r1, BEAR],
      ["P", p.pivot, GOLD],
      ["S1", p.s1, BULL],
      ["S2", p.s2, BULL],
    ];
    ctx.font = "bold 9px ui-monospace, monospace";
    for (const [label, v, color] of lines) {
      const ly = y(v);
      ctx.setLineDash([4, 3]);
      ctx.strokeStyle = color;
      ctx.globalAlpha = 0.65;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(padL, ly);
      ctx.lineTo(w - padR + 6, ly);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.globalAlpha = 1;
      ctx.fillStyle = color;
      ctx.fillText(`${label} ${fmtPrice(v)}`, w - padR + 10, ly + 3);
    }
  }, [candles, analysis]);

  return <canvas ref={ref} className="w-full h-64 rounded-md border border-border bg-[#080c12]" aria-label={`${analysis.symbol} pivot chart`} />;
}
