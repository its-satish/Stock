"use client";

import { useMemo, useState } from "react";
import { PctText, fmtPrice, Spinner, SimTag } from "@/components/ob/ui";
import type { SymbolRow } from "@/lib/market/types";
import { cn } from "@/lib/utils";

type Lens = "bias" | "change";

function colorFor(score: number): string {
  // -100 .. 100 → red .. amber .. green, terminal palette
  const t = Math.max(-100, Math.min(100, score)) / 100;
  if (t > 0) {
    const a = t; // 0..1
    return `rgba(34, 229, 132, ${0.08 + a * 0.55})`;
  }
  const a = -t;
  return `rgba(255, 77, 94, ${0.08 + a * 0.55})`;
}

export function XRay({ rows, onOpen }: { rows: SymbolRow[]; onOpen: (s: string) => void }) {
  const [lens, setLens] = useState<Lens>("bias");
  const [q, setQ] = useState("");

  const shown = useMemo(() => {
    const query = q.trim().toUpperCase();
    const list = query ? rows.filter((r) => r.symbol.includes(query) || r.name.toUpperCase().includes(query)) : rows;
    return [...list].sort((a, b) => (lens === "bias" ? b.score - a.score : Math.abs(b.changePct) - Math.abs(a.changePct)));
  }, [rows, lens, q]);

  return (
    <div className="rounded-lg border border-border bg-card overflow-hidden">
      <div className="flex flex-wrap items-center gap-2 p-3 border-b border-border">
        <span className="text-xs font-semibold tracking-widest text-muted-foreground mr-2">MARKET X-RAY</span>
        <div className="flex rounded-md border border-border overflow-hidden">
          {(["bias", "change"] as Lens[]).map((l) => (
            <button
              key={l}
              onClick={() => setLens(l)}
              className={cn("px-3 py-1.5 text-xs font-semibold transition-colors", lens === l ? "bg-secondary text-foreground" : "text-muted-foreground hover:text-foreground")}
            >
              {l === "bias" ? "bias score" : "|change %|"}
            </button>
          ))}
        </div>
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search…"
          className="num ml-auto h-8 w-44 rounded-md border border-border bg-background px-3 text-xs outline-none focus:border-primary/50"
          aria-label="Search X-Ray"
        />
      </div>

      {rows.length === 0 ? (
        <div className="flex items-center justify-center gap-2 py-20 text-muted-foreground">
          <Spinner /> <span className="text-sm">Building the heatmap…</span>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-1.5 p-3">
          {shown.map((r) => (
            <button
              key={r.symbol}
              onClick={() => onOpen(r.symbol)}
              className="rounded-md border border-border/60 p-2.5 text-left hover:border-[#3a4d6e] transition-colors relative overflow-hidden group"
              style={{ backgroundColor: colorFor(lens === "bias" ? r.score : Math.max(-100, Math.min(100, r.changePct * 12))) }}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="num text-xs font-bold truncate">{r.symbol}</span>
                <SimTag mode={r.dataMode} />
              </div>
              <div className="num text-[13px] font-semibold mt-1">{fmtPrice(r.price)}</div>
              <div className="flex items-center justify-between mt-0.5">
                <PctText v={r.changePct} className="text-[10px]" />
                <span className="num text-[10px] text-foreground/70">{lens === "bias" ? `${r.score > 0 ? "+" : ""}${r.score}` : r.label.replace("STRONG ", "S.").toLowerCase()}</span>
              </div>
              <span className="absolute inset-x-0 bottom-0 h-0.5 opacity-70" style={{ backgroundColor: r.score >= 0 ? "#22e584" : "#ff4d5e" }} />
            </button>
          ))}
          {shown.length === 0 && <div className="col-span-full py-10 text-center text-sm text-muted-foreground">No matches.</div>}
        </div>
      )}
    </div>
  );
}
