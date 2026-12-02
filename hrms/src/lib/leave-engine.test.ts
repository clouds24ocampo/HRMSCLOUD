import { describe, expect, it } from "vitest";
import {
  calculateTenure,
  evaluateEntitlement,
  DOLE_LEAVE_RULES,
} from "./leave-engine";

describe("DOLE Leave Entitlement Engine", () => {
  describe("calculateTenure", () => {
    it("calculates exact days and months of service", () => {
      const hireDate = "2025-01-01";
      const asOf = "2026-01-01"; // Exactly 1 year (365 days)
      const tenure = calculateTenure(hireDate, asOf);

      expect(tenure.days).toBe(365);
      expect(tenure.years).toBe(1);
      expect(tenure.isOneYear).toBe(true);
      expect(tenure.isSixMonths).toBe(true);
    });

    it("marks under 1 year as false for tenure less than 365 days", () => {
      const hireDate = "2026-01-01";
      const asOf = "2026-06-01"; // ~151 days (5 months)
      const tenure = calculateTenure(hireDate, asOf);

      expect(tenure.isOneYear).toBe(false);
      expect(tenure.isSixMonths).toBe(false);
      expect(tenure.months).toBeLessThan(6);
    });
  });

  describe("evaluateEntitlement - Starts at ZERO Rule", () => {
    it("Service Incentive Leave (Art. 95) starts at 0 for new hires under 1 year", () => {
      const newHire = {
        id: "emp-1",
        hireDate: "2026-01-01",
        contractTemplate: "REGULAR",
      };
      const silType = {
        id: "lt-sil",
        code: "SIL",
        name: "Service Incentive Leave",
        annualDays: 5,
        paid: true,
        minMonthsTenure: 12,
        requiresRegular: false,
        creditMode: "AUTOMATIC",
      };
      // As of 6 months into employment (2026-07-01)
      const result = evaluateEntitlement(newHire, silType, {
        today: "2026-07-01",
      });

      expect(result.entitled).toBe(false);
      expect(result.entitledDays).toBe(0);
      expect(result.status).toBe("WAITING_TENURE");
      expect(result.reason).toContain("Starts at 0");
      expect(result.reason).toContain("1 year");
      expect(result.unlockDate).toBeTruthy();
    });

    it("Service Incentive Leave unlocks 5 days once 1 year tenure is reached", () => {
      const tenuredEmployee = {
        id: "emp-2",
        hireDate: "2025-01-01",
        contractTemplate: "REGULAR",
      };
      const silType = {
        id: "lt-sil",
        code: "SIL",
        name: "Service Incentive Leave",
        annualDays: 5,
        paid: true,
        minMonthsTenure: 12,
        requiresRegular: false,
        creditMode: "AUTOMATIC",
      };
      // As of 14 months into employment (2026-03-01)
      const result = evaluateEntitlement(tenuredEmployee, silType, {
        today: "2026-03-01",
      });

      expect(result.entitled).toBe(true);
      expect(result.entitledDays).toBe(5);
      expect(result.status).toBe("QUALIFIED");
      expect(result.legalBasis).toContain("Article 95");
    });
  });

  describe("evaluateEntitlement - Regular Employee Only Rule", () => {
    it("Vacation Leave requires regular status and is 0 for probationary employee", () => {
      const probEmployee = {
        id: "emp-3",
        hireDate: "2026-01-01",
        contractTemplate: "PROBATIONARY",
      };
      const vlType = {
        id: "lt-vl",
        code: "VL",
        name: "Vacation Leave",
        annualDays: 15,
        paid: true,
        minMonthsTenure: 6,
        requiresRegular: true,
        creditMode: "AUTOMATIC",
      };
      const result = evaluateEntitlement(probEmployee, vlType, {
        today: "2026-03-01",
      });

      expect(result.entitled).toBe(false);
      expect(result.entitledDays).toBe(0);
      expect(result.status).toBe("PROBATIONARY_EXCLUDED");
      expect(result.reason).toContain("probation");
    });

    it("Vacation Leave unlocks for regular employees who completed tenure", () => {
      const regEmployee = {
        id: "emp-4",
        hireDate: "2025-01-01",
        contractTemplate: "REGULAR",
      };
      const vlType = {
        id: "lt-vl",
        code: "VL",
        name: "Vacation Leave",
        annualDays: 15,
        paid: true,
        minMonthsTenure: 6,
        requiresRegular: true,
        creditMode: "AUTOMATIC",
      };
      const result = evaluateEntitlement(regEmployee, vlType, {
        today: "2026-01-01",
      });

      expect(result.entitled).toBe(true);
      expect(result.entitledDays).toBe(15);
      expect(result.status).toBe("QUALIFIED");
    });

    it("Subcontractors and Consultants get 0 statutory leave days", () => {
      const subContractor = {
        id: "emp-5",
        hireDate: "2024-01-01",
        contractTemplate: "PROJECT_BASED",
      };
      const silType = {
        id: "lt-sil",
        code: "SIL",
        name: "Service Incentive Leave",
        annualDays: 5,
        paid: true,
        minMonthsTenure: 12,
        requiresRegular: false,
        creditMode: "AUTOMATIC",
      };
      const result = evaluateEntitlement(subContractor, silType, {
        today: "2026-01-01",
      });

      expect(result.entitled).toBe(false);
      expect(result.entitledDays).toBe(0);
      expect(result.status).toBe("CONTRACT_EXCLUDED");
    });
  });

  describe("evaluateEntitlement - Solo Parent & Special Laws", () => {
    it("Solo Parent Leave starts at 0 until 6 months of continuous service", () => {
      const newSoloParent = {
        id: "emp-6",
        hireDate: "2026-01-01",
        contractTemplate: "REGULAR",
      };
      const soloType = {
        id: "lt-solo",
        code: "SOLO_PARENT",
        name: "Solo Parent Leave",
        annualDays: 7,
        paid: true,
        minMonthsTenure: 6,
        requiresRegular: false,
        creditMode: "FOR_APPROVAL",
      };
      // 3 months tenure
      const result = evaluateEntitlement(newSoloParent, soloType, {
        today: "2026-04-01",
      });

      expect(result.entitled).toBe(false);
      expect(result.entitledDays).toBe(0);
      expect(result.status).toBe("WAITING_TENURE");
      expect(result.reason).toContain("6 months");
    });

    it("Solo Parent Leave qualifies after 6 months and indicates FOR_APPROVAL mode", () => {
      const qualifiedSoloParent = {
        id: "emp-7",
        hireDate: "2025-01-01",
        contractTemplate: "REGULAR",
      };
      const soloType = {
        id: "lt-solo",
        code: "SOLO_PARENT",
        name: "Solo Parent Leave",
        annualDays: 7,
        paid: true,
        minMonthsTenure: 6,
        requiresRegular: false,
        creditMode: "FOR_APPROVAL",
      };
      const result = evaluateEntitlement(qualifiedSoloParent, soloType, {
        today: "2026-01-01",
      });

      expect(result.entitled).toBe(true);
      expect(result.entitledDays).toBe(7);
      expect(result.creditMode).toBe("FOR_APPROVAL");
      expect(result.documentRequirements).toContain("Solo Parent");
    });
  });

  describe("DOLE Statutory Presets Dictionary", () => {
    it("contains complete legal rules for SIL, Maternity, Paternity, Solo Parent, VAWC, and Magna Carta", () => {
      expect(DOLE_LEAVE_RULES.SIL).toBeDefined();
      expect(DOLE_LEAVE_RULES.SIL.statutoryDays).toBe(5);
      expect(DOLE_LEAVE_RULES.SIL.minMonthsTenure).toBe(12);

      expect(DOLE_LEAVE_RULES.MATERNITY.statutoryDays).toBe(105);
      expect(DOLE_LEAVE_RULES.PATERNITY.statutoryDays).toBe(7);
      expect(DOLE_LEAVE_RULES.SOLO_PARENT.statutoryDays).toBe(7);
      expect(DOLE_LEAVE_RULES.VAWC.statutoryDays).toBe(10);
      expect(DOLE_LEAVE_RULES.MAGNA_CARTA.statutoryDays).toBe(60);
    });
  });
});
