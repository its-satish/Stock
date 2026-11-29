"use client";

import { useEffect, useMemo, useState } from "react";
import { fetchOverview, usePoll, type OverviewPayload } from "@/components/ob/api";
import { ScoreChip, ZoneBadge, PctText, fmtPrice, fmtPct, Spinner, SimTag, BuildUpChip } from "@/components/ob/ui";
import { ChartPanel } from "@/components/ob/ChartPanel";
import { XRay } from "@/components/ob/XRay";
import { FlowMap } from "@/components/ob/FlowMap";
import { SymbolModal } from "@/components/ob/SymbolModal";
import type { SymbolRow } from "@/lib/market/types";
import { cn } from "@/lib/utils";

type Tab = "flow" | "board" | "buildup" | "charts" | "xray";
type BiasFilter = "all" | "bullish" | "bearish";

const PAGE_SIZE = 20;

export function Dashboard({ initialSymbol }: { initialSymbol: string | null }) {
  const [tab, setTab] = useState<Tab>(initialSymbol ? "charts" : "flow");
  const [activeSymbol, setActiveSymbol] = useState<string>(initialSymbol ?? "RELIANCE");
  const [modalSymbol, setModalSymbol] = useState<string | null>(null);
  const { data, error, loading } = usePoll<OverviewPayload>(fetchOverview, 30_000);

  // react to hash-driven symbol changes while already mounted
  const [lastPropSymbol, setLastPropSymbol] = useState<string | null>(initialSymbol);
  if (lastPropSymbol !== initialSymbol) {
    setLastPropSymbol(initialSymbol);
    if (initialSymbol) {
      setActiveSymbol(initialSymbol);
      setTab("charts");
    }
  }

  const [bias, setBias] = useState<BiasFilter>("all");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(0);
  const [sortKey, setSortKey] = useState<"score" | "changePct" | "symbol">("score");

  const rows = data?.rows ?? [];

  const filtered = useMemo(() => {
    const q = query.trim().toUpperCase();
    let out = rows;
    if (bias === "bullish") out = out.filter((r) => r.score > 15);
    if (bias === "bearish") out = out.filter((r) => r.score < -15);
    if (q) out = out.filter((r) => r.symbol.includes(q) || r.name.toUpperCase().includes(q));
    return [...out].sort((a, b) => {
      if (sortKey === "symbol") return a.symbol.localeCompare(b.symbol);
      if (sortKey === "changePct") return Math.abs(b.changePct) - Math.abs(a.changePct);
      return b.score - a.score;
    });
  }, [rows, bias, query, sortKey]);

  useEffect(() => setPage(0), [bias, query, sortKey]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const pageRows = filtered.slice(page * PAGE_SIZE, page * PAGE_SIZE + PAGE_SIZE);

  const openChart = (symbol: string) => {
    setActiveSymbol(symbol);
    setTab("charts");
    window.location.hash = `/dashboard?symbol=${symbol}`;
  };

  const openModal = (symbol: string) => setModalSymbol(symbol);
  const openChartFromModal = (symbol: string) => {
    setModalSymbol(null);
    openChart(symbol);
  };

  const nextIn = data?.status.nextRefreshAt ? Math.max(0, Math.round((data.status.nextRefreshAt - Date.now()) / 1000)) : null;
  const counts = useMemo(
    () => ({
      bull: rows.filter((r) => r.score > 15).length,
      bear: rows.filter((r) => r.score < -15).length,
      neutral: rows.filter((r) => r.score >= -15 && r.score <= 15).length,
    }),
    [rows],
  );

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 py-6">
      {/* status strip */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 mb-5">
        <h1 className="text-lg font-semibold tracking-tight mr-auto">
          Trading Terminal
          <span className="ml-3 text-xs font-normal text-muted-foreground">{rows.length}/220 symbols</span>
        </h1>
        <StatChip label="BULLISH" value={counts.bull} className="text-primary" />
        <StatChip label="BEARISH" value={counts.bear} className="text-destructive" />
        <StatChip label="NEUTRAL" value={counts.neutral} className="text-muted-foreground" />
        <div className="flex items-center gap-2 rounded-md border border-border bg-card px-3 py-1.5">
          <span className="num text-xs text-muted-foreground">next refresh</span>
          <span className="num text-xs font-bold text-gold">
            {nextIn != null ? `${String(Math.floor(nextIn / 60)).padStart(2, "0")}:${String(nextIn % 60).padStart(2, "0")}` : "—"}
          </span>
        </div>
      </div>

      {/* tabs */}
      <div className="flex gap-1 mb-4 rounded-lg border border-border bg-card p-1 w-fit">
        {(
          [
            ["flow", "Flow Map"],
            ["board", "Liquidity Board"],
            ["buildup", "OI Build-Up"],
            ["charts", "Order Block Charts"],
            ["xray", "Market X-Ray"],
          ] as [Tab, string][]
        ).map(([key, label]) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            className={cn(
              "px-4 py-1.5 rounded-md text-[13px] font-medium transition-colors",
              tab === key ? "bg-primary text-primary-foreground font-semibold" : "text-muted-foreground hover:text-foreground",
            )}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === "flow" && <FlowMap rows={rows} status={data?.status ?? null} onOpen={openModal} />}

      {tab === "board" && (
        <div className="rounded-lg border border-border bg-card overflow-hidden">
          {/* filters */}
          <div className="flex flex-wrap items-center gap-2 p-3 border-b border-border">
            <div className="flex rounded-md border border-border overflow-hidden">
              {(["all", "bullish", "bearish"] as BiasFilter[]).map((b) => (
                <button
                  key={b}
                  onClick={() => setBias(b)}
                  className={cn(
                    "px-3 py-1.5 text-xs font-semibold capitalize transition-colors",
                    bias === b
                      ? b === "bullish"
                        ? "bg-primary/15 text-primary"
                        : b === "bearish"
                          ? "bg-destructive/15 text-destructive"
                          : "bg-secondary text-foreground"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {b}
                </button>
              ))}
            </div>
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search 220+ symbols…"
              className="num h-8 w-56 rounded-md border border-border bg-background px-3 text-xs outline-none focus:border-primary/50 placeholder:text-muted-foreground/60"
              aria-label="Search symbols"
            />
            <div className="ml-auto flex items-center gap-2 text-xs text-muted-foreground">
              sort
              <select
                value={sortKey}
                onChange={(e) => setSortKey(e.target.value as typeof sortKey)}
                className="h-8 rounded-md border border-border bg-background px-2 text-xs outline-none focus:border-primary/50"
                aria-label="Sort by"
              >
                <option value="score">bias score</option>
                <option value="changePct">|change %|</option>
                <option value="symbol">symbol A-Z</option>
              </select>
            </div>
          </div>

          {/* table */}
          {error && !data && <ErrorState msg={error} />}
          {loading && !data ? (
            <div className="flex items-center justify-center gap-2 py-20 text-muted-foreground">
              <Spinner /> <span className="text-sm">Sweeping the F&O universe…</span>
            </div>
          ) : (
            <>
              <div className="overflow-x-auto thin-scroll">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border text-left text-[10px] tracking-widest text-muted-foreground">
                      <th className="px-3 py-2 font-semibold">#</th>
                      <th className="px-3 py-2 font-semibold">SYMBOL</th>
                      <th className="px-3 py-2 font-semibold text-right">LTP</th>
                      <th className="px-3 py-2 font-semibold text-right">CHG%</th>
                      <th className="px-3 py-2 font-semibold">BIAS SCORE</th>
                      <th className="px-3 py-2 font-semibold hidden lg:table-cell">BUILD-UP</th>
                      <th className="px-3 py-2 font-semibold hidden md:table-cell">ACTIVE ZONE</th>
                      <th className="px-3 py-2 font-semibold text-right">UPDATED</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pageRows.map((r, i) => (
                      <Row key={r.symbol} r={r} idx={page * PAGE_SIZE + i + 1} onOpen={openModal} />
                    ))}
                    {pageRows.length === 0 && (
                      <tr>
                        <td colSpan={8} className="px-3 py-10 text-center text-muted-foreground text-sm">
                          No symbols match this filter.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
              {/* pagination */}
              <div className="flex items-center justify-between px-3 py-2.5 border-t border-border text-xs text-muted-foreground">
                <span className="num">
                  {filtered.length === 0 ? 0 : page * PAGE_SIZE + 1}–{Math.min(filtered.length, (page + 1) * PAGE_SIZE)} of {filtered.length}
                </span>
                <div className="flex items-center gap-1">
                  <button onClick={() => setPage((p) => Math.max(0, p - 1))} disabled={page === 0} className="px-2.5 py-1 rounded border border-border hover:bg-secondary disabled:opacity-30">
                    ←
                  </button>
                  <span className="num px-2">
                    {page + 1} / {pageCount}
                  </span>
                  <button onClick={() => setPage((p) => Math.min(pageCount - 1, p + 1))} disabled={page >= pageCount - 1} className="px-2.5 py-1 rounded border border-border hover:bg-secondary disabled:opacity-30">
                    →
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {tab === "buildup" && <BuildUpBoard rows={rows} onOpen={openModal} />}
      {tab === "charts" && <ChartPanel symbol={activeSymbol} onPick={openChart} allSymbols={rows} status={data?.status ?? null} />}
      {tab === "xray" && <XRay rows={rows} onOpen={openModal} />}

      {modalSymbol && (
        <SymbolModal symbol={modalSymbol} rows={rows} onClose={() => setModalSymbol(null)} onOpenChart={openChartFromModal} />
      )}
    </div>
  );
}

function StatChip({ label, value, className }: { label: string; value: number; className?: string }) {
  return (
    <div className="flex items-center gap-1.5 rounded-md border border-border bg-card px-2.5 py-1.5">
      <span className="text-[10px] tracking-wider text-muted-foreground">{label}</span>
      <span className={cn("num text-sm font-bold", className)}>{value}</span>
    </div>
  );
}

function Row({ r, idx, onOpen }: { r: SymbolRow; idx: number; onOpen: (s: string) => void }) {
  const stale = Date.now() - r.candlesUpdatedAt > 10 * 60_000;
  return (
    <tr onClick={() => onOpen(r.symbol)} className="border-b border-border/50 hover:bg-secondary/40 cursor-pointer transition-colors">
      <td className="num px-3 py-2 text-muted-foreground/60 text-xs">{idx}</td>
      <td className="px-3 py-2">
        <div className="flex items-center gap-1.5">
          <span className="num font-semibold">{r.symbol}</span>
          <SimTag mode={r.dataMode} />
        </div>
        <span className="text-[10px] text-muted-foreground block truncate max-w-40">{r.name}</span>
      </td>
      <td className="num px-3 py-2 text-right">{fmtPrice(r.price)}</td>
      <td className="px-3 py-2 text-right">
        <PctText v={r.changePct} />
      </td>
      <td className="px-3 py-2">
        <ScoreChip score={r.score} label={r.label} />
      </td>
      <td className="px-3 py-2 hidden lg:table-cell">
        <BuildUpChip bu={r.buildUp} />
      </td>
      <td className="px-3 py-2 hidden md:table-cell">
        {r.zone ? (
          <span className={cn("num text-xs", r.zone.kind === "bullish" ? "text-primary" : "text-destructive")}>
            {r.zone.kind === "bullish" ? "▲" : "▼"} {fmtPrice(r.zone.bottom)} – {fmtPrice(r.zone.top)}
          </span>
        ) : (
          <span className="text-xs text-muted-foreground/50">—</span>
        )}
      </td>
      <td className="px-3 py-2 text-right">
        <span className={cn("num text-[10px]", stale ? "text-gold/80" : "text-muted-foreground/60")}>
          {r.candlesUpdatedAt ? new Date(r.candlesUpdatedAt).toLocaleTimeString("en-IN", { hour12: false, timeZone: "Asia/Kolkata" }) : "—"}
        </span>
      </td>
    </tr>
  );
}

function ErrorState({ msg }: { msg: string }) {
  return (
    <div className="px-4 py-16 text-center">
      <p className="text-sm text-destructive font-semibold">Couldn&apos;t load the board</p>
      <p className="mt-1 text-xs text-muted-foreground">{msg} — retrying automatically…</p>
    </div>
  );
}

// ─── OI Build-Up board (LONG/SHORT BUILD-UP cards) ────────────────────────────

type BuFilter = "all" | "long" | "short" | "unwind" | "cover";

function BuildUpBoard({ rows, onOpen }: { rows: SymbolRow[]; onOpen: (s: string) => void }) {
  const [filter, setFilter] = useState<BuFilter>("all");

  const counts = useMemo(
    () => ({
      long: rows.filter((r) => r.buildUp?.state === "LONG_BUILDUP").length,
      short: rows.filter((r) => r.buildUp?.state === "SHORT_BUILDUP").length,
      unwind: rows.filter((r) => r.buildUp?.state === "LONG_UNWINDING").length,
      cover: rows.filter((r) => r.buildUp?.state === "SHORT_COVERING").length,
    }),
    [rows],
  );

  const cards = useMemo(() => {
    let out = rows.filter((r) => r.buildUp && r.buildUp.state !== "NEUTRAL");
    if (filter === "long") out = out.filter((r) => r.buildUp?.state === "LONG_BUILDUP");
    if (filter === "short") out = out.filter((r) => r.buildUp?.state === "SHORT_BUILDUP");
    if (filter === "unwind") out = out.filter((r) => r.buildUp?.state === "LONG_UNWINDING");
    if (filter === "cover") out = out.filter((r) => r.buildUp?.state === "SHORT_COVERING");
    return out.sort((a, b) => (b.buildUp?.intensity ?? 0) - (a.buildUp?.intensity ?? 0)).slice(0, 36);
  }, [rows, filter]);

  return (
    <div>
      {/* summary + filters */}
      <div className="flex flex-wrap items-center gap-2 mb-4">
        <div className="flex flex-wrap gap-2 mr-auto">
          <BuCount label="LONG BUILD-UP" value={counts.long} tone="text-primary" />
          <BuCount label="SHORT BUILD-UP" value={counts.short} tone="text-destructive" />
          <BuCount label="LONG UNWINDING" value={counts.unwind} tone="text-gold" />
          <BuCount label="SHORT COVERING" value={counts.cover} tone="text-[#58c4dd]" />
        </div>
        <div className="flex rounded-md border border-border overflow-hidden">
          {(
            [
              ["all", "all"],
              ["long", "long side"],
              ["short", "short side"],
              ["unwind", "unwinding"],
              ["cover", "covering"],
            ] as [BuFilter, string][]
          ).map(([k, label]) => (
            <button
              key={k}
              onClick={() => setFilter(k)}
              className={cn(
                "px-2.5 py-1.5 text-xs font-semibold transition-colors capitalize",
                filter === k ? "bg-secondary text-foreground" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {rows.length === 0 ? (
        <div className="flex items-center justify-center gap-2 py-20 text-muted-foreground rounded-lg border border-border bg-card">
          <Spinner /> <span className="text-sm">Scanning position build-up…</span>
        </div>
      ) : cards.length === 0 ? (
        <div className="py-16 text-center text-sm text-muted-foreground rounded-lg border border-border bg-card">
          No symbols in this build-up state right now.
        </div>
      ) : (
        <div className="grid gap-3 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {cards.map((r) => (
            <BuildUpCard key={r.symbol} r={r} onOpen={onOpen} />
          ))}
        </div>
      )}

      <p className="mt-4 text-[10px] text-muted-foreground/70 leading-relaxed">
        Build-up states classify price direction against participation: price ↑ + participation ↑ = LONG BUILD-UP · price ↓ + participation ↑ = SHORT BUILD-UP ·
        price ↓ + participation ↓ = LONG UNWINDING · price ↑ + participation ↓ = SHORT COVERING. Open Interest change is estimated from session-volume dynamics
        vs prior sessions (marked EST) — verify against exchange OI data before trading.
      </p>
    </div>
  );
}

function BuCount({ label, value, tone }: { label: string; value: number; tone: string }) {
  return (
    <div className="flex items-center gap-2 rounded-md border border-border bg-card px-3 py-1.5">
      <span className="text-[10px] tracking-wider text-muted-foreground">{label}</span>
      <span className={cn("num text-sm font-bold", tone)}>{value}</span>
    </div>
  );
}

function BuildUpCard({ r, onOpen }: { r: SymbolRow; onOpen: (s: string) => void }) {
  const bu = r.buildUp!;
  const bull = bu.state === "LONG_BUILDUP";
  const bear = bu.state === "SHORT_BUILDUP";
  const accent = bull ? "border-l-primary" : bear ? "border-l-destructive" : bu.state === "LONG_UNWINDING" ? "border-l-gold" : "border-l-[#58c4dd]";
  return (
    <button
      onClick={() => onOpen(r.symbol)}
      className={cn(
        "text-left rounded-lg border border-border border-l-4 bg-card p-3.5 hover:bg-secondary/40 transition-colors group",
        accent,
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <BuildUpChip bu={bu} />
        <SimTag mode={r.dataMode} />
      </div>
      <div className="mt-2 flex items-baseline gap-2">
        <span className="num text-base font-bold tracking-tight group-hover:text-primary transition-colors">{r.symbol}</span>
        <PctText v={r.changePct} />
      </div>
      <span className="text-[10px] text-muted-foreground block truncate">{r.name}</span>
      <div className="mt-2 flex items-center justify-between text-xs">
        <span className="num font-semibold">₹{fmtPrice(r.price)}</span>
        <span className="num text-muted-foreground">
          OI <span className={cn("font-semibold", bu.oiChgPct > 4 ? "text-primary" : bu.oiChgPct < -4 ? "text-destructive" : "text-muted-foreground")}>{fmtPct(bu.oiChgPct)}</span>
        </span>
      </div>
      <div className="mt-2">
        <div className="flex items-center justify-between text-[9px] text-muted-foreground mb-1">
          <span>intensity</span>
          <span className="num">{bu.intensity}/100</span>
        </div>
        <div className="h-1 rounded-full bg-secondary overflow-hidden">
          <div className={cn("h-full rounded-full", bull ? "bg-primary" : bear ? "bg-destructive" : bu.state === "LONG_UNWINDING" ? "bg-gold" : "bg-[#58c4dd]")} style={{ width: `${bu.intensity}%` }} />
        </div>
      </div>
    </button>
  );
}

export function SymbolSearch({ allSymbols, onPick, className }: { allSymbols: SymbolRow[]; onPick: (s: string) => void; className?: string }) {
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const toggle = () => {
    setOpen(!open);
    setQ("");
  };
  const matches = useMemo(() => {
    const query = q.trim().toUpperCase();
    const list = query ? allSymbols.filter((r) => r.symbol.includes(query) || r.name.toUpperCase().includes(query)) : allSymbols;
    return list.slice(0, 8);
  }, [allSymbols, q]);

  return (
    <div className={cn("relative", className)}>
      <button
        onClick={toggle}
        className="h-8 rounded-md border border-border bg-background px-3 text-xs num font-semibold hover:border-primary/50 transition-colors"
      >
        change symbol ▾
      </button>
      {open && (
        <div className="absolute z-30 mt-1 w-72 rounded-lg border border-border bg-popover shadow-xl overflow-hidden">
          <input
            autoFocus
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search symbol…"
            className="num w-full border-b border-border bg-background px-3 py-2 text-xs outline-none"
          />
          <div className="max-h-72 overflow-y-auto thin-scroll">
            {matches.map((m) => (
              <button
                key={m.symbol}
                onClick={() => {
                  onPick(m.symbol);
                  setOpen(false);
                }}
                className="w-full flex items-center justify-between px-3 py-2 hover:bg-secondary/50 text-left"
              >
                <span className="num text-xs font-semibold">{m.symbol}</span>
                <span className="text-[10px] text-muted-foreground truncate ml-3">{m.name}</span>
                <span className={cn("h-1.5 w-1.5 rounded-full shrink-0", m.score > 15 ? "bg-primary" : m.score < -15 ? "bg-destructive" : "bg-muted-foreground")} />
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
