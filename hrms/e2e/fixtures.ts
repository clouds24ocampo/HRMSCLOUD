import { createHash } from "node:crypto";
import { test as base, type Browser, type BrowserContext, type Page } from "@playwright/test";
import { db } from "../src/lib/db-client";

export { expect, type Page } from "@playwright/test";

// Admin and payroll sign-ins stop at the authenticator page. These specs are about what comes after it, so each time a page lands
// there its session is marked as verified in the test database. The app has no bypass; mfa.spec.ts tests the real thing.
async function passMfa(page: Page) {
  const token = (await page.context().cookies()).find((c) => c.name === "PHPSESSID")?.value;
  if (!token) return;
  await db.session.updateMany({ where: { tokenHash: createHash("sha256").update(token).digest("hex") }, data: { mfaVerified: true } });
  await page.goto("/dashboard");
}

export const test = base.extend<object, { mfaBrowser: Browser }>({
  // Every page of every context comes from this browser, including the ones specs open by hand.
  mfaBrowser: [async ({ browser }, use) => {
    const open = browser.newContext.bind(browser);
    browser.newContext = async (...args): Promise<BrowserContext> => {
      const context = await open(...args);
      context.on("page", (page) => page.on("framenavigated", (frame) => {
        if (frame === page.mainFrame() && new URL(frame.url()).pathname === "/mfa") void passMfa(page).catch(() => {}); // the test may already be over
      }));
      return context;
    };
    await use(browser);
    browser.newContext = open;
  }, { scope: "worker", auto: true }],
});
