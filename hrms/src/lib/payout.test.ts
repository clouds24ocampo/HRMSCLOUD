import { describe, expect, it } from "vitest";
import { PAYOUT_METHODS, PRIMARY_PAYOUT_CHANNELS, payoutMethodBadgeLabel } from "./payout";

describe("payout methods", () => {
  it("supports Bank Account, Cash, and E-Wallet alongside legacy methods", () => {
    expect(PAYOUT_METHODS).toContain("Bank Account");
    expect(PAYOUT_METHODS).toContain("Cash");
    expect(PAYOUT_METHODS).toContain("E-Wallet (GCash / Maya)");
    expect(PAYOUT_METHODS).toContain("Bank transfer");
    expect(PAYOUT_METHODS).toContain("GCash");
    expect(PAYOUT_METHODS).toContain("Maya");
    expect(PRIMARY_PAYOUT_CHANNELS.map((c) => c.value)).toEqual([
      "Bank Account",
      "Cash",
      "E-Wallet (GCash / Maya)",
    ]);
  });

  it("formats compact method labels cleanly", () => {
    expect(payoutMethodBadgeLabel("E-Wallet (GCash / Maya)")).toBe("E-Wallet");
    expect(payoutMethodBadgeLabel("Bank transfer")).toBe("Bank");
    expect(payoutMethodBadgeLabel("Bank Account")).toBe("Bank Account");
    expect(payoutMethodBadgeLabel("Cash")).toBe("Cash");
  });
});
