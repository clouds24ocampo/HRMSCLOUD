import bcrypt from "bcryptjs";
import { expect, test, type Page } from "@playwright/test";
import { db } from "../src/lib/db-client";
import { ROLES } from "../src/lib/roles";
import { dayKey } from "../src/lib/time";
import { wipeOrgs } from "./helpers";

const stamp = Date.now();
const pw = "speed-pass-12345";
let ids: { org: string; ella: string; tin: string; tout: string };
const mail = (w: string) => `speed.${w}.${stamp}@example.test`;

test.beforeAll(async () => {
  const roles = await db.role.findMany();
  const role = (k: string) => roles.find((r) => r.key === k)!.id;
  const org = await db.organization.create({ data: { name: `Speed ${stamp}`, categoryKey: "bpo-it", industryKey: "bpo", sizeKey: "small" } });
  await db.orgSettings.create({ data: { organizationId: org.id, requirePunchPassword: false } });
  const tin = await db.timeStampType.create({ data: { organizationId: org.id, key: "TIME_IN", name: "Time In", kind: "IN", sortOrder: 10, locked: true } });
  const tout = await db.timeStampType.create({ data: { organizationId: org.id, key: "TIME_OUT", name: "Time Out", kind: "OUT", sortOrder: 99, locked: true } });
  const hash = await bcrypt.hash(pw, 4);
  const person = async (who: string, first: string, roleKey: string) => {
    const u = await db.user.create({ data: { organizationId: org.id, email: mail(who), name: `${first} Speed`, passwordHash: hash, roleId: role(roleKey) } });
    return db.employee.create({ data: { organizationId: org.id, userId: u.id, employeeNo: `S-${who}`, firstName: first, lastName: "Speed", hireDate: new Date("2025-01-06T00:00:00Z") } });
  };
  await person("hr", "Hana", ROLES.HR_ADMIN);
  const ella = await person("emp", "Ella", ROLES.EMPLOYEE);
  await db.compensation.create({ data: { organizationId: org.id, employeeId: ella.id, payType: "MONTHLY", rateCents: 1_500_000, effectiveFrom: new Date("2025-01-06T00:00:00Z") } });
  ids = { org: org.id, ella: ella.id, tin: tin.id, tout: tout.id };
});
test.afterAll(async () => {
  await wipeOrgs(stamp);
  await db.$disconnect();
});

async function signIn(page: Page, who: string) {
  await page.goto("/login");
  await page.getByLabel("Email, username, or Employee ID").fill(mail(who));
  await page.getByLabel("Password").fill(pw);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
}

test("a click answers at once: a progress bar shows while a slow page loads, then goes away", async ({ page }) => {
  await signIn(page, "hr");
  // The worst case: the link was not prefetched (just after load, a slow phone, data saver on) and the server is busy.
  await page.route(/_rsc=/, async (route) => {
    if (route.request().headers()["next-router-prefetch"]) return route.abort();
    await new Promise((r) => setTimeout(r, 2500));
    await route.continue();
  });
  await page.goto("/dashboard"); // a fresh load with prefetching blocked: nothing is waiting in the browser's cache
  await page.waitForLoadState("networkidle");
  await page.locator("nav a[href='/employees']:visible").first().click();
  await expect(page.getByRole("progressbar", { name: /Loading the next page/ })).toBeVisible({ timeout: 1000 });
  await expect(page).toHaveURL(/\/employees/, { timeout: 15_000 });
  await expect(page.getByRole("progressbar")).toHaveCount(0, { timeout: 5000 });
});

test("the header numbers update on any page without reloading it", async ({ page }) => {
  await signIn(page, "emp");
  const user = await db.user.findUniqueOrThrow({ where: { email: mail("emp") } });
  await page.goto("/dtr");
  await expect(page.getByRole("link", { name: "Notifications", exact: true })).toBeVisible();
  const loads: string[] = [];
  page.on("request", (r) => { if (r.url().includes("_rsc=") && !r.headers()["next-router-prefetch"]) loads.push(r.url()); });
  await db.notification.create({ data: { organizationId: user.organizationId, userId: user.id, title: "Speed check" } });
  await expect(page.getByRole("link", { name: /Notifications, 1 unread/ })).toBeVisible({ timeout: 30_000 });
  expect(loads, "the bell must update from the small badge check, not by re-rendering the whole page").toEqual([]);
});

test("payroll: a person's day-by-day log is fetched only when their row is opened", async ({ page }) => {
  await signIn(page, "hr");
  await page.goto("/payroll"); // the pay periods are created on this first visit
  // The panel shows the next unpaid cut-off: give Ella a worked day inside it.
  const today = dayKey(new Date(), "Asia/Manila");
  const periods = await db.payrollPeriod.findMany({ where: { organizationId: ids.org, kind: "REGULAR" }, orderBy: { payDate: "asc" } });
  const shown = periods.find((p) => p.payDate.toISOString().slice(0, 10) >= today) ?? periods[periods.length - 1];
  const day = shown.startDate.toISOString().slice(0, 10);
  const at = (hm: string) => new Date(`${day}T${hm}:00+08:00`);
  await db.timeEvent.create({ data: { organizationId: ids.org, employeeId: ids.ella, type: "IN", stampTypeId: ids.tin, at: at("08:00"), gpsStatus: "OK" } });
  await db.timeEvent.create({ data: { organizationId: ids.org, employeeId: ids.ella, type: "OUT", stampTypeId: ids.tout, at: at("17:00"), gpsStatus: "OK" } });
  await page.goto("/payroll");
  const row = page.locator("li", { has: page.locator("summary", { hasText: "Speed, Ella" }) }).first();
  await expect(row).toBeVisible();
  const before = await page.content();
  expect(before, "closed rows must not carry their time stamps").not.toContain(" paid · ");
  await row.locator("summary").click();
  await expect(row.getByText(/paid ·/).first()).toBeVisible({ timeout: 15_000 });
});
