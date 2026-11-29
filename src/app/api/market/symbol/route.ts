import { NextRequest, NextResponse } from "next/server";
import { getSymbolDetail } from "@/lib/market/engine";
import { isTimeframe } from "@/lib/market/timeframes";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  const symbol = req.nextUrl.searchParams.get("symbol") ?? "";
  if (!symbol) return NextResponse.json({ error: "symbol required" }, { status: 400 });
  const tfParam = req.nextUrl.searchParams.get("tf");
  const tf = isTimeframe(tfParam) ? tfParam : "5m";
  try {
    const detail = await getSymbolDetail(symbol.toUpperCase(), tf);
    if (!detail) return NextResponse.json({ error: "unknown symbol" }, { status: 404 });
    return NextResponse.json({
      symbol: detail.state.symbol,
      name: detail.state.name,
      quote: detail.state.quote,
      dataMode: detail.dataMode,
      timeframe: tf,
      candles: detail.candles,
      analysis: detail.analysis,
      fetchError: detail.state.fetchError ?? null,
    });
  } catch (e) {
    return NextResponse.json({ error: String(e).slice(0, 200) }, { status: 500 });
  }
}
