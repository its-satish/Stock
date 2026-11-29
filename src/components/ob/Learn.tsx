"use client";

import { useState } from "react";
import { ARTICLES } from "@/components/ob/articles";

export function LearnSection() {
  const [openSlug, setOpenSlug] = useState<string | null>(null);
  const article = ARTICLES.find((a) => a.slug === openSlug);

  if (article) {
    return (
      <div className="mx-auto max-w-3xl px-4 sm:px-6 py-10">
        <button onClick={() => setOpenSlug(null)} className="text-xs text-muted-foreground hover:text-foreground mb-6">
          ← all articles
        </button>
        <div className="flex items-center gap-3">
          <span className="num text-[10px] font-bold tracking-widest text-primary">{article.tag}</span>
          <span className="text-[11px] text-muted-foreground">{article.minutes} min read</span>
        </div>
        <h1 className="mt-2 text-2xl sm:text-3xl font-semibold tracking-tight">{article.title}</h1>
        <div className="mt-6 space-y-4">
          {article.body.map((p, i) => (
            <p key={i} className="text-[15px] leading-relaxed text-muted-foreground">
              {p}
            </p>
          ))}
        </div>
        <div className="mt-10 rounded-lg border border-primary/20 bg-primary/5 p-4">
          <p className="text-sm">
            See it live: open the dashboard and toggle <b>order blocks</b>, <b>FVG</b> and <b>liquidity</b> on any of the 220+ charts.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl px-4 sm:px-6 py-14">
      <h1 className="text-3xl font-semibold tracking-tight">Learn the language of zones.</h1>
      <p className="mt-2 text-muted-foreground max-w-2xl">
        Short, practical explainers on the four concepts the terminal draws — no jargon walls, no 40-minute videos.
      </p>
      <div className="mt-8 grid gap-4 sm:grid-cols-2">
        {ARTICLES.map((a) => (
          <button
            key={a.slug}
            onClick={() => {
              setOpenSlug(a.slug);
              window.scrollTo({ top: 0 });
            }}
            className="text-left rounded-lg border border-border bg-card p-5 hover:border-[#2a3a55] hover:bg-secondary/30 transition-colors"
          >
            <div className="flex items-center gap-3">
              <span className="num text-[10px] font-bold tracking-widest text-primary">{a.tag}</span>
              <span className="text-[11px] text-muted-foreground">{a.minutes} min</span>
            </div>
            <h2 className="mt-2 font-semibold leading-snug">{a.title}</h2>
            <p className="mt-1.5 text-sm text-muted-foreground leading-relaxed">{a.excerpt}</p>
            <span className="mt-3 inline-block text-xs text-primary/80">Read →</span>
          </button>
        ))}
      </div>
    </div>
  );
}
