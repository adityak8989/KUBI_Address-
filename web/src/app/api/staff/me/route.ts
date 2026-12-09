import { NextRequest, NextResponse } from "next/server";
import { requireStaffFromRequest } from "@/lib/api-auth";

export async function GET(req: NextRequest) {
  try {
    const staff = await requireStaffFromRequest(req);
    if (!staff) {
      return NextResponse.json(
        { ok: false, error: "Unauthorized or missing staff profile." },
        { status: 401 }
      );
    }
    return NextResponse.json({ ok: true, staff });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error: err instanceof Error ? err.message : "Failed to load staff profile.",
      },
      { status: 500 }
    );
  }
}
