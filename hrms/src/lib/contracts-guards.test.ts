import { afterEach, describe, expect, it, vi } from "vitest";
import { getEmployeeContractContext, signContract } from "./contracts";
import { prisma } from "./prisma";

describe("contract guards", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("looks the employee up inside the organization, so another company's id is not found", async () => {
    const empFind = vi.spyOn(prisma.employee, "findFirst").mockResolvedValueOnce(null);
    vi.spyOn(prisma.organization, "findUnique").mockResolvedValueOnce({ name: "Acme" } as never);
    vi.spyOn(prisma.compensation, "findFirst").mockResolvedValueOnce(null);

    await expect(getEmployeeContractContext("emp-of-another-company", "org-1")).rejects.toThrow("Employee not found.");
    expect(empFind.mock.calls[0]?.[0]).toMatchObject({ where: { id: "emp-of-another-company", organizationId: "org-1" } });
  });

  it.each([["DRAFT", "not available for signing"], ["SIGNED", "already been signed"], ["VOID", "cancelled"]])(
    "refuses to sign a %s contract",
    async (status, message) => {
      vi.spyOn(prisma.contract, "findUnique").mockResolvedValueOnce({ id: "c1", status, employee: { userId: "usr-1" } } as never);
      const updateSpy = vi.spyOn(prisma.contract, "update");

      await expect(signContract("c1", "usr-1")).rejects.toThrow(message);
      expect(updateSpy).not.toHaveBeenCalled();
    },
  );

  it("refuses a signature from someone who is not the employee", async () => {
    vi.spyOn(prisma.contract, "findUnique").mockResolvedValueOnce({ id: "c1", status: "ISSUED", employee: { userId: "usr-1" } } as never);
    await expect(signContract("c1", "usr-2")).rejects.toThrow("not authorized");
  });
});
