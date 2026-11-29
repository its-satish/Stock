"use client";

import type { View } from "@/app/page";

const PLANS = [
  {
    name: "Daily Pass",
    price: "₹22",
    per: "/day",
    desc: "One trading day of full access. billed only when you trade.",
    cta: "Start a day pass",
    highlight: false,
    features: ["Full Liquidity Board (220+ F&O)", "Order block & FVG charts", "Market X-Ray heatmap", "Minute-by-minute rankings", "Works on phone + desktop"],
  },
  {
    name: "Annual Pro",
    price: "₹7,999",
    per: "/year",
    desc: "Everything, every trading day, for a year. Roughly ₹31/day.",
    cta: "Go annual — save 72%",
    highlight: true,
    badge: "MOST POPULAR",
    features: [
      "Everything in Daily Pass",
      "Priority symbol refresh",
      "Multi-chart watchlist",
      "Learning library + playbooks",
      "Community access",
      "Trading journal (coming soon)",
    ],
  },
];

const FAQ = [
  {
    q: "Is this affiliated with order-block.com?",
    a: "No. This is an independent, educational replica rebuilt from scratch to demonstrate the product concept. All code is original, data comes from public endpoints, and nothing is copied from the original service.",
  },
  {
    q: "Where does the data come from?",
    a: "Live quotes and candles are pulled from public Yahoo Finance endpoints for NSE tickers (typically delayed ~15 minutes). If a fetch fails, the affected symbol gracefully falls back to simulated data and is marked SIM so you always know what you're looking at.",
  },
  {
    q: "How is the bias score computed?",
    a: "A composite of market structure (swing highs/lows), EMA alignment, short-term momentum, volume pressure, proximity to active order blocks/FVGs, and liquidity sweep reactions — mapped from −100 (strong bearish) to +100 (strong bullish).",
  },
  {
    q: "Is this investment advice?",
    a: "Absolutely not. Nothing here is a recommendation to buy or sell any security. It is a technical demonstration of zone-based analytics. Trading F&O involves substantial risk of loss.",
  },
  {
    q: "Do I need an account?",
    a: "Not on this replica — the dashboard is open. On a production product you'd gate the board behind the plans below with payment, auth and per-user watchlists.",
  },
];

export function PricingSection({ navigate }: { navigate: (v: View, p?: Record<string, string>) => void }) {
  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 py-14">
      <div className="text-center max-w-2xl mx-auto">
        <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight">Simple pricing, serious tooling.</h1>
        <p className="mt-3 text-muted-foreground">
          Pick a day when the market looks juicy, or commit to a year of zone-based trading. Both plans unlock the full terminal.
        </p>
      </div>

      <div className="mt-10 grid gap-5 md:grid-cols-2 max-w-4xl mx-auto">
        {PLANS.map((p) => (
          <div
            key={p.name}
            className={`relative rounded-xl border p-6 ${p.highlight ? "border-primary/40 bg-card glow-bull" : "border-border bg-card"}`}
          >
            {p.badge && (
              <span className="absolute -top-2.5 left-6 rounded-full bg-primary px-2.5 py-0.5 text-[10px] font-bold tracking-wider text-primary-foreground">{p.badge}</span>
            )}
            <h2 className="text-lg font-semibold">{p.name}</h2>
            <div className="mt-2 flex items-baseline gap-1">
              <span className="num text-4xl font-bold tracking-tight">{p.price}</span>
              <span className="text-sm text-muted-foreground">{p.per}</span>
            </div>
            <p className="mt-2 text-sm text-muted-foreground">{p.desc}</p>
            <ul className="mt-5 space-y-2.5">
              {p.features.map((f) => (
                <li key={f} className="flex gap-2 text-sm">
                  <span className="text-primary mt-0.5">✓</span>
                  <span className="text-muted-foreground">{f}</span>
                </li>
              ))}
            </ul>
            <button
              onClick={() => navigate("dashboard")}
              className={`mt-6 h-10 w-full rounded-md text-sm font-semibold transition-colors ${
                p.highlight ? "bg-primary text-primary-foreground hover:bg-[#1fd077]" : "border border-border bg-secondary hover:bg-accent"
              }`}
            >
              {p.cta}
            </button>
          </div>
        ))}
      </div>

      <div className="mt-6 max-w-4xl mx-auto rounded-lg border border-gold/25 bg-gold/5 p-4 text-center">
        <p className="text-xs text-gold/90">
          <b>Demo note:</b> this replica takes no payments — the buttons open the free live dashboard. Prices mirror the original service for fidelity.
        </p>
      </div>

      <div className="mt-14 max-w-3xl mx-auto">
        <h2 className="text-xl font-semibold tracking-tight mb-5">Questions people actually ask.</h2>
        <div className="space-y-3">
          {FAQ.map((f) => (
            <details key={f.q} className="group rounded-lg border border-border bg-card open:bg-secondary/30 transition-colors">
              <summary className="cursor-pointer list-none px-4 py-3.5 text-sm font-medium flex items-center justify-between gap-4">
                {f.q}
                <span className="text-muted-foreground group-open:rotate-45 transition-transform">+</span>
              </summary>
              <p className="px-4 pb-4 text-sm text-muted-foreground leading-relaxed">{f.a}</p>
            </details>
          ))}
        </div>
      </div>
    </div>
  );
}
