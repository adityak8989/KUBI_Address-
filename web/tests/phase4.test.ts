import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";
import {
  RENEWAL_WARNING_DAYS,
  canRenewCard,
  getDaysRemaining,
  getRenewalBannerMessage,
  isExpiringSoon,
} from "../src/lib/chain";
import { DEMO_CARDS, DEMO_MAIL } from "../src/lib/demo-data";

describe("Phase 4: 14-day expiry warning & renewal helpers", () => {
  const DAY_MS = 24 * 60 * 60 * 1000;
  const NOW_MS = 1_800_000_000_000; // fixed timestamp in ms

  it("computes days remaining accurately", () => {
    expect(getDaysRemaining(0, NOW_MS)).toBeNull();

    const in20Days = Math.floor((NOW_MS + 20 * DAY_MS) / 1000);
    expect(getDaysRemaining(in20Days, NOW_MS)).toBe(20);

    const in14Days = Math.floor((NOW_MS + 14 * DAY_MS) / 1000);
    expect(getDaysRemaining(in14Days, NOW_MS)).toBe(14);

    const in1Day = Math.floor((NOW_MS + 1 * DAY_MS) / 1000);
    expect(getDaysRemaining(in1Day, NOW_MS)).toBe(1);

    const past = Math.floor((NOW_MS - 2 * DAY_MS) / 1000);
    expect(getDaysRemaining(past, NOW_MS)).toBe(0);
  });

  it("warns only when Active and 14 days or fewer remain", () => {
    expect(RENEWAL_WARNING_DAYS).toBe(14);

    const in20Days = Math.floor((NOW_MS + 20 * DAY_MS) / 1000);
    const in14Days = Math.floor((NOW_MS + 14 * DAY_MS) / 1000);
    const in5Days = Math.floor((NOW_MS + 5 * DAY_MS) / 1000);

    expect(isExpiringSoon("Active", in20Days, NOW_MS)).toBe(false);
    expect(isExpiringSoon("Active", in14Days, NOW_MS)).toBe(true);
    expect(isExpiringSoon("Active", in5Days, NOW_MS)).toBe(true);
    expect(isExpiringSoon("Pending", in5Days, NOW_MS)).toBe(false);
    expect(isExpiringSoon("Expired", in5Days, NOW_MS)).toBe(false);
  });

  it("returns clear warning or expired banner messages", () => {
    const in10Days = Math.floor((NOW_MS + 10 * DAY_MS) / 1000);
    const warn = getRenewalBannerMessage("Active", in10Days, NOW_MS);
    expect(warn).toEqual({
      level: "warn",
      text: "Expiring soon: 10 days left. Renew now to add 90 days.",
    });

    const in1Day = Math.floor((NOW_MS + 1 * DAY_MS) / 1000);
    const oneDayWarn = getRenewalBannerMessage("Active", in1Day, NOW_MS);
    expect(oneDayWarn?.text).toContain("1 day left");

    const expired = getRenewalBannerMessage("Expired", in10Days, NOW_MS);
    expect(expired?.level).toBe("error");
    expect(expired?.text).toMatch(/expired/i);

    const healthy = getRenewalBannerMessage(
      "Active",
      Math.floor((NOW_MS + 60 * DAY_MS) / 1000),
      NOW_MS
    );
    expect(healthy).toBeNull();
  });

  it("allows renew only for Active or Expired cards", () => {
    expect(canRenewCard("None")).toBe(false);
    expect(canRenewCard("Pending")).toBe(false);
    expect(canRenewCard("Active")).toBe(true);
    expect(canRenewCard("Expired")).toBe(true);
  });
});

describe("Phase 4: Fake demo data, demo script & README", () => {
  it("provides fake demo cards and mail records for testing", () => {
    expect(DEMO_CARDS.length).toBeGreaterThanOrEqual(3);
    expect(DEMO_MAIL.length).toBeGreaterThanOrEqual(2);
    for (const card of DEMO_CARDS) {
      expect(card.id).toBeGreaterThan(0);
      expect(card.name.length).toBeGreaterThan(0);
      expect(card.proxy_address.length).toBeGreaterThan(0);
      expect(card.demo_pin).toMatch(/^\d{6}$/);
    }
  });

  it("includes seed.sql, DEMO.md, and README.md", () => {
    const seedPath = path.resolve(__dirname, "../supabase/seed.sql");
    const demoDocPath = path.resolve(__dirname, "../../DEMO.md");
    const readmePath = path.resolve(__dirname, "../../README.md");

    expect(fs.existsSync(seedPath)).toBe(true);
    expect(fs.existsSync(demoDocPath)).toBe(true);
    expect(fs.existsSync(readmePath)).toBe(true);
  });
});
