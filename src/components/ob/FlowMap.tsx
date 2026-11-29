"use client";

// ─── Flow Map ─────────────────────────────────────────────────────────────────
// The signature view: animated bullish (green) / bearish (red) streams fan out
// from side nodes into the build-up card stack. Each card carries OI build-up
// state, a candle sparkline, the active SMC zone, pivot levels R1/R2/S1/S2,
// reward:risk to the first pivots and a distance-based RISK tag.

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { EngineStatus, SymbolRow } from "@/lib/market/types";
import { MiniCandles } from "@/components/ob/MiniCandles";
import { pivotContext } from "@/components/ob/levels";
import { fmtPrice, fmtPct, SimTag, Spinner } from "@/components/ob/ui";
import { cn } from "@/lib/utils";

type FlowFilter = "all" | "long" | "short";

const MAX_CARDS = 16;
const BULL = "#22e584";
const BEAR = "#ff4d5e";
const GOLD = "#f0b350";

export function FlowMap({
  rows,
  status,
  onOpen,
}: {
  rows: SymbolRow[];
  status: EngineStatus | null;
  onOpen: (symbol: string) => void;
}) {
  const [filter, setFilter] = useState<FlowFilter>("all");

  const counts = useMemo(
    () => ({
      long: rows.filter((r) => r.buildUp?.state === "LONG_BUILDUP").length,
      short: rows.filter((r) => r.buildUp?.state === "SHORT_BUILDUP").length,
      flowing: rows.filter((r) => r.buildUp && r.buildUp.state !== "NEUTRAL").length,
    }),
    [rows],
  );

  const cards = useMemo(() => {
    let out = rows.filter((r) => r.buildUp && r.buildUp.state !== "NEUTRAL");
    if (filter === "long") out = out.filter((r) => r.buildUp?.state === "LONG_BUILDUP" || r.buildUp?.state === "SHORT_COVERING");
    if (filter === "short") out = out.filter((r) => r.buildUp?.state === "SHORT_BUILDUP" || r.buildUp?.state === "LONG_UNWINDING");
    const byIntensity = out.sort((a, b) => (b.buildUp?.intensity ?? 0) - (a.buildUp?.intensity ?? 0));
    // keep both sides of the tape visible: half the slots per stream when both exist
    if (filter === "all") {
      const bullSide = byIntensity.filter((r) => (r.buildUp?.state ?? "") === "LONG_BUILDUP" || (r.buildUp?.state ?? "") === "SHORT_COVERING");
      const bearSide = byIntensity.filter((r) => !bullSide.includes(r));
      if (bullSide.length > 0 && bearSide.length > 0) {
        const half = Math.floor(MAX_CARDS / 2);
        const picked = [...bullSide.slice(0, half), ...bearSide.slice(0, half)];
        return picked.sort((a, b) => (b.buildUp?.intensity ?? 0) - (a.buildUp?.intensity ?? 0));
      }
    }
    return byIntensity.slice(0, MAX_CARDS);
  }, [rows, filter]);

  // ── geometry: measure card centres relative to the canvas each layout change
  const canvasWrapRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const cardEls = useRef<Map<string, HTMLElement>>(new Map());
  const targets = useRef<{ symbol: string; y: number; bull: boolean; intensity: number }[]>([]);
  const stackRef = useRef<HTMLDivElement | null>(null);

  const measure = useCallback(() => {
    const wrap = canvasWrapRef.current;
    if (!wrap) return;
    const base = wrap.getBoundingClientRect();
    const next: typeof targets.current = [];
    for (const r of cards) {
      const el = cardEls.current.get(r.symbol);
      if (!el) continue;
      const cr = el.getBoundingClientRect();
      next.push({
        symbol: r.symbol,
        y: cr.top - base.top + cr.height / 2,
        bull: (r.buildUp?.state ?? "") === "LONG_BUILDUP" || (r.buildUp?.state ?? "") === "SHORT_COVERING",
        intensity: r.buildUp?.intensity ?? 0,
      });
    }
    targets.current = next;
  }, [cards]);

  useEffect(() => {
    measure();
    const t = setTimeout(measure, 60); // after fonts/layout settle
    return () => clearTimeout(t);
  }, [measure, filter]);

  useEffect(() => {
    const wrap = canvasWrapRef.current;
    const stack = stackRef.current;
    if (!wrap) return;
    const ro = new ResizeObserver(() => measure());
    ro.observe(wrap);
    if (stack) ro.observe(stack);
    return () => ro.disconnect();
  }, [measure]);

  // ── animation loop
  useEffect(() => {
    const cv = canvasRef.current;
    if (!cv) return;
    let raf = 0;
    const t0 = performance.now();

    const draw = (now: number) => {
      raf = requestAnimationFrame(draw);
      const wrap = canvasWrapRef.current;
      const ctx = cv.getContext("2d");
      if (!wrap || !ctx) return;
      const w = wrap.clientWidth;
      const h = wrap.clientHeight;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) {
        cv.width = Math.round(w * dpr);
        cv.height = Math.round(h * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      const t = (now - t0) / 1000;
      const tt = targets.current;
      const x0 = 30;
      const bullY0 = h * 0.72;
      const bearY0 = h * 0.28;
      const x1 = w - 6;

      // faint grid
      ctx.strokeStyle = "rgba(148,163,184,0.05)";
      ctx.lineWidth = 1;
      for (let gy = 0.2; gy < 1; gy += 0.2) {
        ctx.beginPath();
        ctx.moveTo(0, h * gy);
        ctx.lineTo(w, h * gy);
        ctx.stroke();
      }

      if (tt.length === 0) {
        ctx.fillStyle = "rgba(148,163,184,0.45)";
        ctx.font = "11px ui-monospace, monospace";
        ctx.fillText("sweeping the F&O universe — flows appear as build-ups form…", 16, h / 2);
        return;
      }

      const bez = (p0: number, p1: number, p2: number, p3: number, u: number) => {
        const v = 1 - u;
        return v * v * v * p0 + 3 * v * v * u * p1 + 3 * v * u * u * p2 + u * u * u * p3;
      };

      const bullTargets = tt.filter((d) => d.bull);
      const bearTargets = tt.filter((d) => !d.bull);

      // trunk glow toward each side's average landing height
      const trunk = (y0: number, list: typeof tt, color: string) => {
        if (list.length === 0) return;
        const avgY = list.reduce((a, d) => a + d.y, 0) / list.length;
        ctx.strokeStyle = color;
        ctx.globalAlpha = 0.22;
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.bezierCurveTo(x0 + (x1 - x0) * 0.42, y0, x1 - (x1 - x0) * 0.3, avgY, x1, avgY);
        ctx.stroke();
        ctx.globalAlpha = 1;
      };
      trunk(bullY0, bullTargets, BULL);
      trunk(bearY0, bearTargets, BEAR);

      // per-card stream + travelling particles
      for (const d of tt) {
        const y0 = d.bull ? bullY0 : bearY0;
        const color = d.bull ? BULL : BEAR;
        const alpha = 0.3 + (d.intensity / 100) * 0.45;
        const cp1x = x0 + (x1 - x0) * 0.42;
        const cp2x = x1 - (x1 - x0) * 0.3;

        ctx.strokeStyle = color;
        ctx.globalAlpha = alpha;
        ctx.lineWidth = 1.2 + (d.intensity / 100) * 1.4;
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.bezierCurveTo(cp1x, y0, cp2x, d.y, x1, d.y);
        ctx.stroke();
        ctx.globalAlpha = 1;

        // particles
        const speed = 0.24 + (d.intensity / 100) * 0.22;
        for (let k = 0; k < 2; k++) {
          const u = (t * speed + k * 0.5 + (d.symbol.charCodeAt(0) % 10) / 17) % 1;
          const px = bez(x0, cp1x, cp2x, x1, u);
          const py = bez(y0, y0, d.y, d.y, u);
          const fade = Math.sin(u * Math.PI);
          ctx.fillStyle = color;
          ctx.globalAlpha = 0.35 + fade * 0.6;
          ctx.shadowColor = color;
          ctx.shadowBlur = 7;
          ctx.beginPath();
          ctx.arc(px, py, 1.6 + fade * 1.1, 0, Math.PI * 2);
          ctx.fill();
          ctx.shadowBlur = 0;
          ctx.globalAlpha = 1;
        }
      }

      // side nodes with pulse rings
      const node = (y: number, color: string, label: string, sub: string) => {
        const pulse = 6 + Math.sin(t * 2.4) * 2;
        ctx.strokeStyle = color;
        ctx.globalAlpha = 0.35;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(x0, y, pulse + 4, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = 1;
        ctx.fillStyle = color;
        ctx.shadowColor = color;
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.arc(x0, y, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.fillStyle = color;
        ctx.font = "bold 10px ui-monospace, monospace";
        ctx.fillText(label, x0 + 14, y - 2);
        ctx.fillStyle = "rgba(148,163,184,0.55)";
        ctx.font = "9px ui-monospace, monospace";
        ctx.fillText(sub, x0 + 14, y + 10);
      };
      node(bearY0, BEAR, "BEARISH", `${bearTargets.length} streams`);
      node(bullY0, BULL, "BULLISH", `${bullTargets.length} streams`);

      // landing ticks at right edge
      for (const d of tt) {
        ctx.strokeStyle = d.bull ? BULL : BEAR;
        ctx.globalAlpha = 0.5;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x1, d.y - 4);
        ctx.lineTo(x1, d.y + 4);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
    };

    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, []);

  const nextIn = status?.nextRefreshAt ? Math.max(0, Math.round((status.nextRefreshAt - Date.now()) / 1000)) : null;

  return (
    <div className="rounded-lg border border-border bg-[#080c12] overflow-hidden">
      {/* header */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 border-b border-border bg-card">
        <h2 className="text-sm font-semibold tracking-widest mr-auto">
          FLOW MAP
          <span className="ml-3 text-[10px] font-normal tracking-normal text-muted-foreground hidden sm:inline">build-up streams → cards, refreshed each cycle</span>
        </h2>
        <div className="flex items-center gap-1.5">
          <span className="h-1.5 w-1.5 rounded-full bg-primary animate-pulse" />
          <span className="text-[10px] num text-muted-foreground">{status ? `${Math.round(status.liveRatio * 100)}% live` : "connecting…"}</span>
        </div>
        <div className="flex rounded-md border border-border overflow-hidden">
          {(
            [
              ["all", `ALL ${counts.flowing}`],
              ["long", `LONG ${counts.long}`],
              ["short", `SHORT ${counts.short}`],
            ] as [FlowFilter, string][]
          ).map(([k, label]) => (
            <button
              key={k}
              onClick={() => setFilter(k)}
              className={cn(
                "px-2.5 py-1 text-[10px] num font-semibold tracking-wider transition-colors",
                filter === k ? "bg-secondary text-foreground" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-col md:flex-row">
        {/* stream canvas (desktop) */}
        <div ref={canvasWrapRef} className="relative hidden md:block md:w-[46%] lg:w-[52%] h-[600px]">
          <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />
          <div className="absolute bottom-3 left-4 text-[9px] leading-relaxed text-muted-foreground/60 max-w-[240px]">
            streams = position build-up conviction · thickness &amp; speed follow intensity · R:R = reward to first pivot ÷ risk to first pivot
          </div>
        </div>

        {/* card stack */}
        <div ref={stackRef} onScroll={measure} className="md:w-[54%] lg:w-[48%] md:border-l border-border h-[600px] overflow-y-auto thin-scroll">
          {rows.length === 0 ? (
            <div className="flex items-center justify-center gap-2 h-full text-muted-foreground">
              <Spinner /> <span className="text-sm">Scanning position build-up…</span>
            </div>
          ) : cards.length === 0 ? (
            <div className="h-full flex items-center justify-center text-sm text-muted-foreground">No build-up in this bucket right now.</div>
          ) : (
            <div className="p-3 space-y-2.5">
              {cards.map((r) => (
                <FlowCard key={r.symbol} r={r} onOpen={onOpen} refCb={(el) => {
                  if (el) cardEls.current.set(r.symbol, el);
                  else cardEls.current.delete(r.symbol);
                }} />
              ))}
            </div>
          )}
        </div>
      </div>

      {/* footer ticker */}
      <div className="flex items-center justify-between px-4 py-2 border-t border-border bg-card text-[10px] num text-muted-foreground">
        <span className="flex items-center gap-2">
          <span className="h-1 w-1 rounded-full bg-gold animate-pulse" />
          {status?.marketOpen ? "live" : "post-session"} · waiting for the next update…
        </span>
        <span>next refresh {nextIn != null ? `${String(Math.floor(nextIn / 60)).padStart(2, "0")}:${String(nextIn % 60).padStart(2, "0")}` : "—"}</span>
      </div>
    </div>
  );
}

// ─── build-up card ────────────────────────────────────────────────────────────

function FlowCard({
  r,
  onOpen,
  refCb,
}: {
  r: SymbolRow;
  onOpen: (s: string) => void;
  refCb: (el: HTMLDivElement | null) => void;
}) {
  const bu = r.buildUp!;
  const bull = bu.state === "LONG_BUILDUP" || bu.state === "SHORT_COVERING";
  const bear = !bull;
  const accent = bu.state === "LONG_BUILDUP" ? BULL : bu.state === "SHORT_BUILDUP" ? BEAR : bu.state === "LONG_UNWINDING" ? GOLD : "#58c4dd";
  const pc = pivotContext(r.price, r.pivots);
  const nearestR = pc.resistance != null && (pc.support == null || Math.abs(pc.resistance - r.price) <= Math.abs(r.price - pc.support));

  return (
    <div
      ref={refCb}
      onClick={() => onOpen(r.symbol)}
      className="rounded-md border bg-card cursor-pointer hover:bg-secondary/50 transition-colors overflow-hidden"
      style={{ borderColor: `${accent}55`, borderLeft: `3px solid ${accent}` }}
    >
      <div className="px-3 pt-2.5 pb-2">
        {/* row 1 — verdict tags */}
        <div className="flex items-center gap-2">
          <span
            className="num text-[10px] font-black tracking-widest px-1.5 py-0.5 rounded"
            style={{ background: `${accent}1f`, color: accent, border: `1px solid ${accent}55` }}
          >
            {bull ? "BULL" : "BEAR"}
          </span>
          <span className="num text-[9px] font-bold tracking-wider" style={{ color: accent }}>
            {bu.label}
          </span>
          <span className="num text-[9px] text-muted-foreground/70">OI {fmtPct(bu.oiChgPct)}</span>
          <span className="ml-auto flex items-center gap-1.5">
            <SimTag mode={r.dataMode} />
            <span className="num text-[9px] text-muted-foreground/60" title="build-up conviction">INT {bu.intensity}</span>
          </span>
        </div>

        {/* row 2 — symbol / price / change */}
        <div className="mt-1.5 flex items-baseline gap-2">
          <span className="num text-sm font-bold tracking-tight">{r.symbol}</span>
          <span className="num text-xs text-muted-foreground">₹{fmtPrice(r.price)}</span>
          <span className={cn("num text-xs font-semibold ml-auto", r.changePct > 0 ? "text-primary" : r.changePct < 0 ? "text-destructive" : "text-muted-foreground")}>
            Δ {fmtPct(r.changePct)}
          </span>
        </div>
        <span className="text-[9px] text-muted-foreground block truncate">{r.name}</span>

        {/* row 3 — sparkline */}
        <div className="mt-1.5 -mx-1">
          {r.spark && r.spark.length > 3 ? <MiniCandles bars={r.spark} up={bull} height={38} className="w-full" /> : <div className="h-[38px]" />}
        </div>

        {/* row 4 — zone + R:R */}
        <div className="mt-1.5 flex items-center justify-between text-[10px]">
          {r.zone ? (
            <span className="num truncate" style={{ color: r.zone.kind === "bullish" ? BULL : BEAR }}>
              ZONE {r.zone.kind === "bullish" ? "▲" : "▼"} {fmtPrice(r.zone.bottom)}–{fmtPrice(r.zone.top)}
            </span>
          ) : (
            <span className="text-muted-foreground/50">ZONE —</span>
          )}
          <span className="num text-muted-foreground">
            R:R <b className={cn(pc.rr != null ? (pc.rr >= 1 ? "text-primary" : "text-gold") : "text-muted-foreground/50")}>{pc.rr != null ? pc.rr.toFixed(1) : "—"}</b>
          </span>
        </div>

        {/* row 5 — pivot strip + risk */}
        <div className="mt-2 flex flex-wrap items-center gap-1">
          <PivPill label="R3" v={r.pivots?.r3} tone="bear" dim />
          <PivPill label="R2" v={r.pivots?.r2} tone="bear" dim />
          <PivPill label="R1" v={r.pivots?.r1} tone="bear" hot={nearestR} />
          <span className="num text-[9px] font-bold text-gold px-1">₹{fmtPrice(r.price)}</span>
          <PivPill label="S1" v={r.pivots?.s1} tone="bull" hot={!nearestR} />
          <PivPill label="S2" v={r.pivots?.s2} tone="bull" dim />
          <PivPill label="S3" v={r.pivots?.s3} tone="bull" dim />
          <span
            className="num ml-auto text-[8px] font-black tracking-wider px-1 py-0.5 rounded"
            style={
              pc.riskTag === "LOW"
                ? { background: `${BULL}1a`, color: BULL }
                : pc.riskTag === "MED"
                  ? { background: `${GOLD}1a`, color: GOLD }
                  : pc.riskTag === "HIGH"
                    ? { background: `${BEAR}1a`, color: BEAR }
                    : { color: "rgba(148,163,184,0.5)" }
            }
          >
            RISK {pc.riskTag}
          </span>
        </div>
      </div>
    </div>
  );
}

function PivPill({ label, v, tone, dim, hot }: { label: string; v: number | undefined; tone: "bear" | "bull"; dim?: boolean; hot?: boolean }) {
  const color = tone === "bear" ? BEAR : BULL;
  return (
    <span
      className="num text-[8.5px] px-1 py-0.5 rounded whitespace-nowrap"
      style={{
        color,
        background: `${color}${hot ? "22" : dim ? "0a" : "12"}`,
        opacity: dim ? 0.55 : 1,
        outline: hot ? `1px solid ${color}66` : "none",
      }}
      title={`${label} pivot`}
    >
      {label} {v != null ? fmtPrice(v) : "—"}
    </span>
  );
}
