import {
  createCardWithPin,
  unlockCardWithOptionalNewPin,
  verifyCardPin,
  type CardRepository,
} from "./cards-service";
import type { ChainCardInfo } from "./chain";
import { ForbiddenError } from "./errors";
import {
  listMailForCard,
  logMail,
  markPickedUp,
  markReadyForPickup,
  type MailRepository,
} from "./mail-service";
import type { ActorRole, MailRecord, PublicCardSummary } from "./types";

export interface StaffActor {
  id: string;
  role: ActorRole;
}

export interface ApiResult<T> {
  status: number;
  body: T;
}

export async function handleCreateCardRequest(
  deps: { cardRepo: CardRepository; actor: StaffActor },
  input: {
    cardId: number;
    name: string;
    proxy_address: string;
    contact_info?: string;
    pin?: string;
  }
): Promise<
  ApiResult<
    | { ok: true; card: PublicCardSummary; oneTimePin: string }
    | { ok: false; error: string }
  >
> {
  if (!Number.isInteger(input.cardId) || input.cardId <= 0) {
    return {
      status: 400,
      body: { ok: false, error: "cardId must be a positive integer." },
    };
  }
  if (!input.name?.trim() || !input.proxy_address?.trim()) {
    return {
      status: 400,
      body: { ok: false, error: "name and proxy_address are required." },
    };
  }

  try {
    const result = await createCardWithPin(deps.cardRepo, deps.actor.role, {
      id: input.cardId,
      name: input.name,
      proxy_address: input.proxy_address,
      contact_info: input.contact_info,
      pin: input.pin,
      created_by: deps.actor.id,
    });
    return {
      status: 201,
      body: { ok: true, card: result.card, oneTimePin: result.oneTimePin },
    };
  } catch (err) {
    if (err instanceof ForbiddenError) {
      return { status: 403, body: { ok: false, error: err.message } };
    }
    return {
      status: 400,
      body: {
        ok: false,
        error: err instanceof Error ? err.message : "Failed to create card.",
      },
    };
  }
}

export async function handleListCardsRequest(deps: {
  cardRepo: CardRepository;
  actor: StaffActor;
  readChainCard: (cardId: number) => Promise<ChainCardInfo>;
}): Promise<
  ApiResult<
    | {
        ok: true;
        cards: Array<{ card: PublicCardSummary; chain: ChainCardInfo }>;
      }
    | { ok: false; error: string }
  >
> {
  if (deps.actor.role === "anon") {
    return { status: 401, body: { ok: false, error: "Authentication required." } };
  }

  const cards = await deps.cardRepo.listCards();
  const enriched = await Promise.all(
    cards.map(async (card) => {
      const chain = await deps.readChainCard(card.id);
      return { card, chain };
    })
  );
  return { status: 200, body: { ok: true, cards: enriched } };
}

export async function handleUnlockCardRequest(
  deps: { cardRepo: CardRepository; actor: StaffActor },
  cardId: number,
  newPin?: string
): Promise<
  ApiResult<{ ok: true; oneTimePin?: string } | { ok: false; error: string }>
> {
  try {
    const res = await unlockCardWithOptionalNewPin(
      deps.cardRepo,
      deps.actor.role,
      cardId,
      newPin
    );
    return { status: 200, body: { ok: true, ...res } };
  } catch (err) {
    if (err instanceof ForbiddenError) {
      return { status: 403, body: { ok: false, error: err.message } };
    }
    return {
      status: 400,
      body: {
        ok: false,
        error: err instanceof Error ? err.message : "Failed to unlock card.",
      },
    };
  }
}

export async function handleGetVerifyStatus(
  deps: { readChainCard: (cardId: number) => Promise<ChainCardInfo> },
  cardId: number
): Promise<
  ApiResult<{ ok: true; chain: ChainCardInfo } | { ok: false; error: string }>
> {
  if (!Number.isInteger(cardId) || cardId <= 0) {
    return { status: 400, body: { ok: false, error: "Invalid card ID." } };
  }
  const chain = await deps.readChainCard(cardId);
  return { status: 200, body: { ok: true, chain } };
}

export interface ReadyMailItem {
  id: string;
  date: string;
  description: string;
}

export async function handlePostVerifyPin(
  deps: {
    cardRepo: CardRepository;
    mailRepo?: MailRepository;
    readChainCard: (cardId: number) => Promise<ChainCardInfo>;
  },
  cardId: number,
  pin: string
): Promise<
  ApiResult<
    | {
        ok: true;
        chain: ChainCardInfo;
        contact: {
          id: number;
          name: string;
          proxy_address: string;
          contact_info: string;
        };
        readyMail: ReadyMailItem[];
      }
    | {
        ok: false;
        reason: string;
        status?: string;
        remainingAttempts?: number;
      }
  >
> {
  if (!Number.isInteger(cardId) || cardId <= 0) {
    return { status: 400, body: { ok: false, reason: "INVALID_CARD_ID" } };
  }

  const chain = await deps.readChainCard(cardId);
  const onChainActive = chain.status === "Active";

  const result = await verifyCardPin(deps.cardRepo, cardId, pin, {
    onChainActive,
  });

  if (!result.ok) {
    const httpStatus =
      result.reason === "CARD_NOT_ACTIVE"
        ? 403
        : result.reason === "CARD_LOCKED"
          ? 423
          : result.reason === "CARD_NOT_FOUND"
            ? 404
            : 401;
    return {
      status: httpStatus,
      body: {
        ok: false,
        reason: result.reason,
        status: chain.status,
        remainingAttempts: result.remainingAttempts,
      },
    };
  }

  const readyMail: ReadyMailItem[] = deps.mailRepo
    ? (await deps.mailRepo.listByCardId(cardId))
        .filter((m) => m.ready_for_pickup && !m.picked_up)
        .map((m) => ({
          id: m.id,
          date: m.date,
          description: m.description,
        }))
    : [];

  return {
    status: 200,
    body: {
      ok: true,
      chain,
      contact: result.contact,
      readyMail,
    },
  };
}

export async function handleLookupMailRequest(
  deps: {
    cardRepo: CardRepository;
    mailRepo: MailRepository;
    actor: StaffActor;
    readChainCard: (cardId: number) => Promise<ChainCardInfo>;
  },
  cardId: number
): Promise<
  ApiResult<
    | {
        ok: true;
        card: PublicCardSummary | null;
        chain: ChainCardInfo;
        mail: MailRecord[];
      }
    | { ok: false; error: string }
  >
> {
  try {
    const mail = await listMailForCard(deps.mailRepo, deps.actor.role, cardId);
    const [card, chain] = await Promise.all([
      deps.cardRepo.getCardPublic(cardId),
      deps.readChainCard(cardId),
    ]);
    return { status: 200, body: { ok: true, card, chain, mail } };
  } catch (err) {
    if (err instanceof ForbiddenError) {
      return { status: 403, body: { ok: false, error: err.message } };
    }
    return {
      status: 400,
      body: {
        ok: false,
        error: err instanceof Error ? err.message : "Failed to lookup mail.",
      },
    };
  }
}

export async function handleLogMailRequest(
  deps: {
    mailRepo: MailRepository;
    actor: StaffActor;
    readChainCard: (cardId: number) => Promise<ChainCardInfo>;
  },
  input: { cardId: number; description: string; date?: string }
): Promise<
  ApiResult<{ ok: true; mail: MailRecord } | { ok: false; error: string }>
> {
  if (!Number.isInteger(input.cardId) || input.cardId <= 0 || !input.description?.trim()) {
    return {
      status: 400,
      body: { ok: false, error: "Valid cardId and description are required." },
    };
  }

  try {
    const chain = await deps.readChainCard(input.cardId);
    const mail = await logMail(
      deps.mailRepo,
      deps.actor.role,
      {
        card_id: input.cardId,
        description: input.description,
        date: input.date,
        logged_by: deps.actor.id,
      },
      { onChainActive: chain.status === "Active" }
    );
    return { status: 201, body: { ok: true, mail } };
  } catch (err) {
    if (err instanceof ForbiddenError) {
      return { status: 403, body: { ok: false, error: err.message } };
    }
    return {
      status: 403,
      body: {
        ok: false,
        error: err instanceof Error ? err.message : "Mail logging blocked.",
      },
    };
  }
}

export async function handleUpdateMailRequest(
  deps: {
    mailRepo: MailRepository;
    actor: StaffActor;
    readChainCard: (cardId: number) => Promise<ChainCardInfo>;
  },
  input: {
    mailId: string;
    cardId: number;
    ready_for_pickup?: boolean;
    picked_up?: boolean;
  }
): Promise<
  ApiResult<{ ok: true; mail: MailRecord } | { ok: false; error: string }>
> {
  try {
    const chain = await deps.readChainCard(input.cardId);
    const onChainActive = chain.status === "Active";

    if (input.picked_up) {
      const mail = await markPickedUp(
        deps.mailRepo,
        deps.actor.role,
        input.mailId,
        { onChainActive }
      );
      return { status: 200, body: { ok: true, mail } };
    }

    if (input.ready_for_pickup) {
      const mail = await markReadyForPickup(
        deps.mailRepo,
        deps.actor.role,
        input.mailId,
        { onChainActive }
      );
      return { status: 200, body: { ok: true, mail } };
    }

    return {
      status: 400,
      body: { ok: false, error: "Specify ready_for_pickup or picked_up." },
    };
  } catch (err) {
    if (err instanceof ForbiddenError) {
      return { status: 403, body: { ok: false, error: err.message } };
    }
    return {
      status: 403,
      body: {
        ok: false,
        error: err instanceof Error ? err.message : "Mail update blocked.",
      },
    };
  }
}
