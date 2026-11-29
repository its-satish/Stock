import { NextResponse } from "next/server";
import { getOverview, getStatus } from "@/lib/market/engine";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET() {
  try {
    const rows = await getOverview();
    return NextResponse.json({ rows, status: getStatus(), generatedAt: Date.now() });
  } catch (e) {
    return NextResponse.json({ error: String(e).slice(0, 200) }, { status: 500 });
  }
}
