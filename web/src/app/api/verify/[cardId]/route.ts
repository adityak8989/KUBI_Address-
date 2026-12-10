import { NextRequest, NextResponse } from "next/server";
import { getServerRepositories } from "@/lib/api-auth";
import {
  handleGetVerifyStatus,
  handlePostVerifyPin,
} from "@/lib/api-handlers";
import { readCardFromChain } from "@/lib/chain";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ cardId: string }> }
) {
  try {
    const { cardId } = await context.params;
    const res = await handleGetVerifyStatus(
      { readChainCard: readCardFromChain },
      Number(cardId)
    );
    return NextResponse.json(res.body, { status: res.status });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Server error." },
      { status: 500 }
    );
  }
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ cardId: string }> }
) {
  try {
    const { cardId } = await context.params;
    const payload = await req.json();
    const { cardRepo, mailRepo } = getServerRepositories();
    const res = await handlePostVerifyPin(
      { cardRepo, mailRepo, readChainCard: readCardFromChain },
      Number(cardId),
      String(payload.pin ?? "")
    );
    return NextResponse.json(res.body, { status: res.status });
  } catch (err) {
    return NextResponse.json(
      { ok: false, reason: err instanceof Error ? err.message : "Server error." },
      { status: 500 }
    );
  }
}
