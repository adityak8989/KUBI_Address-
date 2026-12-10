import { describe, it, expect, beforeEach } from "vitest";
import { buildVerifyPath, buildVerifyUrl, generateQrDataUrl } from "../src/lib/qr";
import {
  mapChainTupleToCard,
  parseCardStatus,
  STATUS_LABELS,
} from "../src/lib/chain";
import {
  InMemoryCardRepository,
} from "../src/lib/cards-service";
import { InMemoryMailRepository } from "../src/lib/mail-service";
import {
  handleCreateCardRequest,
  handleGetVerifyStatus,
  handlePostVerifyPin,
  handleLogMailRequest,
  handleUpdateMailRequest,
} from "../src/lib/api-handlers";

describe("Phase 3: QR code payload & privacy", () => {
  it("encodes only /verify/<cardId> with zero private data", async () => {
    const path = buildVerifyPath(42);
    expect(path).toBe("/verify/42");

    const url = buildVerifyUrl(42, "https://addresscard.example.org");
    expect(url).toBe("https://addresscard.example.org/verify/42");
    expect(url).not.toContain("name");
    expect(url).not.toContain("pin");
    expect(url).not.toContain("address=");

    const dataUrl = await generateQrDataUrl(url);
    expect(dataUrl).toMatch(/^data:image\/png;base64,/);
  });
});

describe("Phase 3: On-chain viem mapping helpers", () => {
  it("maps contract status codes and getCard tuples cleanly", () => {
    expect(parseCardStatus(0)).toBe("None");
    expect(parseCardStatus(1)).toBe("Pending");
    expect(parseCardStatus(2)).toBe("Active");
    expect(parseCardStatus(3)).toBe("Expired");
    expect(STATUS_LABELS[2]).toBe("Active");

    const mapped = mapChainTupleToCard(7, [
      7n,
      2,
      1800000000n,
      ["0x825be7B174AF2CEAc4e45556679aFf5564a9577C", "0x7C6451a735234544d2e330623B85b5694f4ff8d2"],
      true,
    ]);

    expect(mapped).toEqual({
      cardId: 7,
      statusCode: 2,
      status: "Active",
      expiresAt: 1800000000,
      approvers: [
        "0x825be7B174AF2CEAc4e45556679aFf5564a9577C",
        "0x7C6451a735234544d2e330623B85b5694f4ff8d2",
      ],
      requested: true,
    });
  });
});

describe("Phase 3: Verifier, Shelter, and Mail API handlers", () => {
  let cardRepo: InMemoryCardRepository;
  let mailRepo: InMemoryMailRepository;

  beforeEach(() => {
    cardRepo = new InMemoryCardRepository();
    mailRepo = new InMemoryMailRepository();
  });

  it("allows shelter to create a card and returns oneTimePin once without pin_hash", async () => {
    const res = await handleCreateCardRequest(
      {
        cardRepo,
        actor: { id: "staff-1", role: "shelter" },
      },
      {
        cardId: 1,
        name: "Jordan Lee",
        proxy_address: "Central Library Locker 5",
        contact_info: "Desk phone 555-0142",
        pin: "482910",
      }
    );

    expect(res.status).toBe(201);
    expect(res.body.ok).toBe(true);
    if (res.body.ok) {
      expect(res.body.oneTimePin).toBe("482910");
      expect(res.body.card.id).toBe(1);
      expect("pin_hash" in res.body.card).toBe(false);
    }
  });

  it("rejects non-shelter staff from creating cards", async () => {
    const res = await handleCreateCardRequest(
      {
        cardRepo,
        actor: { id: "staff-2", role: "partner" },
      },
      {
        cardId: 1,
        name: "Jordan Lee",
        proxy_address: "Central Library Locker 5",
      }
    );

    expect(res.status).toBe(403);
    expect(res.body.ok).toBe(false);
  });

  it("GET verify returns only on-chain status/expiry without leaking contact info", async () => {
    await handleCreateCardRequest(
      { cardRepo, actor: { id: "staff-1", role: "shelter" } },
      {
        cardId: 5,
        name: "Hidden Name",
        proxy_address: "Hidden Proxy Address",
        pin: "112233",
      }
    );

    const res = await handleGetVerifyStatus(
      {
        readChainCard: async () => ({
          cardId: 5,
          statusCode: 2,
          status: "Active",
          expiresAt: 1800000000,
          approvers: ["0x825be7B174AF2CEAc4e45556679aFf5564a9577C"],
          requested: true,
        }),
      },
      5
    );

    expect(res.status).toBe(200);
    const serialized = JSON.stringify(res.body);
    expect(serialized).not.toContain("Hidden Name");
    expect(serialized).not.toContain("Hidden Proxy Address");
    expect(serialized).not.toContain("112233");
  });

  it("POST verify reveals contact info ONLY when on-chain Active AND PIN matches", async () => {
    await handleCreateCardRequest(
      { cardRepo, actor: { id: "staff-1", role: "shelter" } },
      {
        cardId: 5,
        name: "Sam Rivera",
        proxy_address: "Main Library Mail Desk",
        contact_info: "Call 555-0199",
        pin: "654321",
      }
    );

    // Pending on-chain -> denied even with right PIN
    const pendingRes = await handlePostVerifyPin(
      {
        cardRepo,
        readChainCard: async () => ({
          cardId: 5,
          statusCode: 1,
          status: "Pending",
          expiresAt: 0,
          approvers: [],
          requested: true,
        }),
      },
      5,
      "654321"
    );
    expect(pendingRes.status).toBe(403);
    expect(pendingRes.body.ok).toBe(false);
    expect(JSON.stringify(pendingRes.body)).not.toContain("Sam Rivera");

    // Active on-chain + wrong PIN -> 401
    const wrongPinRes = await handlePostVerifyPin(
      {
        cardRepo,
        readChainCard: async () => ({
          cardId: 5,
          statusCode: 2,
          status: "Active",
          expiresAt: 1800000000,
          approvers: [],
          requested: true,
        }),
      },
      5,
      "000000"
    );
    expect(wrongPinRes.status).toBe(401);
    expect(wrongPinRes.body.ok).toBe(false);
    expect(JSON.stringify(wrongPinRes.body)).not.toContain("Sam Rivera");

    // Active on-chain + right PIN -> 200 with contact info
    const okRes = await handlePostVerifyPin(
      {
        cardRepo,
        readChainCard: async () => ({
          cardId: 5,
          statusCode: 2,
          status: "Active",
          expiresAt: 1800000000,
          approvers: [],
          requested: true,
        }),
      },
      5,
      "654321"
    );
    expect(okRes.status).toBe(200);
    expect(okRes.body.ok).toBe(true);
    if (okRes.body.ok) {
      expect(okRes.body.contact.name).toBe("Sam Rivera");
      expect(okRes.body.contact.proxy_address).toBe("Main Library Mail Desk");
    }
  });

  it("blocks mail logging and pickup updates unless card is Active on-chain", async () => {
    // Expired card -> blocked
    const blocked = await handleLogMailRequest(
      {
        mailRepo,
        actor: { id: "mail-1", role: "mail" },
        readChainCard: async () => ({
          cardId: 8,
          statusCode: 3,
          status: "Expired",
          expiresAt: 1700000000,
          approvers: [],
          requested: true,
        }),
      },
      { cardId: 8, description: "Benefits letter" }
    );
    expect(blocked.status).toBe(403);
    expect(blocked.body.ok).toBe(false);

    // Active card -> allowed
    const logged = await handleLogMailRequest(
      {
        mailRepo,
        actor: { id: "mail-1", role: "mail" },
        readChainCard: async () => ({
          cardId: 8,
          statusCode: 2,
          status: "Active",
          expiresAt: 1900000000,
          approvers: [],
          requested: true,
        }),
      },
      { cardId: 8, description: "Benefits letter" }
    );
    expect(logged.status).toBe(201);
    expect(logged.body.ok).toBe(true);

    if (logged.body.ok) {
      // If card later expires, updating mail is also blocked
      const blockedUpdate = await handleUpdateMailRequest(
        {
          mailRepo,
          actor: { id: "mail-1", role: "mail" },
          readChainCard: async () => ({
            cardId: 8,
            statusCode: 3,
            status: "Expired",
            expiresAt: 1700000000,
            approvers: [],
            requested: true,
          }),
        },
        { mailId: logged.body.mail.id, cardId: 8, ready_for_pickup: true }
      );
      expect(blockedUpdate.status).toBe(403);

      // Active -> ready for pickup -> picked up
      const readyRes = await handleUpdateMailRequest(
        {
          mailRepo,
          actor: { id: "mail-1", role: "mail" },
          readChainCard: async () => ({
            cardId: 8,
            statusCode: 2,
            status: "Active",
            expiresAt: 1900000000,
            approvers: [],
            requested: true,
          }),
        },
        { mailId: logged.body.mail.id, cardId: 8, ready_for_pickup: true }
      );
      expect(readyRes.status).toBe(200);
      if (readyRes.body.ok) {
        expect(readyRes.body.mail.ready_for_pickup).toBe(true);
      }

      const pickedRes = await handleUpdateMailRequest(
        {
          mailRepo,
          actor: { id: "mail-1", role: "mail" },
          readChainCard: async () => ({
            cardId: 8,
            statusCode: 2,
            status: "Active",
            expiresAt: 1900000000,
            approvers: [],
            requested: true,
          }),
        },
        { mailId: logged.body.mail.id, cardId: 8, picked_up: true }
      );
      expect(pickedRes.status).toBe(200);
      if (pickedRes.body.ok) {
        expect(pickedRes.body.mail.picked_up).toBe(true);
      }
    }
  });

  it("includes only ready-for-pickup (not yet picked up) letters after PIN verification", async () => {
    await handleCreateCardRequest(
      { cardRepo, actor: { id: "staff-1", role: "shelter" } },
      {
        cardId: 9,
        name: "Taylor Brooks",
        proxy_address: "North Library Desk",
        pin: "998877",
      }
    );

    const activeChain = async () => ({
      cardId: 9,
      statusCode: 2,
      status: "Active" as const,
      expiresAt: 1900000000,
      approvers: [],
      requested: true,
    });

    // 1. Logged only (not ready yet)
    await handleLogMailRequest(
      { mailRepo, actor: { id: "mail-1", role: "mail" }, readChainCard: activeChain },
      { cardId: 9, description: "Pending sorting envelope" }
    );

    // 2. Ready for pickup (should appear in verify!)
    const readyLetter = await handleLogMailRequest(
      { mailRepo, actor: { id: "mail-1", role: "mail" }, readChainCard: activeChain },
      { cardId: 9, description: "State ID card" }
    );
    if (readyLetter.body.ok) {
      await handleUpdateMailRequest(
        { mailRepo, actor: { id: "mail-1", role: "mail" }, readChainCard: activeChain },
        { mailId: readyLetter.body.mail.id, cardId: 9, ready_for_pickup: true }
      );
    }

    // 3. Already picked up (should NOT appear)
    const pickedLetter = await handleLogMailRequest(
      { mailRepo, actor: { id: "mail-1", role: "mail" }, readChainCard: activeChain },
      { cardId: 9, description: "Old clinic flyer" }
    );
    if (pickedLetter.body.ok) {
      await handleUpdateMailRequest(
        { mailRepo, actor: { id: "mail-1", role: "mail" }, readChainCard: activeChain },
        { mailId: pickedLetter.body.mail.id, cardId: 9, picked_up: true }
      );
    }

    // Wrong PIN -> no mail info leaked
    const wrongRes = await handlePostVerifyPin(
      { cardRepo, mailRepo, readChainCard: activeChain },
      9,
      "000000"
    );
    expect(wrongRes.status).toBe(401);
    expect(JSON.stringify(wrongRes.body)).not.toContain("State ID card");

    // Right PIN -> returns readyMail with only "State ID card"
    const okRes = await handlePostVerifyPin(
      { cardRepo, mailRepo, readChainCard: activeChain },
      9,
      "998877"
    );
    expect(okRes.status).toBe(200);
    expect(okRes.body.ok).toBe(true);
    if (okRes.body.ok) {
      expect(okRes.body.readyMail).toHaveLength(1);
      expect(okRes.body.readyMail[0].description).toBe("State ID card");
    }
  });
});
