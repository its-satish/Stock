import { NextResponse } from "next/server";
import { getOverview } from "@/lib/market/engine";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET() {
  try {
    const rows = await getOverview();
    const withData = rows.filter((r) => r.price > 0);
    const bullish = [...withData].sort((a, b) => b.score - a.score).slice(0, 6);
    const bearish = [...withData].sort((a, b) => a.score - b.score).slice(0, 6);
    return NextResponse.json({ bullish, bearish });
  } catch (e) {
    return NextResponse.json({ error: String(e).slice(0, 200) }, { status: 500 });
  }
}
