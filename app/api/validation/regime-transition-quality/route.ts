import { NextResponse } from "next/server";
import { runRegimeTransitionQualityTests } from "../../../../lib/regime-transition-quality-tests";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const tests = runRegimeTransitionQualityTests();
    return NextResponse.json({ ok: true, phase: 10, name: "Historical Regime Transition Quality", tests }, {
      headers: { "Cache-Control": "no-store, max-age=0" },
    });
  } catch (error) {
    return NextResponse.json({
      ok: false,
      phase: 10,
      error: error instanceof Error ? error.message : "Regime transition quality validation failed",
    }, { status: 500, headers: { "Cache-Control": "no-store, max-age=0" } });
  }
}
