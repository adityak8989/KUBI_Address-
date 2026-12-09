import { NextRequest, NextResponse } from "next/server";
import { getServerRepositories, requireStaffFromRequest } from "@/lib/api-auth";
import {
  handleCreateCardRequest,
  handleListCardsRequest,
} from "@/lib/api-handlers";
import { readCardFromChain } from "@/lib/chain";

export async function GET(req: NextRequest) {
  try {
    const staff = await requireStaffFromRequest(req);
    if (!staff) {
      return NextResponse.json(
        { ok: false, error: "Unauthorized." },
        { status: 401 }
      );
    }
    const { cardRepo } = getServerRepositories();
    const res = await handleListCardsRequest({
      cardRepo,
      actor: { id: staff.id, role: staff.role },
      readChainCard: readCardFromChain,
    });
    return NextResponse.json(res.body, { status: res.status });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Server error." },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const staff = await requireStaffFromRequest(req);
    if (!staff) {
      return NextResponse.json(
        { ok: false, error: "Unauthorized." },
        { status: 401 }
      );
    }
    const payload = await req.json();
    const { cardRepo } = getServerRepositories();
    const res = await handleCreateCardRequest(
      {
        cardRepo,
        actor: { id: staff.id, role: staff.role },
      },
      {
        cardId: Number(payload.cardId),
        name: String(payload.name ?? ""),
        proxy_address: String(payload.proxy_address ?? ""),
        contact_info: payload.contact_info ? String(payload.contact_info) : undefined,
        pin: payload.pin ? String(payload.pin) : undefined,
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
