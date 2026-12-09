import { NextRequest, NextResponse } from "next/server";
import { getServerRepositories, requireStaffFromRequest } from "@/lib/api-auth";
import { handleUnlockCardRequest } from "@/lib/api-handlers";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ cardId: string }> }
) {
  try {
    const staff = await requireStaffFromRequest(req);
    if (!staff) {
      return NextResponse.json(
        { ok: false, error: "Unauthorized." },
        { status: 401 }
      );
    }
    const { cardId } = await context.params;
    const body = await req.json().catch(() => ({}));
    const { cardRepo } = getServerRepositories();
    const res = await handleUnlockCardRequest(
      { cardRepo, actor: { id: staff.id, role: staff.role } },
      Number(cardId),
      body.newPin ? String(body.newPin) : undefined
    );
    return NextResponse.json(res.body, { status: res.status });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Server error." },
      { status: 500 }
    );
  }
}
