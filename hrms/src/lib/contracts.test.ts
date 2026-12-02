import { describe, expect, it } from "vitest";
import {
  interpolateContract,
  restoredStatus,
  CONTRACT_TEMPLATES,
  suggestTemplateFor,
  type ContractTemplateKey,
  type EmployeeContractData,
} from "./contracts";
import { canAccessLegalCounter, LEGAL_DEFENSE_SHIELD } from "./ph/legal-counter-shield";

describe("Contract Variable Interpolation", () => {
  const sampleData: EmployeeContractData = {
    name: "Maria Lourdes Santos",
    address: "Unit 304, Emerald Tower, Ortigas Center, Pasig City",
    position: "Senior Systems Analyst",
    department: "Information Technology",
    salary: "₱65,000.00 (monthly)",
    startDate: "October 18, 2026",
    employeeNo: "20261018-0001",
    companyName: "Acme Cloud Philippines Inc.",
  };

  it("replaces exact employee name, address, position, department, and salary", () => {
    const rawTemplate = `EMPLOYMENT AGREEMENT
Between {{company_name}} and {{employee_name}}, residing at {{employee_address}}.
Position: {{position}}
Department: {{department}}
Monthly Compensation: {{salary}}
Commencement: {{start_date}}
Employee ID: {{employee_no}}`;

    const result = interpolateContract(rawTemplate, sampleData);

    expect(result).toContain("Acme Cloud Philippines Inc.");
    expect(result).toContain("Maria Lourdes Santos");
    expect(result).toContain("Unit 304, Emerald Tower, Ortigas Center, Pasig City");
    expect(result).toContain("Senior Systems Analyst");
    expect(result).toContain("Information Technology");
    expect(result).toContain("₱65,000.00 (monthly)");
    expect(result).toContain("October 18, 2026");
    expect(result).toContain("20261018-0001");
  });

  it("handles alternative {{address}} placeholder seamlessly", () => {
    const rawTemplate = `Address of employee: {{address}}`;
    const result = interpolateContract(rawTemplate, sampleData);
    expect(result).toBe("Address of employee: Unit 304, Emerald Tower, Ortigas Center, Pasig City");
  });

  it("provides graceful fallbacks if some fields are missing", () => {
    const emptyData: EmployeeContractData = {
      name: "",
      address: "",
      position: "",
      department: "",
      salary: "",
      startDate: "",
      employeeNo: "",
      companyName: "",
    };

    const raw = `Name: {{employee_name}}, Address: {{employee_address}}, Position: {{position}}`;
    const result = interpolateContract(raw, emptyData);
    expect(result).toContain("____________________");
    expect(result).toContain("Staff");
  });

  it("interpolates custom job descriptions cleanly", () => {
    const raw = `Duties:\n{{job_description_list}}`;
    const custom = [
      "Terminate CAT6A patch panels and test with Fluke OTDR.",
      "Install and configure UniFi Access Points across zones.",
    ];
    const result = interpolateContract(raw, sampleData, custom);
    expect(result).toContain("• Terminate CAT6A patch panels and test with Fluke OTDR.");
    expect(result).toContain("• Install and configure UniFi Access Points across zones.");
  });

  it("handles multiple custom job descriptions and explicit scope acknowledgment", () => {
    const multipleDuties = [
      "Terminate single-mode optical fiber with loss under 0.05 dB.",
      "Mount and focus high-definition PTZ IP surveillance cameras.",
      "Provision 802.1X enterprise wireless authentication credentials.",
      "Execute civil trenching and conduit encasement per safety guidelines.",
      "Maintain active inventory calibration logs for fusion splicers.",
    ];

    const populated = interpolateContract(CONTRACT_TEMPLATES.REGULAR.template, sampleData, multipleDuties);

    for (const duty of multipleDuties) {
      expect(populated).toContain(`• ${duty}`);
    }
    expect(populated).toContain("Section 2.3. Explicit Scope & Job Description Acknowledgment");
  });

  it("includes the Job Description Addendum template for supplemental responsibilities", () => {
    const addendum = CONTRACT_TEMPLATES.JOB_DESCRIPTION_ADDENDUM;
    expect(addendum).toBeDefined();
    expect(addendum.name).toContain("Supplemental Scope of Work & Job Description Addendum");
    expect(addendum.template).toContain("ADDENDUM");
  });
});

describe("All 23 Designations & Specialized Contract Templates", () => {
  const allDesignationKeys: ContractTemplateKey[] = [
    "REGULAR",
    "PROBATIONARY",
    "FULL_TIME",
    "PART_TIME",
    "TEMPORARY",
    "CONTRACTUAL",
    "PROJECT_BASED",
    "SEASONAL",
    "CASUAL",
    "TRAINEE",
    "OJT",
    "INTERN",
    "APPRENTICE",
    "FREELANCE",
    "SUBCONTRACTOR",
    "CONSULTANT",
    "RETAINER",
    "VOLUNTEER",
    "DIRECTOR",
    "OFFICER",
    "INCORPORATOR",
    "BOARD_MEMBER",
    "CORPORATE_SECRETARY",
  ];

  it("defines all 23 status categories from enterprise specification", () => {
    for (const key of allDesignationKeys) {
      const t = CONTRACT_TEMPLATES[key];
      expect(t, `Template for ${key} should exist`).toBeDefined();
      expect(t.name.length).toBeGreaterThan(0);
      expect(t.template).toContain("IN WITNESS WHEREOF");
      expect(t.template).toContain("COVENANT NOT TO SUE");
      expect(t.template).toContain("₱500,000");
    }
  });

  it("defines specialized technical and field templates", () => {
    const techKeys: ContractTemplateKey[] = [
      "NETWORK_CABLING",
      "CCTV_SECURITY",
      "WIFI_TELECOM",
      "CONSTRUCTION_INFRA",
      "PROGRAMMER_REMOTE",
      "PROGRAMMER_OFFICE",
      "OFFICE_STAFF",
    ];

    for (const key of techKeys) {
      const t = CONTRACT_TEMPLATES[key];
      expect(t, `Tech template for ${key} should exist`).toBeDefined();
      expect(t.jobDescription.length).toBeGreaterThan(0);
    }

    expect(CONTRACT_TEMPLATES.PROGRAMMER_REMOTE.template).toContain("Republic Act No. 11165");
    expect(CONTRACT_TEMPLATES.NETWORK_CABLING.template).toContain("STRUCTURED NETWORK CABLING");
    expect(CONTRACT_TEMPLATES.CCTV_SECURITY.template).toContain("SURVEILLANCE");
  });

  it("suggests the appropriate template based on all 23 statutory designations", () => {
    expect(suggestTemplateFor("Operations", "Staff", "REGULAR")).toBe("REGULAR");
    expect(suggestTemplateFor("Operations", "Staff", "PROBATIONARY")).toBe("PROBATIONARY");
    expect(suggestTemplateFor("Operations", "Staff", "FULL_TIME")).toBe("FULL_TIME");
    expect(suggestTemplateFor("Operations", "Staff", "PART-TIME")).toBe("PART_TIME");
    expect(suggestTemplateFor("Operations", "Staff", "TEMPORARY EMPLOYEE")).toBe("TEMPORARY");
    expect(suggestTemplateFor("Operations", "Staff", "CONTRACTUAL EMPLOYEE")).toBe("CONTRACTUAL");
    expect(suggestTemplateFor("Operations", "Staff", "PROJECT-BASED")).toBe("PROJECT_BASED");
    expect(suggestTemplateFor("Operations", "Staff", "SEASONAL")).toBe("SEASONAL");
    expect(suggestTemplateFor("Operations", "Staff", "CASUAL")).toBe("CASUAL");
    expect(suggestTemplateFor("Operations", "Staff", "TRAINEE")).toBe("TRAINEE");
    expect(suggestTemplateFor("Operations", "Staff", "OJT")).toBe("OJT");
    expect(suggestTemplateFor("Operations", "Staff", "INTERN")).toBe("INTERN");
    expect(suggestTemplateFor("Operations", "Staff", "APPRENTICE")).toBe("APPRENTICE");
    expect(suggestTemplateFor("Operations", "Staff", "FREELANCE")).toBe("FREELANCE");
    expect(suggestTemplateFor("Operations", "Staff", "SUB-CONTRACTOR")).toBe("SUB_CONTRACTOR");
    expect(suggestTemplateFor("Operations", "Staff", "CONSULTANT")).toBe("CONSULTANT");
    expect(suggestTemplateFor("Operations", "Staff", "RETAINER")).toBe("RETAINER");
    expect(suggestTemplateFor("Operations", "Staff", "VOLUNTEER")).toBe("VOLUNTEER");
    expect(suggestTemplateFor("Operations", "Staff", "DIRECTOR")).toBe("DIRECTOR");
    expect(suggestTemplateFor("Operations", "Staff", "OFFICER")).toBe("OFFICER");
    expect(suggestTemplateFor("Operations", "Staff", "INCORPORATOR")).toBe("INCORPORATOR");
    expect(suggestTemplateFor("Operations", "Staff", "BOARD MEMBER")).toBe("BOARD_MEMBER");
    expect(suggestTemplateFor("Operations", "Staff", "CORPORATE SECRETARY")).toBe("CORPORATE_SECRETARY");
  });

  it("suggests the appropriate template based on position and department keywords", () => {
    expect(suggestTemplateFor("Operations", "Network Cabling Technician")).toBe("NETWORK_CABLING");
    expect(suggestTemplateFor("Security", "CCTV Installer")).toBe("CCTV_SECURITY");
    expect(suggestTemplateFor("Engineering", "Wireless WiFi Specialist")).toBe("WIFI_TELECOM");
    expect(suggestTemplateFor("Projects", "Civil Construction Foreman")).toBe("CONSTRUCTION_INFRA");
    expect(suggestTemplateFor("IT", "Remote Full-Stack Developer")).toBe("PROGRAMMER_REMOTE");
    expect(suggestTemplateFor("Software Engineering", "Backend Programmer")).toBe("PROGRAMMER_OFFICE");
    expect(suggestTemplateFor("Finance & Accounting", "Bookkeeper")).toBe("OFFICE_STAFF");
  });
});

describe("Super Admin Legal Counter-Defense Shield", () => {
  it("restricts access strictly to SUPER_ADMIN", () => {
    expect(canAccessLegalCounter("SUPER_ADMIN")).toBe(true);
    expect(canAccessLegalCounter("ADMIN")).toBe(false);
    expect(canAccessLegalCounter("HR")).toBe(false);
    expect(canAccessLegalCounter("MANAGER")).toBe(false);
    expect(canAccessLegalCounter("EMPLOYEE")).toBe(false);
    expect(canAccessLegalCounter(undefined)).toBe(false);
  });

  it("includes legal defense topics covering all major labor code areas", () => {
    expect(LEGAL_DEFENSE_SHIELD.length).toBeGreaterThanOrEqual(10);
    const categories = new Set(LEGAL_DEFENSE_SHIELD.map((t) => t.category));
    expect(categories.has("HOURS_AND_OVERTIME")).toBe(true);
    expect(categories.has("HOLIDAYS_AND_LEAVES")).toBe(true);
    expect(categories.has("PAYROLL_AND_BENEFITS")).toBe(true);
    expect(categories.has("CONTRACTING_AND_TENURE")).toBe(true);
    expect(categories.has("DISCIPLINE_AND_TERMINATION")).toBe(true);
    expect(categories.has("REMOTE_AND_IP")).toBe(true);
  });
});

describe("restoredStatus", () => {
  const d = new Date();
  it("returns the furthest stage the contract reached", () => {
    expect(restoredStatus({ signedAt: d, issuedAt: d })).toBe("SIGNED");
    expect(restoredStatus({ signedAt: null, issuedAt: d })).toBe("ISSUED");
    expect(restoredStatus({ signedAt: null, issuedAt: null })).toBe("DRAFT");
  });
});
