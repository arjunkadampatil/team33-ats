import { NextResponse } from "next/server";
import { pool } from "@cps-template/shared";

// Public like /healthz: proxy.ts only checks tokens under /api/*.
// Read on every request so a changed value shows up without a deploy.
export const dynamic = "force-dynamic";

export async function GET(): Promise<NextResponse> {
  try {
    const result = await pool.query<{ name: string; value: boolean }>(
      "SELECT name, value FROM feature_flags ORDER BY name",
    );
    const flags = Object.fromEntries(result.rows.map((row) => [row.name, row.value]));
    return NextResponse.json(flags, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json(
      { error: { code: "INTERNAL", message: "could not read feature flags" } },
      { status: 500 },
    );
  }
}
