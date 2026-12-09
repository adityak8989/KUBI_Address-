import type { SupabaseClient } from "@supabase/supabase-js";
import type { CardRepository, CreateCardRepoInput } from "../cards-service";
import type { CreateMailRepoInput, MailRepository } from "../mail-service";
import type { CardRecord, MailRecord, PublicCardSummary } from "../types";

const PUBLIC_CARD_COLUMNS =
  "id, name, proxy_address, contact_info, failed_pin_attempts, locked, locked_at, created_by, created_at";

export class SupabaseCardRepository implements CardRepository {
  constructor(private readonly client: SupabaseClient) {}

  async createCard(input: CreateCardRepoInput): Promise<PublicCardSummary> {
    const { data, error } = await this.client
      .from("cards")
      .insert({
        id: input.id,
        name: input.name,
        proxy_address: input.proxy_address,
        contact_info: input.contact_info,
        pin_hash: input.pin_hash,
        created_by: input.created_by,
      })
      .select(PUBLIC_CARD_COLUMNS)
      .single();

    if (error) throw new Error(error.message);
    return data as PublicCardSummary;
  }

  async getCardForPinCheck(cardId: number): Promise<CardRecord | null> {
    const { data, error } = await this.client
      .from("cards")
      .select("*")
      .eq("id", cardId)
      .maybeSingle();

    if (error) throw new Error(error.message);
    return (data as CardRecord | null) ?? null;
  }

  async getCardPublic(cardId: number): Promise<PublicCardSummary | null> {
    const { data, error } = await this.client
      .from("cards")
      .select(PUBLIC_CARD_COLUMNS)
      .eq("id", cardId)
      .maybeSingle();

    if (error) throw new Error(error.message);
    return (data as PublicCardSummary | null) ?? null;
  }

  async listCards(): Promise<PublicCardSummary[]> {
    const { data, error } = await this.client
      .from("cards")
      .select(PUBLIC_CARD_COLUMNS)
      .order("id", { ascending: true });

    if (error) throw new Error(error.message);
    return (data ?? []) as PublicCardSummary[];
  }

  async updatePinAttempts(
    cardId: number,
    failedAttempts: number,
    locked: boolean,
    lockedAt: string | null
  ): Promise<void> {
    const { error } = await this.client
      .from("cards")
      .update({
        failed_pin_attempts: failedAttempts,
        locked,
        locked_at: lockedAt,
      })
      .eq("id", cardId);

    if (error) throw new Error(error.message);
  }

  async unlockCard(cardId: number, newPinHash?: string): Promise<void> {
    const patch: Record<string, unknown> = {
      failed_pin_attempts: 0,
      locked: false,
      locked_at: null,
    };
    if (newPinHash) {
      patch.pin_hash = newPinHash;
    }

    const { error } = await this.client
      .from("cards")
      .update(patch)
      .eq("id", cardId);

    if (error) throw new Error(error.message);
  }
}

export class SupabaseMailRepository implements MailRepository {
  constructor(private readonly client: SupabaseClient) {}

  async createMail(input: CreateMailRepoInput): Promise<MailRecord> {
    const { data, error } = await this.client
      .from("mail")
      .insert({
        card_id: input.card_id,
        date: input.date,
        description: input.description,
        logged_by: input.logged_by,
      })
      .select("*")
      .single();

    if (error) throw new Error(error.message);
    return data as MailRecord;
  }

  async listByCardId(cardId: number): Promise<MailRecord[]> {
    const { data, error } = await this.client
      .from("mail")
      .select("*")
      .eq("card_id", cardId)
      .order("created_at", { ascending: false });

    if (error) throw new Error(error.message);
    return (data ?? []) as MailRecord[];
  }

  async updateMailStatus(
    mailId: string,
    patch: Partial<Pick<MailRecord, "ready_for_pickup" | "picked_up" | "picked_up_at">>
  ): Promise<MailRecord> {
    const { data, error } = await this.client
      .from("mail")
      .update(patch)
      .eq("id", mailId)
      .select("*")
      .single();

    if (error) throw new Error(error.message);
    return data as MailRecord;
  }
}
