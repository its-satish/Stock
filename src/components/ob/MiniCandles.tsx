"use client";

// Tiny candlestick sparkline used on build-up / flow cards.
// Renders static OHLC bars with bull/bear colours and a faint last-price marker.

import { useEffect, useRef } from "react";

export interface SparkBar {
  o: number;
  h: number;
  l: number;
  c: number;
}

export function MiniCandles({ bars, up, height = 40, className }: { bars: SparkBar[]; up: boolean; height?: number; className?: string }) {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const cv = ref.current;
    if (!cv || bars.length < 2) return;
    const dpr = Math.min(2, typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1);
    const w = cv.clientWidth;
    const h = height;
    cv.width = Math.max(1, Math.round(w * dpr));
    cv.height = Math.max(1, Math.round(h * dpr));
    const ctx = cv.getContext("2d");
    if (!ctx) return;
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, w, h);

    let lo = Infinity;
    let hi = -Infinity;
    for (const b of bars) {
      if (b.l < lo) lo = b.l;
      if (b.h > hi) hi = b.h;
    }
    const span = hi - lo || 1;
    const padY = 3;
    const plotH = h - padY * 2;
    const y = (p: number) => padY + (1 - (p - lo) / span) * plotH;

    const bull = up ? "#22e584" : "#ff4d5e";
    const bear = up ? "#0f8f52" : "#8f2530";
    const n = bars.length;
    const slot = w / n;
    const bw = Math.max(1.5, Math.min(4.5, slot * 0.62));

    for (let i = 0; i < n; i++) {
      const b = bars[i];
      const x = i * slot + slot / 2;
      const rising = b.c >= b.o;
      ctx.strokeStyle = rising ? bull : bear;
      ctx.fillStyle = rising ? bull : bear;
      ctx.lineWidth = 1;
      ctx.globalAlpha = 0.35 + (i / n) * 0.65; // fade older bars
      ctx.beginPath();
      ctx.moveTo(x, y(b.h));
      ctx.lineTo(x, y(b.l));
      ctx.stroke();
      const yo = y(b.o);
      const yc = y(b.c);
      const top = Math.min(yo, yc);
      const bh = Math.max(1, Math.abs(yc - yo));
      ctx.fillRect(x - bw / 2, top, bw, bh);
    }
    ctx.globalAlpha = 1;
  }, [bars, up, height]);

  return <canvas ref={ref} style={{ height }} className={className} aria-hidden />;
}
