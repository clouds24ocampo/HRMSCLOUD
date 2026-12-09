import { afterEach, describe, expect, it, vi } from "vitest";
import { prisma } from "@/lib/prisma";

const origMulti = process.env.ALLOW_MULTIPLE_ORGS;

async function load(multi: string | undefined, orgCount: number) {
  vi.resetModules();
  if (multi === undefined) delete process.env.ALLOW_MULTIPLE_ORGS;
  else process.env.ALLOW_MULTIPLE_ORGS = multi;

  const { prisma: freshPrisma } = await import("@/lib/prisma");
  vi.spyOn(freshPrisma.organization, "count").mockResolvedValue(orgCount);
  vi.spyOn(prisma.organization, "count").mockResolvedValue(orgCount);
  return (await import("./registration")).registrationOpen;
}

afterEach(() => {
  if (origMulti === undefined) delete process.env.ALLOW_MULTIPLE_ORGS;
  else process.env.ALLOW_MULTIPLE_ORGS = origMulti;
  vi.restoreAllMocks();
});

describe("registrationOpen", () => {
  it("is open while no company exists", async () => {
    expect(await (await load(undefined, 0))()).toBe(true);
  });
  it("closes once a company is registered", async () => {
    expect(await (await load(undefined, 1))()).toBe(false);
  });
  it("stays open with ALLOW_MULTIPLE_ORGS=true (tests only)", async () => {
    expect(await (await load("true", 5))()).toBe(true);
  });
});
