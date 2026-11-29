"use client";

import type { BiasVerdict, BuildUp, ZoneKind } from "@/lib/market/types";
import { cn } from "@/lib/utils";

export function ZoneBadge({ kind, children, className }: { kind: ZoneKind; children: React.ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[10px] font-semibold tracking-wide",
        kind === "bullish" ? "border-primary/30 bg-primary/10 text-primary" : "border-destructive/30 bg-destructive/10 text-destructive",
        className,
      )}
    >
      <span className={cn("h-1.5 w-1.5 rounded-full", kind === "bullish" ? "bg-primary" : "bg-destructive")} />
      {children}
    </span>
  );
}

export function ScoreChip({ score, label, compact }: { score: number; label?: BiasVerdict["label"]; compact?: boolean }) {
  const pct = Math.min(100, Math.abs(score));
  const bull = score > 0;
  return (
    <div className="flex items-center gap-2 min-w-0">
      <div className="relative h-1.5 w-14 shrink-0 rounded-full bg-secondary overflow-hidden" aria-hidden>
        <div className="absolute inset-y-0 left-1/2 w-px bg-border" />
        <div
          className={cn("absolute inset-y-0 rounded-full", bull ? "bg-primary" : "bg-destructive")}
          style={bull ? { left: "50%", width: `${pct / 2}%` } : { right: "50%", width: `${pct / 2}%` }}
        />
      </div>
      <span className={cn("num text-xs font-semibold", bull ? "text-primary" : "text-destructive")}>
        {score > 0 ? "+" : ""}
        {score}
      </span>
      {!compact && label && (
        <span className={cn("text-[10px] font-semibold tracking-wide truncate", bull ? "text-primary/80" : "text-destructive/80")}>{label}</span>
      )}
    </div>
  );
}

export function fmtPrice(v: number | null | undefined): string {
  if (v == null || Number.isNaN(v)) return "—";
  return v.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function fmtPct(v: number | null | undefined): string {
  if (v == null || Number.isNaN(v)) return "—";
  return `${v > 0 ? "+" : ""}${v.toFixed(2)}%`;
}

export function PctText({ v, className }: { v: number; className?: string }) {
  return <span className={cn("num text-xs font-semibold", v > 0 ? "text-primary" : v < 0 ? "text-destructive" : "text-muted-foreground", className)}>{fmtPct(v)}</span>;
}

export function Spinner({ className }: { className?: string }) {
  return (
    <svg className={cn("animate-spin", className)} width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden>
      <circle cx="12" cy="12" r="10" stroke="currentColor" strokeOpacity="0.2" strokeWidth="3" />
      <path d="M22 12a10 10 0 0 0-10-10" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

export function SimTag({ mode }: { mode: "live" | "sim" }) {
  if (mode === "live") return null;
  return (
    <span className="num text-[9px] px-1 py-px rounded border border-gold/40 text-gold/90" title="Simulated data — live feed unavailable for this symbol">
      SIM
    </span>
  );
}

const BU_STYLE: Record<BuildUp["state"], string> = {
  LONG_BUILDUP: "border-primary/40 bg-primary/10 text-primary",
  SHORT_BUILDUP: "border-destructive/40 bg-destructive/10 text-destructive",
  LONG_UNWINDING: "border-gold/40 bg-gold/10 text-gold",
  SHORT_COVERING: "border-[#58c4dd]/40 bg-[#58c4dd]/10 text-[#58c4dd]",
  NEUTRAL: "border-border bg-secondary/60 text-muted-foreground",
};

export function BuildUpChip({ bu, className }: { bu: BuildUp | null | undefined; className?: string }) {
  if (!bu) return <span className="text-xs text-muted-foreground/50">—</span>;
  return (
    <span className={cn("inline-flex items-center rounded border px-1.5 py-px text-[9px] font-bold tracking-wider whitespace-nowrap", BU_STYLE[bu.state], className)}>
      {bu.label}
    </span>
  );
}
