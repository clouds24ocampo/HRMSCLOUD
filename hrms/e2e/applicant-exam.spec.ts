import bcrypt from "bcryptjs";
import { expect, test, type Page } from "@playwright/test";
import { db } from "../src/lib/db-client";
import { ROLES } from "../src/lib/roles";
import { wipeOrgs } from "./helpers";

// The applicant's road through every exam: open it, take the oath, press Start, answer, submit. On a computer and on a phone.
const stamp = `exam${Date.now()}${Math.floor(Math.random() * 1e6)}`;
const pw = "correct-horse-battery";
const KINDS = ["COMMITMENT", "CRITICAL_DECISION", "PSYCHOLOGICAL", "KNOWLEDGE"] as const;

test.beforeAll(async () => {
  const role = await db.role.findUniqueOrThrow({ where: { key: ROLES.APPLICANT } });
  const passwordHash = await bcrypt.hash(pw, 4);
  const org = await db.organization.create({ data: { name: `Exam ${stamp}`, categoryKey: "bpo-it", industryKey: "bpo", sizeKey: "small" } });
  const organizationId = org.id;
  const job = await db.jobPosting.create({ data: { organizationId, title: "Agent" } });
  for (const kind of KINDS)
    await db.exam.create({ data: { organizationId, kind, title: `${kind} exam`, jobId: kind === "KNOWLEDGE" ? job.id : null, questions: { create: [1, 2].map((n) => ({ text: `${kind} question ${n}`, textTl: `${kind} tanong ${n}`, sort: n, options: [{ text: "Yes", textTl: "Oo", points: 1 }, { text: "No", textTl: "Hindi", points: 0 }] })) } } });
  for (const who of ["desktop", "phone"]) {
    const user = await db.user.create({ data: { organizationId, email: `${who}-${stamp}@example.test`, name: "Ana Applicant", passwordHash, roleId: role.id } });
    const profile = await db.applicantProfile.create({ data: { organizationId, userId: user.id, applicantNo: `A-${who}`, resumeKey: "test", idKey: "test" } });
    await db.applicant.create({ data: { organizationId, jobId: job.id, profileId: profile.id, name: user.name, email: user.email } });
  }
});
test.afterAll(async () => {
  await wipeOrgs(stamp);
  await db.$disconnect();
});

async function takeExams(page: Page, who: string) {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  await page.goto("/careers/login");
  await page.locator("input[name=login], input[name=email], input[type=email]").first().fill(`${who}-${stamp}@example.test`);
  await page.locator("input[type=password]").fill(pw);
  await page.getByRole("button", { name: /sign in/i }).click();
  await expect(page).toHaveURL(/\/apply$/);
  for (const kind of KINDS) {
    await page.getByRole("listitem").filter({ hasText: `${kind} exam` }).getByRole("link", { name: /Open/ }).click();
    const start = page.getByRole("button", { name: "Start the exam" });
    await expect(start).toBeVisible();
    if (kind === "COMMITMENT") {
      // Not ready yet: pressing Start says what is missing and starts nothing.
      await start.click();
      await expect(page.getByRole("alert").filter({ hasText: "Tick the box" })).toBeVisible();
      await page.getByRole("checkbox").check();
    }
    await start.click();
    await expect(page.getByRole("button", { name: "Submit exam" })).toBeVisible();
    for (const q of await page.getByRole("radio", { name: "Yes" }).all()) await q.check();
    await page.getByRole("button", { name: "Submit exam" }).click();
    await expect(page).toHaveURL(/\/apply$/);
    await expect(page.getByRole("listitem").filter({ hasText: `${kind} exam` }).getByText("Done")).toBeVisible();
  }
  await expect(page.getByText("With HR for review")).toBeVisible();
  expect(errors).toEqual([]);
}

test("computer: every exam starts and can be submitted", async ({ page }) => takeExams(page, "desktop"));
test.describe("phone", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });
  test("every exam starts and can be submitted", async ({ page }) => takeExams(page, "phone"));
});
