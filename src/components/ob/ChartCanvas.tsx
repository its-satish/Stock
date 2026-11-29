"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { Analysis, Candle } from "@/lib/market/types";

export interface Toggles {
  ob: boolean;
  fvg: boolean;
  liq: boolean;
  vp: boolean;
  ema: boolean;
  pivots: boolean;
  vwap: boolean;
}

const COL = {
  bg: "#080c12",
  grid: "#131c2a",
  axis: "#7d8ca0",
  up: "#22e584",
  upFill: "#22e58426",
  down: "#ff4d5e",
  downFill: "#ff4d5e26",
  bull: "#22e584",
  bear: "#ff4d5e",
  gold: "#f0b350",
  ema9: "#58c4dd",
  ema21: "#f0b350",
  vwap: "#b48cff",
  text: "#dbe4ee",
};

const AXIS_W = 62;
const AXIS_H = 22;

function emaSeries(candles: Candle[], period: number): number[] {
  const k = 2 / (period + 1);
  const out: number[] = [];
  let e = candles[0]?.close ?? 0;
  candles.forEach((c, i) => {
    e = i === 0 ? c.close : c.close * k + e * (1 - k);
    out.push(e);
  });
  return out;
}

function dayKeyOf(epochSec: number): string {
  return new Date(epochSec * 1000 + 330 * 60000).toISOString().slice(0, 10);
}

export function ChartCanvas({ candles, analysis, toggles, height, symbol, tfKey }: { candles: Candle[]; analysis: Analysis | null; toggles: Toggles; height: number; symbol: string; tfKey?: string }) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [size, setSize] = useState({ w: 800, h: height });
  const [view, setView] = useState<{ i0: number; i1: number } | null>(null);
  const [cursor, setCursor] = useState<{ x: number; y: number } | null>(null);
  const dragRef = useRef<{ x: number; i0: number; i1: number } | null>(null);
  const [tip, setTip] = useState<Candle | null>(null);

  const dataKey = `${symbol}|${tfKey ?? ""}|${candles.length}`;

  // establish / reset viewport when symbol changes or new bars arrive
  // (prevKey starts null so the first render always sets a viewport)
  const [prevKey, setPrevKey] = useState<string | null>(null);
  if (prevKey !== dataKey) {
    setPrevKey(dataKey);
    if (candles.length > 0) {
      const count = Math.min(120, candles.length);
      setView({ i0: Math.max(0, candles.length - count), i1: candles.length });
    } else {
      setView(null);
    }
  }

  // resize observer
  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      const r = entries[0].contentRect;
      setSize({ w: Math.max(320, r.width), h: height });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [height]);

  // ─── draw ───
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !view || candles.length === 0) return;
    const dpr = window.devicePixelRatio || 1;
    const w = size.w;
    const h = size.h;
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const plotW = w - AXIS_W;
    const plotH = h - AXIS_H;
    ctx.fillStyle = COL.bg;
    ctx.fillRect(0, 0, w, h);

    const i0 = Math.max(0, Math.floor(view.i0));
    const i1 = Math.min(candles.length, Math.ceil(view.i1));
    const vis = candles.slice(i0, i1);
    if (vis.length === 0) return;
    const barW = plotW / (i1 - i0);

    let hi = Math.max(...vis.map((c) => c.high));
    let lo = Math.min(...vis.map((c) => c.low));
    const span = hi - lo || hi * 0.01;
    hi += span * 0.06;
    lo -= span * 0.06;

    // include active zones in fit (clamped)
    if (analysis) {
      const clamp = (v: number) => Math.max(lo - span * 0.5, Math.min(hi + span * 0.5, v));
      if (toggles.ob)
        for (const b of analysis.orderBlocks) {
          if (!b.mitigated) {
            hi = Math.max(hi, clamp(b.top));
            lo = Math.min(lo, clamp(b.bottom));
          }
        }
      if (toggles.liq)
        for (const l of analysis.liquidity) {
          if (!l.swept) {
            hi = Math.max(hi, clamp(l.price));
            lo = Math.min(lo, clamp(l.price));
          }
        }
      if (toggles.pivots && analysis.pivots) {
        const p = analysis.pivots;
        for (const v of [p.r3, p.r2, p.r1, p.pivot, p.s1, p.s2, p.s3]) {
          hi = Math.max(hi, clamp(v));
          lo = Math.min(lo, clamp(v));
        }
      }
    }
    const range = hi - lo;
    const yFor = (p: number) => ((hi - p) / range) * plotH;
    const xForIdx = (i: number) => (i - i0 + 0.5) * barW;

    // ── grid + price axis ──
    ctx.font = "10px 'Geist Mono', monospace";
    ctx.textBaseline = "middle";
    const ticks = 6;
    for (let t = 0; t <= ticks; t++) {
      const p = lo + (range * t) / ticks;
      const y = yFor(p);
      ctx.strokeStyle = COL.grid;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, y + 0.5);
      ctx.lineTo(plotW, y + 0.5);
      ctx.stroke();
      ctx.fillStyle = COL.axis;
      ctx.textAlign = "left";
      ctx.fillText(p >= 1000 ? p.toFixed(1) : p.toFixed(2), plotW + 6, y);
    }

    // ── time axis ──
    ctx.textAlign = "center";
    const labelEvery = Math.max(1, Math.round(vis.length / 8));
    for (let i = i0; i < i1; i += labelEvery) {
      const c = candles[i];
      const x = xForIdx(i);
      const d = new Date(c.time * 1000 + 330 * 60000);
      const prev = i > 0 ? new Date(candles[i - 1].time * 1000 + 330 * 60000) : null;
      const isDayBoundary = !prev || prev.getUTCDate() !== d.getUTCDate();
      ctx.strokeStyle = isDayBoundary ? "#1e2b3f" : COL.grid;
      ctx.beginPath();
      ctx.moveTo(x + 0.5, 0);
      ctx.lineTo(x + 0.5, plotH);
      ctx.stroke();
      ctx.fillStyle = isDayBoundary ? COL.text : COL.axis;
      const hh = String(d.getUTCHours()).padStart(2, "0");
      const mm = String(d.getUTCMinutes()).padStart(2, "0");
      const label = isDayBoundary ? `${String(d.getUTCDate()).padStart(2, "0")}/${String(d.getUTCMonth() + 1).padStart(2, "0")}` : `${hh}:${mm}`;
      ctx.fillText(label, x, plotH + AXIS_H / 2);
    }

    // ── volume profile (drawn behind candles) ──
    if (toggles.vp && analysis && analysis.volumeProfile.bins.length > 0) {
      const vp = analysis.volumeProfile;
      const maxVol = Math.max(...vp.bins.map((b) => b.volume), 1);
      const maxW = plotW * 0.18;
      ctx.fillStyle = "#f0b35014";
      for (const b of vp.bins) {
        const yTop = yFor(b.priceHigh);
        const yBot = yFor(b.priceLow);
        const bw = (b.volume / maxVol) * maxW;
        ctx.fillRect(plotW - bw, yTop, bw, Math.max(1, yBot - yTop - 1));
      }
      const yPoc = yFor(vp.poc);
      ctx.strokeStyle = "#f0b35088";
      ctx.setLineDash([2, 3]);
      ctx.beginPath();
      ctx.moveTo(0, yPoc);
      ctx.lineTo(plotW, yPoc);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = "#f0b350";
      ctx.textAlign = "left";
      ctx.fillText("POC", 6, yPoc - 7);
    }

    // ── pivot levels (behind candles) ──
    if (analysis && toggles.pivots && analysis.pivots) {
      const p = analysis.pivots;
      const lines: [number, string, string][] = [
        [p.r3, "R3", "#ff4d5e"],
        [p.r2, "R2", "#ff4d5e"],
        [p.r1, "R1", "#ff4d5e"],
        [p.pivot, "P", COL.gold],
        [p.s1, "S1", "#22e584"],
        [p.s2, "S2", "#22e584"],
        [p.s3, "S3", "#22e584"],
      ];
      ctx.font = "9px 'Geist Mono', monospace";
      for (const [price, label, color] of lines) {
        const y = yFor(price);
        if (y < 4 || y > plotH - 4) continue;
        ctx.strokeStyle = color + "66";
        ctx.setLineDash([8, 5]);
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(0, y + 0.5);
        ctx.lineTo(plotW, y + 0.5);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = color + "cc";
        ctx.textAlign = "right";
        ctx.fillText(label, plotW - 6, y - 6);
      }
    }

    // ── order blocks ──
    if (analysis && toggles.ob) {
      for (const b of analysis.orderBlocks) {
        const tIdx = candles.findIndex((c) => c.time >= b.time);
        if (tIdx < 0 || tIdx > i1) continue;
        const xStart = Math.max(0, xForIdx(tIdx) - barW / 2);
        const xEnd = b.mitigated ? Math.min(plotW, xForIdx(Math.min(i1 - 1, candles.findIndex((c) => c.time >= b.timeEnd)))) : plotW;
        if (xEnd <= 0) continue;
        const yTop = yFor(b.top);
        const yBot = yFor(b.bottom);
        const color = b.kind === "bullish" ? COL.bull : COL.bear;
        ctx.fillStyle = b.kind === "bullish" ? "#22e58414" : "#ff4d5e14";
        ctx.fillRect(xStart, yTop, xEnd - xStart, yBot - yTop);
        ctx.strokeStyle = color + (b.mitigated ? "55" : "aa");
        ctx.setLineDash(b.mitigated ? [3, 3] : []);
        ctx.lineWidth = 1;
        ctx.strokeRect(xStart + 0.5, yTop + 0.5, xEnd - xStart, yBot - yTop);
        ctx.setLineDash([]);
        if (xEnd - xStart > 46 && !b.mitigated) {
          ctx.fillStyle = color;
          ctx.textAlign = "left";
          ctx.fillText(b.kind === "bullish" ? "OB+" : "OB−", xStart + 4, yTop - 7 > 8 ? yTop - 7 : yTop + 10);
        }
      }
    }

    // ── FVGs ──
    if (analysis && toggles.fvg) {
      for (const g of analysis.fvgs) {
        const tIdx = candles.findIndex((c) => c.time >= g.time);
        if (tIdx < 0 || tIdx > i1) continue;
        const xStart = Math.max(0, xForIdx(tIdx) - barW / 2);
        const yTop = yFor(g.top);
        const yBot = yFor(g.bottom);
        const filledBand = yFor(g.bottom + ((g.top - g.bottom) * g.filledPct) / 100);
        const color = g.kind === "bullish" ? COL.bull : COL.bear;
        ctx.fillStyle = g.kind === "bullish" ? "#22e5840c" : "#ff4d5e0c";
        ctx.fillRect(xStart, yTop, plotW - xStart, yBot - yTop);
        ctx.fillStyle = g.kind === "bullish" ? "#22e58420" : "#ff4d5e20";
        ctx.fillRect(xStart, filledBand, plotW - xStart, yBot - filledBand);
        ctx.strokeStyle = color + "44";
        ctx.setLineDash([2, 4]);
        ctx.strokeRect(xStart + 0.5, yTop + 0.5, plotW - xStart, yBot - yTop);
        ctx.setLineDash([]);
      }
    }

    // ── liquidity levels ──
    if (analysis && toggles.liq) {
      ctx.font = "9px 'Geist Mono', monospace";
      const labelYs: number[] = [];
      for (const l of analysis.liquidity) {
        const y = yFor(l.price);
        if (y < 0 || y > plotH) continue;
        const color = l.kind === "bearish" ? COL.bear : COL.bull;
        ctx.strokeStyle = color + (l.swept ? "44" : "99");
        ctx.setLineDash(l.swept ? [2, 5] : [6, 4]);
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(0, y + 0.5);
        ctx.lineTo(plotW, y + 0.5);
        ctx.stroke();
        ctx.setLineDash([]);
        const wantAbove = labelYs.every((ly) => Math.abs(y - 7 - ly) > 10);
        const ly = wantAbove ? (y - 7 > 8 ? y - 7 : y + 9) : y + 11;
        if (labelYs.every((other) => Math.abs(ly - other) > 9)) {
          ctx.fillStyle = color + (l.swept ? "88" : "dd");
          ctx.textAlign = "left";
          ctx.fillText(l.label, 6, ly);
          labelYs.push(ly);
        }
      }
    }

    // ── candles ──
    const bodyW = Math.max(1, Math.min(11, barW * 0.62));
    for (let i = i0; i < i1; i++) {
      const c = candles[i];
      const x = xForIdx(i);
      const up = c.close >= c.open;
      ctx.strokeStyle = up ? COL.up : COL.down;
      ctx.fillStyle = up ? COL.upFill : COL.downFill;
      ctx.lineWidth = Math.max(1, barW * 0.08);
      // wick
      ctx.beginPath();
      ctx.moveTo(Math.round(x) + 0.5, yFor(c.high));
      ctx.lineTo(Math.round(x) + 0.5, yFor(c.low));
      ctx.stroke();
      // body
      const yO = yFor(c.open);
      const yC = yFor(c.close);
      const top = Math.min(yO, yC);
      const hgt = Math.max(1, Math.abs(yC - yO));
      ctx.fillRect(Math.round(x - bodyW / 2), top, bodyW, hgt);
      if (bodyW >= 3) {
        ctx.strokeStyle = up ? "#22e58488" : "#ff4d5e88";
        ctx.strokeRect(Math.round(x - bodyW / 2) + 0.5, top + 0.5, bodyW, hgt);
      }
    }

    // ── EMAs ──
    if (toggles.ema && candles.length > 2) {
      const drawEma = (period: number, color: string) => {
        const series = emaSeries(candles, period);
        ctx.strokeStyle = color;
        ctx.lineWidth = 1.2;
        ctx.globalAlpha = 0.85;
        ctx.beginPath();
        for (let i = i0; i < i1; i++) {
          const x = xForIdx(i);
          const y = yFor(series[i]);
          if (i === i0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
        ctx.globalAlpha = 1;
      };
      drawEma(9, COL.ema9);
      drawEma(21, COL.ema21);
    }

    // ── session-anchored VWAP ──
    if (toggles.vwap && candles.length > 2) {
      const series: number[] = [];
      let pv = 0;
      let vol = 0;
      let curDay = dayKeyOf(candles[0].time);
      for (const c of candles) {
        const k = dayKeyOf(c.time);
        if (k !== curDay) {
          curDay = k;
          pv = 0;
          vol = 0;
        }
        pv += ((c.high + c.low + c.close) / 3) * c.volume;
        vol += c.volume;
        series.push(vol > 0 ? pv / vol : c.close);
      }
      ctx.strokeStyle = COL.vwap;
      ctx.lineWidth = 1.3;
      ctx.globalAlpha = 0.9;
      ctx.beginPath();
      for (let i = i0; i < i1; i++) {
        const x = xForIdx(i);
        const y = yFor(series[i]);
        if (i === i0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.globalAlpha = 1;
      const yV = yFor(series[i1 - 1]);
      if (yV > 8 && yV < plotH - 4) {
        ctx.fillStyle = COL.vwap;
        ctx.textAlign = "left";
        ctx.font = "9px 'Geist Mono', monospace";
        ctx.fillText("VWAP", 6, yV - 6);
      }
    }

    // ── last price line + tag ──
    const lastC = candles[candles.length - 1];
    const yLast = yFor(lastC.close);
    const lastUp = lastC.close >= (analysis ? analysis.ema21 : 0);
    ctx.strokeStyle = (lastUp ? COL.up : COL.down) + "88";
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(0, yLast + 0.5);
    ctx.lineTo(plotW, yLast + 0.5);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = lastUp ? COL.up : COL.down;
    ctx.fillRect(plotW, yLast - 8, AXIS_W, 16);
    ctx.fillStyle = "#0a0e14";
    ctx.textAlign = "left";
    ctx.font = "bold 10px 'Geist Mono', monospace";
    ctx.fillText(lastC.close >= 1000 ? lastC.close.toFixed(1) : lastC.close.toFixed(2), plotW + 5, yLast);

    // ── crosshair ──
    if (cursor && cursor.x < plotW && cursor.y < plotH) {
      ctx.strokeStyle = "#7d8ca066";
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(cursor.x, 0);
      ctx.lineTo(cursor.x, plotH);
      ctx.moveTo(0, cursor.y);
      ctx.lineTo(plotW, cursor.y);
      ctx.stroke();
      ctx.setLineDash([]);
      const p = hi - (cursor.y / plotH) * range;
      ctx.fillStyle = "#1e2b3f";
      ctx.fillRect(plotW, cursor.y - 8, AXIS_W, 16);
      ctx.fillStyle = COL.text;
      ctx.font = "10px 'Geist Mono', monospace";
      ctx.fillText(p >= 1000 ? p.toFixed(1) : p.toFixed(2), plotW + 5, cursor.y);
    }
  }, [candles, analysis, toggles, size, view, cursor]);

  // ─── interactions ───
  const onMouseDown = (e: React.MouseEvent) => {
    if (!view) return;
    dragRef.current = { x: e.clientX, i0: view.i0, i1: view.i1 };
  };
  const onMouseMove = (e: React.MouseEvent) => {
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    setCursor({ x: e.clientX - rect.left, y: e.clientY - rect.top });
    const drag = dragRef.current;
    if (drag && candles.length > 0) {
      const plotW = size.w - AXIS_W;
      const span = drag.i1 - drag.i0;
      const shift = ((e.clientX - drag.x) / plotW) * span;
      let i0 = drag.i0 - shift;
      let i1 = drag.i1 - shift;
      if (i0 < 0) {
        i1 -= i0;
        i0 = 0;
      }
      if (i1 > candles.length) {
        i0 -= i1 - candles.length;
        i1 = candles.length;
      }
      setView({ i0, i1 });
    } else {
      // tooltip candle
      const plotW = size.w - AXIS_W;
      if (!view) return;
      const idx = Math.floor((e.clientX - rect.left) / ((plotW) / (view.i1 - view.i0))) + Math.floor(view.i0);
      setTip(candles[Math.max(0, Math.min(candles.length - 1, idx))] ?? null);
    }
  };
  const onMouseUp = () => {
    dragRef.current = null;
  };
  const onMouseLeave = () => {
    dragRef.current = null;
    setCursor(null);
    setTip(null);
  };
  const onWheel = (e: React.WheelEvent) => {
    if (!view) return;
    e.preventDefault();
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const relX = Math.max(0, Math.min(1, (e.clientX - rect.left) / (size.w - AXIS_W)));
    const span = view.i1 - view.i0;
    const factor = e.deltaY > 0 ? 1.12 : 0.89;
    let newSpan = span * factor;
    const anchor = view.i0 + relX * span;
    let i0 = anchor - relX * newSpan;
    let i1 = i0 + newSpan;
    if (i0 < 0) {
      i0 = 0;
      i1 = newSpan;
    }
    if (i1 > candles.length) {
      i1 = candles.length;
      i0 = Math.max(0, i1 - newSpan);
    }
    setView({ i0, i1 });
  };

  const tipTime = useMemo(() => {
    if (!tip) return "";
    const d = new Date(tip.time * 1000 + 330 * 60000);
    return `${String(d.getUTCDate()).padStart(2, "0")}/${String(d.getUTCMonth() + 1).padStart(2, "0")} ${String(d.getUTCHours()).padStart(2, "0")}:${String(d.getUTCMinutes()).padStart(2, "0")} IST`;
  }, [tip]);

  return (
    <div ref={wrapRef} className="relative select-none" style={{ height }} >
      {candles.length === 0 ? (
        <div className="flex items-center justify-center h-full text-sm text-muted-foreground">No candle data for this symbol yet.</div>
      ) : (
        <>
          <canvas
            ref={canvasRef}
            className="block cursor-crosshair"
            onMouseDown={onMouseDown}
            onMouseMove={onMouseMove}
            onMouseUp={onMouseUp}
            onMouseLeave={onMouseLeave}
            onWheel={onWheel}
          />
          {tip && cursor && cursor.x < size.w - AXIS_W && cursor.y < size.h - AXIS_H && (
            <div
              className="pointer-events-none absolute z-10 rounded-md border border-border bg-[#0d141ff2] px-2.5 py-1.5 text-[10px] num leading-relaxed shadow-xl"
              style={{ left: Math.min(cursor.x + 12, size.w - 170), top: Math.max(4, cursor.y - 60) }}
            >
              <div className="text-muted-foreground">{tipTime}</div>
              <div className="grid grid-cols-2 gap-x-3 mt-0.5">
                <span>O <b className={tip.close >= tip.open ? "text-primary" : "text-destructive"}>{tip.open.toFixed(2)}</b></span>
                <span>H <b className="text-primary">{tip.high.toFixed(2)}</b></span>
                <span>L <b className="text-destructive">{tip.low.toFixed(2)}</b></span>
                <span>C <b className={tip.close >= tip.open ? "text-primary" : "text-destructive"}>{tip.close.toFixed(2)}</b></span>
              </div>
              <div className="text-muted-foreground mt-0.5">vol {tip.volume >= 1000 ? `${(tip.volume / 1000).toFixed(1)}k` : tip.volume}</div>
            </div>
          )}
          <div className="pointer-events-none absolute bottom-7 left-2 text-[9px] text-muted-foreground/50 num">scroll = zoom · drag = pan</div>
        </>
      )}
    </div>
  );
}
