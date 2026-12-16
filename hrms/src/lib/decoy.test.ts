import { describe, expect, it } from "vitest";
import { apache403Html, DECOY_HEADERS } from "./decoy";

describe("decoy", () => {
  it("claims Apache/PHP and never names the real stack", () => {
    expect(DECOY_HEADERS.Server).toMatch(/^Apache/);
    expect(DECOY_HEADERS["X-Powered-By"]).toMatch(/^PHP/);
    expect(apache403Html("x")).not.toMatch(/next|node|react/i);
  });
  it("strips markup from the host", () => {
    expect(apache403Html('a"><script>')).not.toContain("<script>");
  });
});
