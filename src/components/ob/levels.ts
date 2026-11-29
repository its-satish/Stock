"use client";

// Shared level math for cards + modal: nearest pivot resistance/support,
// reward:risk to those levels, and a simple distance-based risk tag.

export interface PivotCtx {
  resistance: number | null; // nearest pivot above price
  support: number | null; // nearest pivot below price
  reward: number | null; // % to resistance
  risk: number | null; // % to support
  rr: number | null; // reward / risk
  riskTag: "LOW" | "MED" | "HIGH" | "—";
}

export function pivotContext(price: number, pivots: { pivot: number; r1: number; r2: number; r3?: number; s1: number; s2: number; s3?: number } | null | undefined): PivotCtx {
  if (!pivots || price <= 0) return { resistance: null, support: null, reward: null, risk: null, rr: null, riskTag: "—" };
  const res: number[] = [];
  const sup: number[] = [];
  for (const v of [pivots.pivot, pivots.r1, pivots.r2, pivots.r3]) {
    if (v > price) res.push(v);
  }
  for (const v of [pivots.pivot, pivots.s1, pivots.s2, pivots.s3]) {
    if (v < price) sup.push(v);
  }
  const resistance = res.length > 0 ? Math.min(...res) : null;
  const support = sup.length > 0 ? Math.max(...sup) : null;
  const reward = resistance != null ? ((resistance - price) / price) * 100 : null;
  const risk = support != null ? ((price - support) / price) * 100 : null;
  const rr = reward != null && risk != null && risk > 0.01 ? reward / risk : null;
  const riskTag: PivotCtx["riskTag"] = risk == null ? "—" : risk < 0.7 ? "LOW" : risk < 1.4 ? "MED" : "HIGH";
  return { resistance, support, reward, risk, rr, riskTag };
}

// Confluence "RULE" check for the modal: how many independent signals agree
// with the dominant direction implied by the bias score / day change.
export function ruleCheck(input: {
  score: number;
  changePct: number;
  price: number;
  vwap: number;
  pivots: { pivot: number } | null | undefined;
  ema9: number;
  ema21: number;
  hasBullOB: boolean; // active bullish OB below price
  hasBearOB: boolean; // active bearish OB above price
  oiChgPct: number; // -100..150 est
}): { passed: number; total: number; items: { label: string; ok: boolean }[] } {
  const dir = input.score !== 0 ? Math.sign(input.score) : Math.sign(input.changePct);
  const up = dir >= 0;
  const items: { label: string; ok: boolean }[] = [];

  items.push({ label: `Price ${up ? "above" : "below"} VWAP`, ok: input.vwap > 0 && (input.price >= input.vwap) === up });
  if (input.pivots) items.push({ label: `Price ${up ? "above" : "below"} pivot P`, ok: (input.price >= input.pivots.pivot) === up });
  items.push({ label: `Day change agrees (${input.changePct > 0 ? "+" : ""}${input.changePct.toFixed(2)}%)`, ok: Math.sign(input.changePct) === dir });
  items.push({ label: `EMA 9 ${up ? ">" : "<"} EMA 21`, ok: input.ema9 === input.ema21 ? false : (input.ema9 > input.ema21) === up });
  items.push({ label: up ? "Bullish OB zone beneath price" : "Bearish OB zone above price", ok: up ? input.hasBullOB : input.hasBearOB });
  items.push({ label: `Participation ${up ? "rising" : "pressured"} (OI ${input.oiChgPct > 0 ? "+" : ""}${input.oiChgPct.toFixed(0)}%)`, ok: (input.oiChgPct > 0) === up && Math.abs(input.oiChgPct) > 4 });
  items.push({ label: `Momentum bias ${input.score > 0 ? "+" : ""}${input.score} aligned`, ok: Math.sign(input.score) === dir });

  const passed = items.filter((i) => i.ok).length;
  return { passed, total: items.length, items };
}
