import { NextRequest, NextResponse } from "next/server";
import { getServerRepositories, requireStaffFromRequest } from "@/lib/api-auth";
import { handleUpdateMailRequest } from "@/lib/api-handlers";
import { readCardFromChain } from "@/lib/chain";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ mailId: string }> }
) {
  try {
    const staff = await requireStaffFromRequest(req);
    if (!staff) {
      return NextResponse.json(
        { ok: false, error: "Unauthorized." },
        { status: 401 }
      );
    }
    const { mailId } = await context.params;
    const payload = await req.json();
    const { mailRepo } = getServerRepositories();
    const res = await handleUpdateMailRequest(
      {
        mailRepo,
        actor: { id: staff.id, role: staff.role },
        readChainCard: readCardFromChain,
      },
      {
        mailId,
        cardId: Number(payload.cardId),
        ready_for_pickup: Boolean(payload.ready_for_pickup),
        picked_up: Boolean(payload.picked_up),
      }
    );
    return NextResponse.json(res.body, { status: res.status });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Server error." },
      { status: 500 }
    );
  }
}
