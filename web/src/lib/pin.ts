import bcrypt from "bcryptjs";
import crypto from "crypto";

export const MAX_PIN_ATTEMPTS = 5;
const BCRYPT_ROUNDS = 10;
const PIN_FORMAT = /^\d{4,8}$/;

/**
 * Generates a cryptographically random 6-digit numeric PIN.
 * Never logs the generated PIN.
 */
export function generatePin(): string {
  return crypto.randomInt(0, 1_000_000).toString().padStart(6, "0");
}

/**
 * Hashes a 4-8 digit PIN using bcrypt. Never logs plaintext PINs.
 */
export async function hashPin(pin: string): Promise<string> {
  if (!PIN_FORMAT.test(pin)) {
    throw new Error("PIN must be 4 to 8 digits.");
  }
  return bcrypt.hash(pin, BCRYPT_ROUNDS);
}

/**
 * Verifies a candidate PIN against a stored bcrypt hash.
 */
export async function verifyPinHash(pin: string, pinHash: string): Promise<boolean> {
  if (!PIN_FORMAT.test(pin) || !pinHash) {
    return false;
  }
  return bcrypt.compare(pin, pinHash);
}
