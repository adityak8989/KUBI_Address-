import { NextRequest } from "next/server";
import {
  createServiceSupabaseClient,
  getAuthenticatedStaffUser,
} from "./supabase/server";
import {
  SupabaseCardRepository,
  SupabaseMailRepository,
} from "./supabase/repositories";
import type { StaffUser } from "./types";

export async function requireStaffFromRequest(
  req: NextRequest
): Promise<StaffUser | null> {
  const authHeader = req.headers.get("authorization") || "";
  const token = authHeader.startsWith("Bearer ")
    ? authHeader.slice(7).trim()
    : "";
  if (!token) return null;
  return getAuthenticatedStaffUser(token);
}

export function getServerRepositories() {
  const client = createServiceSupabaseClient();
  return {
    cardRepo: new SupabaseCardRepository(client),
    mailRepo: new SupabaseMailRepository(client),
  };
}
