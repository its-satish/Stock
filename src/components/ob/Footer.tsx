"use client";

export function Footer() {
  return (
    <footer className="mt-auto border-t border-border bg-[#080c12]">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 py-8">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-6">
          <div className="max-w-xl">
            <div className="flex items-center gap-2">
              <svg width="20" height="20" viewBox="0 0 32 32" aria-hidden>
                <rect width="32" height="32" rx="7" fill="#101a29" />
                <rect x="6" y="14" width="20" height="12" rx="2" fill="#22e584" />
                <rect x="9" y="6" width="14" height="6" rx="2" fill="#ff4d5e" />
              </svg>
              <span className="text-sm font-semibold">
                Order<span className="text-primary">Block</span>
              </span>
              <span className="num text-[10px] text-muted-foreground ml-1">EDUCATIONAL REPLICA</span>
            </div>
            <p className="mt-3 text-xs text-muted-foreground leading-relaxed">
              An independent, from-scratch rebuild of the order-block analytics concept for NSE F&amp;O stocks, created for
              demonstration and education. Not affiliated with or endorsed by order-block.com. Data via public Yahoo Finance
              endpoints (often ~15 min delayed); some symbols may show simulated data marked SIM.
            </p>
            <p className="mt-2 text-xs text-muted-foreground/70 leading-relaxed">
              Nothing on this app is investment advice or a recommendation to buy or sell any security. Trading futures and
              options involves substantial risk of loss.
            </p>
          </div>
          <nav className="flex flex-col gap-1.5 text-xs text-muted-foreground" aria-label="Footer">
            <a className="hover:text-foreground" href="#/">Home</a>
            <a className="hover:text-foreground" href="#/dashboard">Dashboard</a>
            <a className="hover:text-foreground" href="#/pricing">Pricing</a>
            <a className="hover:text-foreground" href="#/learn">Learn</a>
          </nav>
        </div>
        <div className="mt-6 pt-4 border-t border-border/60 flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground/60">
          <span>Built with Next.js · live SMC engine · {new Date().getFullYear()}</span>
          <span className="num">9:15 – 15:30 IST · NSE F&amp;O universe</span>
        </div>
      </div>
    </footer>
  );
}
