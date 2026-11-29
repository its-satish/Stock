import { NextResponse } from "next/server";
import { startEngine, getStatus } from "@/lib/market/engine";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET() {
  startEngine();
  return NextResponse.json(getStatus());
}
