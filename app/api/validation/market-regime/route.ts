import { NextResponse } from "next/server";
import { runMarketRegimeTests } from "../../../../lib/market-regime-tests";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return NextResponse.json({ ok: true, ...runMarketRegimeTests(), generatedAt: new Date().toISOString() }, {
      headers: { "Cache-Control": "no-store, max-age=0" },
    });
  } catch (error) {
    return NextResponse.json({
      ok: false,
      error: error instanceof Error ? error.message : "Market regime self-test failed",
    }, { status: 500, headers: { "Cache-Control": "no-store, max-age=0" } });
  }
}
