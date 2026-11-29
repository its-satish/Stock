"use client";

import { ZoneBadge, ScoreChip, fmtPrice, PctText, Spinner, SimTag } from "@/components/ob/ui";
import { fetchMovers, usePoll } from "@/components/ob/api";
import type { SymbolRow } from "@/lib/market/types";
import type { View } from "@/app/page";

const FEATURES = [
  {
    title: "Order Block Charts",
    desc: "Institutional footprints drawn as zones on every chart — the last opposing candle before an impulsive move, filtered by volume and displacement, tracked until mitigated.",
    tag: "CHARTS",
    color: "bull" as const,
  },
  {
    title: "Liquidity Board",
    desc: "Equal highs, equal lows and prior-day levels across the whole board. See exactly where resting orders cluster — and which pools just got swept.",
    tag: "LIQUIDITY",
    color: "gold" as const,
  },
  {
    title: "Market X-Ray",
    desc: "A heatmap of 200+ F&O names scored on structure, momentum, volume pressure and zone context. The strongest bullish and bearish setups float to the top, refreshed every minute.",
    tag: "SCANNER",
    color: "bull" as const,
  },
  {
    title: "Full SMC Kit",
    desc: "Fair value gaps with live fill tracking, volume profile with POC / value area, EMA structure and liquidity sweeps — layered on one clean canvas chart.",
    tag: "SMC",
    color: "bear" as const,
  },
];

const STEPS = [
  { n: "01", title: "Pick a side", desc: "The board ranks every F&O stock from strong bearish to strong bullish. Filter by bias, sort by conviction." },
  { n: "02", title: "Open the chart", desc: "One click loads 5-day intraday candles with order blocks, FVGs, liquidity pools and volume profile pre-drawn." },
  { n: "03", title: "Plan the trade", desc: "Zones show where institutions left orders. Wait for price to reach them — then let the reaction confirm." },
];

export function Landing({ navigate }: { navigate: (v: View, p?: Record<string, string>) => void }) {
  const { data: movers } = usePoll(fetchMovers, 30_000);
  const bullish = movers?.bullish ?? [];
  const bearish = movers?.bearish ?? [];

  return (
    <div>
      {/* ─── hero ─── */}
      <section className="relative overflow-hidden border-b border-border">
        <div className="grid-bg absolute inset-0" aria-hidden />
        <div className="relative mx-auto max-w-7xl px-4 sm:px-6 pt-16 pb-14 sm:pt-24 sm:pb-20">
          <div className="max-w-3xl">
            <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-primary/25 bg-primary/5 px-3 py-1 text-[11px] font-semibold tracking-wider text-primary">
              <span className="h-1.5 w-1.5 rounded-full bg-primary pulse-dot" />
              220+ F&O SYMBOLS · RANKED EVERY MINUTE
            </div>
            <h1 className="text-4xl sm:text-6xl font-semibold tracking-tight leading-[1.05]">
              See where the <span className="text-primary">institutions</span> left their orders.
            </h1>
            <p className="mt-5 text-base sm:text-lg text-muted-foreground leading-relaxed max-w-2xl">
              OrderBlock scans every NSE F&amp;O stock in real time and draws the zones that matter — order blocks,
              fair value gaps and liquidity pools — so you stop guessing where price reacts and start reading the
              tape like smart money.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <button
                onClick={() => navigate("dashboard")}
                className="h-11 rounded-md bg-primary px-6 text-sm font-semibold text-primary-foreground hover:bg-[#1fd077] transition-colors glow-bull"
              >
                Open Live Dashboard →
              </button>
              <button
                onClick={() => navigate("pricing")}
                className="h-11 rounded-md border border-border bg-secondary px-6 text-sm font-semibold hover:bg-accent transition-colors"
              >
                See pricing — ₹22/day
              </button>
            </div>
            <p className="mt-4 text-xs text-muted-foreground/70">
              Works on any phone or desktop · 9:15–15:30 IST · Live NSE data with graceful fallback
            </p>
          </div>

          {/* movers preview */}
          <div className="mt-12 grid gap-4 lg:grid-cols-2">
            <MoverCard title="Top Bullish Setups" kind="bullish" rows={bullish} onOpen={(s) => navigate("dashboard", { symbol: s })} loading={!movers} />
            <MoverCard title="Top Bearish Setups" kind="bearish" rows={bearish} onOpen={(s) => navigate("dashboard", { symbol: s })} loading={!movers} />
          </div>
        </div>
      </section>

      {/* ─── features ─── */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 py-16 sm:py-20">
        <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight">Everything the board hides, made visible.</h2>
        <p className="mt-2 text-muted-foreground max-w-2xl">
          Four tools, one screen. Built for traders who think in zones and liquidity — not in indicators.
        </p>
        <div className="mt-10 grid gap-4 sm:grid-cols-2">
          {FEATURES.map((f) => (
            <div key={f.title} className="rounded-lg border border-border bg-card p-6 hover:border-[#2a3a55] transition-colors">
              <span
                className={`num text-[10px] font-bold tracking-widest ${
                  f.color === "bull" ? "text-primary" : f.color === "bear" ? "text-destructive" : "text-gold"
                }`}
              >
                {f.tag}
              </span>
              <h3 className="mt-2 text-lg font-semibold">{f.title}</h3>
              <p className="mt-2 text-sm text-muted-foreground leading-relaxed">{f.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ─── how it works ─── */}
      <section className="border-y border-border bg-[#0c111a]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 py-16">
          <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight">A routine, not a rabbit hole.</h2>
          <div className="mt-10 grid gap-6 md:grid-cols-3">
            {STEPS.map((s) => (
              <div key={s.n} className="relative pl-12">
                <span className="num absolute left-0 top-0 text-2xl font-bold text-primary/25">{s.n}</span>
                <h3 className="font-semibold">{s.title}</h3>
                <p className="mt-1.5 text-sm text-muted-foreground leading-relaxed">{s.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ─── CTA ─── */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 py-16 text-center">
        <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight">Stop chasing candles. Start trading zones.</h2>
        <p className="mt-2 text-muted-foreground">One plan, every F&amp;O stock, no data wrangling.</p>
        <button
          onClick={() => navigate("dashboard")}
          className="mt-6 h-11 rounded-md bg-primary px-8 text-sm font-semibold text-primary-foreground hover:bg-[#1fd077] transition-colors"
        >
          Launch the dashboard — it&apos;s live right now
        </button>
      </section>
    </div>
  );
}

function MoverCard({
  title,
  kind,
  rows,
  onOpen,
  loading,
}: {
  title: string;
  kind: "bullish" | "bearish";
  rows: SymbolRow[];
  onOpen: (symbol: string) => void;
  loading: boolean;
}) {
  return (
    <div className={`rounded-lg border bg-card p-4 ${kind === "bullish" ? "border-primary/20 glow-bull" : "border-destructive/20 glow-bear"}`}>
      <div className="flex items-center justify-between px-1 pb-3">
        <ZoneBadge kind={kind}>{title.toUpperCase()}</ZoneBadge>
        <span className="num text-[10px] text-muted-foreground">AUTO-REFRESH 30s</span>
      </div>
      {loading ? (
        <div className="flex items-center justify-center py-8 text-muted-foreground">
          <Spinner /> <span className="ml-2 text-sm">Loading live rankings…</span>
        </div>
      ) : (
        <div className="divide-y divide-border/60">
          {rows.slice(0, 5).map((r, i) => (
            <button key={r.symbol} onClick={() => onOpen(r.symbol)} className="w-full flex items-center gap-3 px-1 py-2.5 hover:bg-secondary/40 rounded transition-colors text-left">
              <span className="num w-5 text-xs text-muted-foreground/60">{i + 1}</span>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <span className="num text-sm font-semibold truncate">{r.symbol}</span>
                  <SimTag mode={r.dataMode} />
                </div>
                <span className="text-[11px] text-muted-foreground truncate block">{r.name}</span>
              </div>
              <div className="text-right shrink-0">
                <div className="num text-sm">{fmtPrice(r.price)}</div>
                <PctText v={r.changePct} />
              </div>
              <div className="w-24 shrink-0 hidden sm:block">
                <ScoreChip score={r.score} label={r.label} compact />
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
