import { NextResponse } from "next/server";
import { runStoredHistoryTests } from "../../../../lib/market-data/supabase-history-tests";
export const dynamic = "force-dynamic";
export async function GET() {
  try {
    return NextResponse.json({ ok: true, phase: 12, name: "Stored BiQuote History Validation", tests: runStoredHistoryTests() }, { headers: { "Cache-Control": "no-store, max-age=0" } });
  } catch (error) {
    return NextResponse.json({ ok: false, phase: 12, error: error instanceof Error ? error.message : "History validation failed" }, { status: 500, headers: { "Cache-Control": "no-store, max-age=0" } });
  }
}
