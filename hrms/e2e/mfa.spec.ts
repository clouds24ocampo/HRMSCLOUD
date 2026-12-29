import bcrypt from "bcryptjs";
import { expect, test } from "@playwright/test";
import { db } from "../src/lib/db-client";
import { ROLES } from "../src/lib/roles";
import { totpCode } from "../src/lib/totp";
import { wipeOrgs } from "./helpers";

// The real authenticator step: set up, wrong code, right code, backup codes, and the next sign-in asks again.
const stamp = `mfa${Date.now()}`;
const email = `sa-${stamp}@example.test`;
const pw = "correct-horse-battery";

test.beforeAll(async () => {
  const role = await db.role.findUniqueOrThrow({ where: { key: ROLES.SUPER_ADMIN } });
  const org = await db.organization.create({ data: { name: `Mfa ${stamp}`, categoryKey: "bpo-it", industryKey: "bpo", sizeKey: "small" } });
  await db.user.create({ data: { organizationId: org.id, email, name: "Mia Admin", passwordHash: await bcrypt.hash(pw, 4), roleId: role.id } });
});
test.afterAll(async () => {
  await wipeOrgs(stamp);
  await db.$disconnect();
});

test("an administrator sets up the authenticator and needs it at every sign-in", async ({ page }) => {
  const signIn = async () => {
    await page.goto("/login");
    await page.getByLabel("Email").fill(email);
    await page.getByLabel("Password").fill(pw);
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page).toHaveURL(/\/mfa$/);
  };
  await signIn();
  await page.goto("/employees"); // nothing opens before the code
  await expect(page).toHaveURL(/\/mfa$/);
  const secret = (await page.locator("p.font-mono").innerText()).trim();
  const right = totpCode(secret);
  await page.getByLabel("6-digit code").fill(right === "000000" ? "111111" : "000000");
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByText("That code is not right.")).toBeVisible();
  const used = totpCode(secret);
  await page.getByLabel("6-digit code").fill(used);
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByRole("heading", { name: "Save these backup codes" })).toBeVisible();
  await page.getByRole("link", { name: "Continue" }).click();
  await expect(page).toHaveURL(/\/dashboard$/);

  await page.context().clearCookies();
  await signIn();
  await page.getByLabel("6-digit code").fill(used);
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByText("already used")).toBeVisible();
  await page.getByLabel("6-digit code").fill(totpCode(secret, Date.now() + 30_000)); // the next code; one step early is accepted
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
});
