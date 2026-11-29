"use client";

import { useEffect, useState } from "react";
import { ZoneBadge } from "@/components/ob/ui";
import type { View } from "@/app/page";
import type { EngineStatus } from "@/lib/market/types";

const LINKS: { key: View; label: string; hash: string }[] = [
  { key: "home", label: "Home", hash: "#/" },
  { key: "dashboard", label: "Dashboard", hash: "#/dashboard" },
  { key: "pricing", label: "Pricing", hash: "#/pricing" },
  { key: "learn", label: "Learn", hash: "#/learn" },
];

export function Navbar({ view, navigate }: { view: View; navigate: (v: View, p?: Record<string, string>) => void }) {
  const [status, setStatus] = useState<EngineStatus | null>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    let alive = true;
    const tick = async () => {
      try {
        const r = await fetch("/api/market/status", { cache: "no-store" });
        const s = (await r.json()) as EngineStatus;
        if (alive) setStatus(s);
      } catch {
        /* ignore */
      }
    };
    void tick();
    const t = setInterval(tick, 15000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, []);

  const go = (l: (typeof LINKS)[number]) => {
    setOpen(false);
    navigate(l.key);
  };

  return (
    <header className="sticky top-0 z-50 border-b border-border bg-[#0a0e14f2] backdrop-blur supports-[backdrop-filter]:bg-[#0a0e14cc]">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="flex h-14 items-center justify-between gap-4">
          <button onClick={() => go(LINKS[0])} className="flex items-center gap-2.5 shrink-0" aria-label="OrderBlock home">
            <svg width="26" height="26" viewBox="0 0 32 32" aria-hidden="true">
              <rect width="32" height="32" rx="7" fill="#101a29" />
              <rect x="6" y="14" width="20" height="12" rx="2" fill="#22e584" />
              <rect x="9" y="6" width="14" height="6" rx="2" fill="#ff4d5e" />
            </svg>
            <span className="text-[15px] font-semibold tracking-tight">
              Order<span className="text-primary">Block</span>
            </span>
          </button>

          <nav className="hidden md:flex items-center gap-1" aria-label="Primary">
            {LINKS.map((l) => (
              <button
                key={l.key}
                onClick={() => go(l)}
                className={`px-3 py-1.5 rounded-md text-[13px] transition-colors ${
                  view === l.key ? "bg-secondary text-foreground" : "text-muted-foreground hover:text-foreground hover:bg-secondary/60"
                }`}
              >
                {l.label}
              </button>
            ))}
          </nav>

          <div className="flex items-center gap-3">
            <MarketPill status={status} />
            <button
              onClick={() => go({ key: "dashboard", label: "", hash: "" })}
              className="hidden sm:inline-flex h-8 items-center rounded-md bg-primary px-3.5 text-[13px] font-semibold text-primary-foreground hover:bg-[#1fd077] transition-colors"
            >
              Launch App
            </button>
            <button className="md:hidden p-2 text-muted-foreground" onClick={() => setOpen(!open)} aria-label="Toggle menu">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                {open ? <path d="M6 6l12 12M6 18L18 6" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
              </svg>
            </button>
          </div>
        </div>
        {open && (
          <nav className="md:hidden pb-3 flex flex-col gap-1" aria-label="Mobile">
            {LINKS.map((l) => (
              <button
                key={l.key}
                onClick={() => go(l)}
                className={`px-3 py-2 rounded-md text-sm text-left ${view === l.key ? "bg-secondary text-foreground" : "text-muted-foreground"}`}
              >
                {l.label}
              </button>
            ))}
          </nav>
        )}
      </div>
    </header>
  );
}

function MarketPill({ status }: { status: EngineStatus | null }) {
  if (!status) {
    return <div className="h-6 w-28 rounded-full bg-secondary animate-pulse" />;
  }
  const label = status.marketOpen ? "MARKET OPEN" : "MARKET CLOSED";
  const mode = status.mode === "live" ? "LIVE" : status.mode === "warming" ? "SYNCING" : status.mode === "degraded" ? "MIXED" : "SIM";
  return (
    <div className="hidden lg:flex items-center gap-2">
      <ZoneBadge kind={status.marketOpen ? "bullish" : "bearish"} className="pulse-dot">
        {label}
      </ZoneBadge>
      <span className="num text-[11px] text-muted-foreground">{status.istTime}</span>
      <span
        className={`num text-[10px] px-1.5 py-0.5 rounded border ${
          mode === "LIVE"
            ? "text-primary border-primary/30 bg-primary/5"
            : mode === "SIM"
              ? "text-gold border-gold/30 bg-gold/5"
              : "text-muted-foreground border-border"
        }`}
        title={`${Math.round(status.liveRatio * 100)}% of ${status.universeSize} symbols on live data`}
      >
        {mode}
      </span>
    </div>
  );
}
