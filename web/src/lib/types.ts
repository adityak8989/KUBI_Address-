export type StaffRole = "shelter" | "partner" | "mail" | "admin";
export type ActorRole = StaffRole | "anon";

export interface StaffUser {
  id: string;
  email: string;
  role: StaffRole;
  organization_name: string;
  wallet_address: string | null;
  created_at: string;
}

export interface CardRecord {
  id: number;
  name: string;
  proxy_address: string;
  contact_info: string;
  pin_hash: string;
  failed_pin_attempts: number;
  locked: boolean;
  locked_at: string | null;
  created_by: string | null;
  created_at: string;
}

export type PublicCardSummary = Omit<CardRecord, "pin_hash">;

export interface MailRecord {
  id: string;
  card_id: number;
  date: string;
  description: string;
  ready_for_pickup: boolean;
  picked_up: boolean;
  picked_up_at: string | null;
  logged_by: string | null;
  created_at: string;
}
