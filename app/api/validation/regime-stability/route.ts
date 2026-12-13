import { NextResponse } from "next/server";
import { runRegimeStabilityTests } from "../../../../lib/regime-stability-tests";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return NextResponse.json({ ok: true, ...runRegimeStabilityTests(), generatedAt: new Date().toISOString() }, { headers: { "Cache-Control": "no-store, max-age=0" } });
  } catch (error) {
    return NextResponse.json({ ok: false, error: error instanceof Error ? error.message : "Regime stability validation failed" }, { status: 500, headers: { "Cache-Control": "no-store, max-age=0" } });
  }
}
