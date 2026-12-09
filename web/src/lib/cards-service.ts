import { ForbiddenError } from "./errors";
import {
  MAX_PIN_ATTEMPTS,
  generatePin,
  hashPin,
  verifyPinHash,
} from "./pin";
import type { ActorRole, CardRecord, PublicCardSummary } from "./types";

export { ForbiddenError };

export interface CreateCardRepoInput {
  id: number;
  name: string;
  proxy_address: string;
  contact_info: string;
  pin_hash: string;
  created_by: string | null;
}

export interface CardRepository {
  createCard(input: CreateCardRepoInput): Promise<PublicCardSummary>;
  getCardForPinCheck(cardId: number): Promise<CardRecord | null>;
  getCardPublic(cardId: number): Promise<PublicCardSummary | null>;
  listCards(): Promise<PublicCardSummary[]>;
  updatePinAttempts(
    cardId: number,
    failedAttempts: number,
    locked: boolean,
    lockedAt: string | null
  ): Promise<void>;
  unlockCard(cardId: number, newPinHash?: string): Promise<void>;
}

function stripPinHash(card: CardRecord): PublicCardSummary {
  const { pin_hash: _omitted, ...publicCard } = card;
  return publicCard;
}

export class InMemoryCardRepository implements CardRepository {
  private cards = new Map<number, CardRecord>();

  async createCard(input: CreateCardRepoInput): Promise<PublicCardSummary> {
    if (this.cards.has(input.id)) {
      throw new Error(`Card ${input.id} already exists.`);
    }
    const record: CardRecord = {
      id: input.id,
      name: input.name,
      proxy_address: input.proxy_address,
      contact_info: input.contact_info,
      pin_hash: input.pin_hash,
      failed_pin_attempts: 0,
      locked: false,
      locked_at: null,
      created_by: input.created_by,
      created_at: new Date().toISOString(),
    };
    this.cards.set(input.id, record);
    return stripPinHash(record);
  }

  async getCardForPinCheck(cardId: number): Promise<CardRecord | null> {
    const found = this.cards.get(cardId);
    return found ? { ...found } : null;
  }

  async getCardPublic(cardId: number): Promise<PublicCardSummary | null> {
    const found = this.cards.get(cardId);
    return found ? stripPinHash(found) : null;
  }

  async listCards(): Promise<PublicCardSummary[]> {
    return Array.from(this.cards.values()).map(stripPinHash);
  }

  async updatePinAttempts(
    cardId: number,
    failedAttempts: number,
    locked: boolean,
    lockedAt: string | null
  ): Promise<void> {
    const existing = this.cards.get(cardId);
    if (!existing) return;
    existing.failed_pin_attempts = failedAttempts;
    existing.locked = locked;
    existing.locked_at = lockedAt;
  }

  async unlockCard(cardId: number, newPinHash?: string): Promise<void> {
    const existing = this.cards.get(cardId);
    if (!existing) throw new Error(`Card ${cardId} not found.`);
    existing.failed_pin_attempts = 0;
    existing.locked = false;
    existing.locked_at = null;
    if (newPinHash) {
      existing.pin_hash = newPinHash;
    }
  }
}

export interface CreateCardInput {
  id: number;
  name: string;
  proxy_address: string;
  contact_info?: string;
  pin?: string;
  created_by?: string | null;
}

export async function createCardWithPin(
  repo: CardRepository,
  actorRole: ActorRole,
  input: CreateCardInput
): Promise<{ card: PublicCardSummary; oneTimePin: string }> {
  if (actorRole !== "shelter" && actorRole !== "admin") {
    throw new ForbiddenError("Only shelter or admin staff can create cards.");
  }
  const oneTimePin = input.pin ?? generatePin();
  const pinHash = await hashPin(oneTimePin);

  const card = await repo.createCard({
    id: input.id,
    name: input.name.trim(),
    proxy_address: input.proxy_address.trim(),
    contact_info: (input.contact_info ?? "").trim(),
    pin_hash: pinHash,
    created_by: input.created_by ?? null,
  });

  return { card, oneTimePin };
}

export type VerifyCardPinResult =
  | {
      ok: true;
      contact: {
        id: number;
        name: string;
        proxy_address: string;
        contact_info: string;
      };
    }
  | {
      ok: false;
      reason: "CARD_NOT_ACTIVE" | "CARD_NOT_FOUND" | "CARD_LOCKED" | "INVALID_PIN";
      remainingAttempts?: number;
    };

export async function verifyCardPin(
  repo: CardRepository,
  cardId: number,
  pin: string,
  options: { onChainActive: boolean }
): Promise<VerifyCardPinResult> {
  if (!options.onChainActive) {
    return { ok: false, reason: "CARD_NOT_ACTIVE" };
  }

  const card = await repo.getCardForPinCheck(cardId);
  if (!card) {
    return { ok: false, reason: "CARD_NOT_FOUND" };
  }

  if (card.locked || card.failed_pin_attempts >= MAX_PIN_ATTEMPTS) {
    return { ok: false, reason: "CARD_LOCKED", remainingAttempts: 0 };
  }

  const matches = await verifyPinHash(pin, card.pin_hash);
  if (!matches) {
    const nextAttempts = card.failed_pin_attempts + 1;
    const shouldLock = nextAttempts >= MAX_PIN_ATTEMPTS;
    const lockedAt = shouldLock ? new Date().toISOString() : null;
    await repo.updatePinAttempts(cardId, nextAttempts, shouldLock, lockedAt);

    return {
      ok: false,
      reason: shouldLock ? "CARD_LOCKED" : "INVALID_PIN",
      remainingAttempts: Math.max(0, MAX_PIN_ATTEMPTS - nextAttempts),
    };
  }

  if (card.failed_pin_attempts > 0) {
    await repo.updatePinAttempts(cardId, 0, false, null);
  }

  return {
    ok: true,
    contact: {
      id: card.id,
      name: card.name,
      proxy_address: card.proxy_address,
      contact_info: card.contact_info,
    },
  };
}

export async function unlockCardWithOptionalNewPin(
  repo: CardRepository,
  actorRole: ActorRole,
  cardId: number,
  newPin?: string
): Promise<{ oneTimePin?: string }> {
  if (actorRole !== "shelter" && actorRole !== "admin") {
    throw new ForbiddenError("Only shelter or admin staff can unlock cards.");
  }
  if (newPin !== undefined) {
    const pinHash = await hashPin(newPin);
    await repo.unlockCard(cardId, pinHash);
    return { oneTimePin: newPin };
  }
  await repo.unlockCard(cardId);
  return {};
}
