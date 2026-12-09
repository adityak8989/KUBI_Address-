import { describe, it, expect, vi, beforeEach } from "vitest";
import fs from "fs";
import path from "path";
import {
  generatePin,
  hashPin,
  verifyPinHash,
  MAX_PIN_ATTEMPTS,
} from "../src/lib/pin";
import {
  InMemoryCardRepository,
  createCardWithPin,
  verifyCardPin,
  ForbiddenError,
} from "../src/lib/cards-service";
import {
  InMemoryMailRepository,
  logMail,
  markReadyForPickup,
  markPickedUp,
  listMailForCard,
} from "../src/lib/mail-service";

describe("Phase 2: PIN hashing & never logging plaintext", () => {
  it("generates a 6-digit numeric PIN", () => {
    const pin = generatePin();
    expect(pin).toMatch(/^\d{6}$/);
  });

  it("hashes the PIN with bcrypt and verifies it", async () => {
    const pin = "482910";
    const hash = await hashPin(pin);

    expect(hash).toMatch(/^\$2[aby]\$/);
    expect(hash).not.toContain(pin);
    expect(await verifyPinHash(pin, hash)).toBe(true);
    expect(await verifyPinHash("000000", hash)).toBe(false);
  });

  it("never logs plaintext PIN during generation, hashing, creation, or verification", async () => {
    const logSpy = vi.spyOn(console, "log").mockImplementation(() => {});
    const infoSpy = vi.spyOn(console, "info").mockImplementation(() => {});
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    const repo = new InMemoryCardRepository();
    const secretPin = "739204";
    await createCardWithPin(repo, "shelter", {
      id: 101,
      name: "Jordan Lee",
      proxy_address: "Main Branch Library Locker 12",
      pin: secretPin,
    });
    await verifyCardPin(repo, 101, secretPin, { onChainActive: true });
    await verifyCardPin(repo, 101, "999999", { onChainActive: true });

    const allLogs = [
      ...logSpy.mock.calls,
      ...infoSpy.mock.calls,
      ...warnSpy.mock.calls,
      ...errorSpy.mock.calls,
    ]
      .flat()
      .map(String)
      .join(" ");

    expect(allLogs).not.toContain(secretPin);
    expect(allLogs).not.toContain("999999");

    vi.restoreAllMocks();
  });
});

describe("Phase 2: Card creation, PIN verification & 5-attempt lockout", () => {
  let repo: InMemoryCardRepository;

  beforeEach(() => {
    repo = new InMemoryCardRepository();
  });

  it("stores only pin_hash (never plaintext) and omits pin_hash from returned card summary", async () => {
    const pin = "123456";
    const result = await createCardWithPin(repo, "shelter", {
      id: 1,
      name: "Alex Rivera",
      proxy_address: "Downtown Shelter Desk A",
      pin,
    });

    expect(result.oneTimePin).toBe(pin);
    expect("pin_hash" in result.card).toBe(false);

    const stored = await repo.getCardForPinCheck(1);
    expect(stored).not.toBeNull();
    expect(stored!.pin_hash).toMatch(/^\$2[aby]\$/);
    expect(JSON.stringify(stored)).not.toContain(pin);
  });

  it("blocks verification when on-chain status is not Active", async () => {
    await createCardWithPin(repo, "shelter", {
      id: 2,
      name: "Sam Patel",
      proxy_address: "Library Box 4",
      pin: "654321",
    });

    const res = await verifyCardPin(repo, 2, "654321", { onChainActive: false });
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.reason).toBe("CARD_NOT_ACTIVE");
    }
  });

  it("locks a card after 5 wrong PIN tries and rejects even the right PIN afterwards", async () => {
    const correctPin = "551199";
    await createCardWithPin(repo, "shelter", {
      id: 3,
      name: "Taylor Kim",
      proxy_address: "Community Center Box 7",
      pin: correctPin,
    });

    for (let attempt = 1; attempt < MAX_PIN_ATTEMPTS; attempt++) {
      const res = await verifyCardPin(repo, 3, "000000", { onChainActive: true });
      expect(res.ok).toBe(false);
      if (!res.ok) {
        expect(res.reason).toBe("INVALID_PIN");
        expect(res.remainingAttempts).toBe(MAX_PIN_ATTEMPTS - attempt);
      }
      const card = await repo.getCardForPinCheck(3);
      expect(card!.locked).toBe(false);
    }

    // 5th wrong attempt triggers lock
    const fifth = await verifyCardPin(repo, 3, "000000", { onChainActive: true });
    expect(fifth.ok).toBe(false);
    if (!fifth.ok) {
      expect(fifth.reason).toBe("CARD_LOCKED");
      expect(fifth.remainingAttempts).toBe(0);
    }

    const lockedCard = await repo.getCardForPinCheck(3);
    expect(lockedCard!.locked).toBe(true);
    expect(lockedCard!.failed_pin_attempts).toBe(5);

    // Even the correct PIN must now be rejected
    const afterLock = await verifyCardPin(repo, 3, correctPin, { onChainActive: true });
    expect(afterLock.ok).toBe(false);
    if (!afterLock.ok) {
      expect(afterLock.reason).toBe("CARD_LOCKED");
    }
  });

  it("resets failed attempts after a valid PIN before lockout", async () => {
    const correctPin = "246810";
    await createCardWithPin(repo, "shelter", {
      id: 4,
      name: "Morgan Chen",
      proxy_address: "Public Library Desk 2",
      pin: correctPin,
    });

    await verifyCardPin(repo, 4, "111111", { onChainActive: true });
    await verifyCardPin(repo, 4, "111111", { onChainActive: true });

    const success = await verifyCardPin(repo, 4, correctPin, { onChainActive: true });
    expect(success.ok).toBe(true);
    if (success.ok) {
      expect(success.contact.name).toBe("Morgan Chen");
      expect(success.contact.proxy_address).toBe("Public Library Desk 2");
    }

    const card = await repo.getCardForPinCheck(4);
    expect(card!.failed_pin_attempts).toBe(0);
    expect(card!.locked).toBe(false);
  });
});

describe("Phase 2: Role boundaries & Supabase RLS migration", () => {
  it("enforces role permissions across shelter, partner, mail, and anon", async () => {
    const cardRepo = new InMemoryCardRepository();
    const mailRepo = new InMemoryMailRepository();

    // Only shelter/admin can create cards
    await expect(
      createCardWithPin(cardRepo, "partner", {
        id: 10,
        name: "No Access",
        proxy_address: "Addr",
      })
    ).rejects.toThrow(ForbiddenError);

    await expect(
      createCardWithPin(cardRepo, "mail", {
        id: 10,
        name: "No Access",
        proxy_address: "Addr",
      })
    ).rejects.toThrow(ForbiddenError);

    await createCardWithPin(cardRepo, "shelter", {
      id: 10,
      name: "Casey Vance",
      proxy_address: "Central Library Mail Desk",
    });

    // Shelter and partner cannot log or view mail
    await expect(
      logMail(
        mailRepo,
        "shelter",
        { card_id: 10, description: "State ID envelope" },
        { onChainActive: true }
      )
    ).rejects.toThrow(ForbiddenError);

    await expect(listMailForCard(mailRepo, "partner", 10)).rejects.toThrow(
      ForbiddenError
    );

    // Mail role cannot log mail if card is not Active on-chain
    await expect(
      logMail(
        mailRepo,
        "mail",
        { card_id: 10, description: "Clinic letter" },
        { onChainActive: false }
      )
    ).rejects.toThrow(/active/i);

    // Mail role can log, mark ready, and mark picked up when Active
    const letter = await logMail(
      mailRepo,
      "mail",
      { card_id: 10, description: "Clinic letter" },
      { onChainActive: true }
    );
    expect(letter.ready_for_pickup).toBe(false);
    expect(letter.picked_up).toBe(false);

    const ready = await markReadyForPickup(mailRepo, "mail", letter.id, {
      onChainActive: true,
    });
    expect(ready.ready_for_pickup).toBe(true);

    const picked = await markPickedUp(mailRepo, "mail", letter.id, {
      onChainActive: true,
    });
    expect(picked.picked_up).toBe(true);
    expect(picked.picked_up_at).not.toBeNull();
  });

  it("defines Supabase migration with tables, pin_hash column protection, and RLS policies", () => {
    const sqlPath = path.resolve(
      __dirname,
      "../supabase/migrations/001_init.sql"
    );
    const sql = fs.readFileSync(sqlPath, "utf8");

    expect(sql).toMatch(/CREATE TABLE IF NOT EXISTS public\.staff_users/i);
    expect(sql).toMatch(/CREATE TABLE IF NOT EXISTS public\.cards/i);
    expect(sql).toMatch(/CREATE TABLE IF NOT EXISTS public\.mail/i);
    expect(sql).toMatch(/pin_hash\s+text\s+NOT NULL/i);
    expect(sql).toMatch(/failed_pin_attempts\s+integer/i);
    expect(sql).toMatch(/locked\s+boolean/i);
    expect(sql).toMatch(/ENABLE ROW LEVEL SECURITY/i);
    expect(sql).toMatch(/REVOKE SELECT ON public\.cards FROM/i);
    expect(sql).toMatch(/current_staff_role/i);
  });
});
