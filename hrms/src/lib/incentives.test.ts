import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { awardIncentive, acceptIncentive, declineIncentive } from "./incentives";
import { prisma } from "./prisma";

describe("Employee Incentive System", () => {
  let auditCreateSpy: ReturnType<typeof vi.spyOn>;
  let notifyCreateSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    auditCreateSpy = vi.spyOn(prisma.auditLog, "create").mockResolvedValue({} as never);
    notifyCreateSpy = vi.spyOn(prisma.notification, "createMany").mockResolvedValue({ count: 1 } as never);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe("awardIncentive", () => {
    it("creates a PENDING incentive, logs audit trail, and notifies employee", async () => {
      vi.spyOn(prisma.employee, "findFirst").mockResolvedValueOnce({
        id: "emp-1",
        firstName: "Maria",
        lastName: "Santos",
        userId: "usr-emp-1",
      } as never);

      vi.spyOn(prisma.user, "findUnique").mockResolvedValueOnce({
        id: "usr-lead-1",
        name: "Juan Lead",
      } as never);

      vi.spyOn(prisma.incentive, "create").mockResolvedValueOnce({
        id: "inc-101",
        organizationId: "org-1",
        employeeId: "emp-1",
        title: "Q4 Performance Milestone",
        amountCents: 500000,
        reason: "Exceeded delivery goals on time",
        status: "PENDING",
        awardedById: "usr-lead-1",
        projectId: null,
        cardId: null,
        createdAt: new Date(),
      } as never);

      const result = await awardIncentive({
        organizationId: "org-1",
        employeeId: "emp-1",
        title: "Q4 Performance Milestone",
        amountCents: 500000,
        reason: "Exceeded delivery goals on time",
        awardedById: "usr-lead-1",
      });

      expect(result.id).toBe("inc-101");
      expect(result.status).toBe("PENDING");

      expect(auditCreateSpy).toHaveBeenCalledWith({
        data: expect.objectContaining({
          actorId: "usr-lead-1",
          action: "incentive.awarded",
          entity: "Incentive",
          entityId: "inc-101",
          organizationId: "org-1",
          detail: expect.objectContaining({
            employeeId: "emp-1",
            employeeName: "Maria Santos",
            amountCents: 500000,
          }),
        }),
      });

      expect(notifyCreateSpy).toHaveBeenCalledWith({
        data: [
          expect.objectContaining({
            organizationId: "org-1",
            userId: "usr-emp-1",
            title: expect.stringContaining("Incentive Award: ₱5,000.00"),
            href: "/incentives",
          }),
        ],
      });
    });

    it("throws error if employee does not exist", async () => {
      vi.spyOn(prisma.employee, "findFirst").mockResolvedValueOnce(null);

      await expect(
        awardIncentive({
          organizationId: "org-1",
          employeeId: "nonexistent",
          title: "Bonus",
          amountCents: 100000,
          reason: "Good job",
          awardedById: "usr-lead-1",
        }),
      ).rejects.toThrow("Employee not found.");
    });
  });

  describe("awardIncentive guards", () => {
    it("looks the employee up inside the organization only", async () => {
      const empFind = vi.spyOn(prisma.employee, "findFirst").mockResolvedValueOnce(null);
      const incCreate = vi.spyOn(prisma.incentive, "create");

      await expect(
        awardIncentive({
          organizationId: "org-1",
          employeeId: "emp-of-another-company",
          title: "Bonus",
          amountCents: 100,
          reason: "x y z",
          awardedById: "usr-lead-1",
        }),
      ).rejects.toThrow("Employee not found.");
      expect(empFind.mock.calls[0]?.[0]).toMatchObject({ where: { id: "emp-of-another-company", organizationId: "org-1" } });
      expect(incCreate).not.toHaveBeenCalled();
    });

    it("refuses to award yourself", async () => {
      vi.spyOn(prisma.employee, "findFirst").mockResolvedValueOnce({ id: "emp-9", firstName: "A", lastName: "B", userId: "usr-lead-1" } as never);
      await expect(
        awardIncentive({ organizationId: "org-1", employeeId: "emp-9", title: "Bonus", amountCents: 100, reason: "x y z", awardedById: "usr-lead-1" }),
      ).rejects.toThrow("yourself");
    });

    it("refuses a card that is not part of the project", async () => {
      vi.spyOn(prisma.employee, "findFirst").mockResolvedValueOnce({ id: "emp-1", firstName: "A", lastName: "B", userId: "usr-1" } as never);
      vi.spyOn(prisma.wsCard, "findFirst").mockResolvedValueOnce(null);
      const incCreate = vi.spyOn(prisma.incentive, "create");

      await expect(
        awardIncentive({
          organizationId: "org-1",
          employeeId: "emp-1",
          title: "Bonus",
          amountCents: 100,
          reason: "x y z",
          awardedById: "usr-lead-1",
          projectId: "p1",
          cardId: "card-of-another-project",
        }),
      ).rejects.toThrow("not part of this project");
      expect(incCreate).not.toHaveBeenCalled();
    });
  });

  describe("acceptIncentive", () => {
    it("allows the recipient employee to accept, updating status to ACCEPTED and recording timestamp", async () => {
      vi.spyOn(prisma.incentive, "findUnique").mockResolvedValueOnce({
        id: "inc-101",
        organizationId: "org-1",
        employeeId: "emp-1",
        title: "Milestone Bonus",
        amountCents: 300000,
        status: "PENDING",
        awardedById: "usr-lead-1",
        employee: {
          id: "emp-1",
          userId: "usr-emp-1",
          firstName: "Maria",
          lastName: "Santos",
        },
      } as never);

      const acceptedTime = new Date();
      const incUpdate = vi.spyOn(prisma.incentive, "update").mockResolvedValueOnce({
        id: "inc-101",
        status: "ACCEPTED",
        acceptedAt: acceptedTime,
        employeeNote: "Thank you so much!",
      } as never);

      const result = await acceptIncentive("inc-101", "usr-emp-1", "Thank you so much!");

      expect(result.status).toBe("ACCEPTED");
      expect(incUpdate).toHaveBeenCalledWith({
        where: { id: "inc-101" },
        data: expect.objectContaining({
          status: "ACCEPTED",
          employeeNote: "Thank you so much!",
        }),
      });

      expect(auditCreateSpy).toHaveBeenCalledWith({
        data: expect.objectContaining({
          actorId: "usr-emp-1",
          action: "incentive.accepted",
          entity: "Incentive",
          entityId: "inc-101",
          organizationId: "org-1",
          detail: expect.objectContaining({
            employeeId: "emp-1",
            amountCents: 300000,
            employeeNote: "Thank you so much!",
          }),
        }),
      });

      expect(notifyCreateSpy).toHaveBeenCalledWith({
        data: [
          expect.objectContaining({
            organizationId: "org-1",
            userId: "usr-lead-1",
            title: expect.stringContaining("Incentive Accepted by Maria Santos"),
          }),
        ],
      });
    });

    it("prevents unauthorized users from accepting someone else's incentive", async () => {
      vi.spyOn(prisma.incentive, "findUnique").mockResolvedValueOnce({
        id: "inc-101",
        organizationId: "org-1",
        employeeId: "emp-1",
        status: "PENDING",
        employee: {
          id: "emp-1",
          userId: "usr-emp-1",
        },
      } as never);

      await expect(acceptIncentive("inc-101", "attacker-user-id")).rejects.toThrow("You are not authorized to accept this incentive.");
    });

    it("prevents re-accepting an already accepted incentive", async () => {
      vi.spyOn(prisma.incentive, "findUnique").mockResolvedValueOnce({
        id: "inc-101",
        organizationId: "org-1",
        employeeId: "emp-1",
        status: "ACCEPTED",
        employee: {
          id: "emp-1",
          userId: "usr-emp-1",
        },
      } as never);

      await expect(acceptIncentive("inc-101", "usr-emp-1")).rejects.toThrow("Incentive is already accepted.");
    });
  });

  describe("declineIncentive", () => {
    it("updates status to DECLINED with reason", async () => {
      vi.spyOn(prisma.incentive, "findUnique").mockResolvedValueOnce({
        id: "inc-101",
        organizationId: "org-1",
        employeeId: "emp-1",
        title: "Bonus",
        amountCents: 100000,
        status: "PENDING",
        employee: {
          id: "emp-1",
          userId: "usr-emp-1",
        },
      } as never);

      const incUpdate = vi.spyOn(prisma.incentive, "update").mockResolvedValueOnce({
        id: "inc-101",
        status: "DECLINED",
        declinedAt: new Date(),
        employeeNote: "Declined per company compliance policy",
      } as never);

      const result = await declineIncentive("inc-101", "usr-emp-1", "Declined per company compliance policy");

      expect(result.status).toBe("DECLINED");
      expect(incUpdate).toHaveBeenCalledWith({
        where: { id: "inc-101" },
        data: expect.objectContaining({
          status: "DECLINED",
          employeeNote: "Declined per company compliance policy",
        }),
      });
    });
  });
});
