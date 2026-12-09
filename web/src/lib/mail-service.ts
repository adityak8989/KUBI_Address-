import crypto from "crypto";
import { ForbiddenError } from "./errors";
import type { ActorRole, MailRecord } from "./types";

export interface CreateMailRepoInput {
  card_id: number;
  date: string;
  description: string;
  logged_by: string | null;
}

export interface MailRepository {
  createMail(input: CreateMailRepoInput): Promise<MailRecord>;
  listByCardId(cardId: number): Promise<MailRecord[]>;
  updateMailStatus(
    mailId: string,
    patch: Partial<Pick<MailRecord, "ready_for_pickup" | "picked_up" | "picked_up_at">>
  ): Promise<MailRecord>;
}

export class InMemoryMailRepository implements MailRepository {
  private items = new Map<string, MailRecord>();

  async createMail(input: CreateMailRepoInput): Promise<MailRecord> {
    const record: MailRecord = {
      id: crypto.randomUUID(),
      card_id: input.card_id,
      date: input.date,
      description: input.description,
      ready_for_pickup: false,
      picked_up: false,
      picked_up_at: null,
      logged_by: input.logged_by,
      created_at: new Date().toISOString(),
    };
    this.items.set(record.id, record);
    return { ...record };
  }

  async listByCardId(cardId: number): Promise<MailRecord[]> {
    return Array.from(this.items.values())
      .filter((m) => m.card_id === cardId)
      .map((m) => ({ ...m }));
  }

  async updateMailStatus(
    mailId: string,
    patch: Partial<Pick<MailRecord, "ready_for_pickup" | "picked_up" | "picked_up_at">>
  ): Promise<MailRecord> {
    const existing = this.items.get(mailId);
    if (!existing) {
      throw new Error(`Mail item ${mailId} not found.`);
    }
    Object.assign(existing, patch);
    return { ...existing };
  }
}

function assertMailRole(actorRole: ActorRole): void {
  if (actorRole !== "mail" && actorRole !== "admin") {
    throw new ForbiddenError("Only mail or admin staff can manage mail.");
  }
}

function assertCardActive(onChainActive: boolean): void {
  if (!onChainActive) {
    throw new Error("Card is not Active on-chain; mail operations are blocked.");
  }
}

export async function logMail(
  repo: MailRepository,
  actorRole: ActorRole,
  input: {
    card_id: number;
    description: string;
    date?: string;
    logged_by?: string | null;
  },
  options: { onChainActive: boolean }
): Promise<MailRecord> {
  assertMailRole(actorRole);
  assertCardActive(options.onChainActive);

  return repo.createMail({
    card_id: input.card_id,
    date: input.date ?? new Date().toISOString().slice(0, 10),
    description: input.description.trim(),
    logged_by: input.logged_by ?? null,
  });
}

export async function markReadyForPickup(
  repo: MailRepository,
  actorRole: ActorRole,
  mailId: string,
  options: { onChainActive: boolean }
): Promise<MailRecord> {
  assertMailRole(actorRole);
  assertCardActive(options.onChainActive);

  return repo.updateMailStatus(mailId, { ready_for_pickup: true });
}

export async function markPickedUp(
  repo: MailRepository,
  actorRole: ActorRole,
  mailId: string,
  options: { onChainActive: boolean }
): Promise<MailRecord> {
  assertMailRole(actorRole);
  assertCardActive(options.onChainActive);

  return repo.updateMailStatus(mailId, {
    ready_for_pickup: true,
    picked_up: true,
    picked_up_at: new Date().toISOString(),
  });
}

export async function listMailForCard(
  repo: MailRepository,
  actorRole: ActorRole,
  cardId: number
): Promise<MailRecord[]> {
  assertMailRole(actorRole);
  return repo.listByCardId(cardId);
}
