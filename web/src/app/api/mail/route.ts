import { NextRequest, NextResponse } from "next/server";
import { getServerRepositories, requireStaffFromRequest } from "@/lib/api-auth";
import {
  handleLogMailRequest,
  handleLookupMailRequest,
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
    const cardId = Number(req.nextUrl.searchParams.get("cardId"));
    if (!Number.isInteger(cardId) || cardId <= 0) {
      return NextResponse.json(
        { ok: false, error: "Valid cardId query param is required." },
        { status: 400 }
      );
    }
    const { cardRepo, mailRepo } = getServerRepositories();
    const res = await handleLookupMailRequest(
      {
        cardRepo,
        mailRepo,
        actor: { id: staff.id, role: staff.role },
        readChainCard: readCardFromChain,
      },
      cardId
    );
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
    const { mailRepo } = getServerRepositories();
    const res = await handleLogMailRequest(
      {
        mailRepo,
        actor: { id: staff.id, role: staff.role },
        readChainCard: readCardFromChain,
      },
      {
        cardId: Number(payload.cardId),
        description: String(payload.description ?? ""),
        date: payload.date ? String(payload.date) : undefined,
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
