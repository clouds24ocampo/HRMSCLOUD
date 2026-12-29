// Takes the pictures used by /how-it-works and the presentation, from the fictional demo company only.
// With the app running on port 3300, from hrms/:
//   npm run demo:seed && node scripts/capture-tour.mjs   (npm run demo:remove deletes the demo company)
// Also reports any page that scrolls sideways on a phone (320 and 390 px wide).
import "dotenv/config";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { chromium } from "@playwright/test";
import pg from "pg";

const BASE = process.env.TOUR_URL ?? "http://localhost:3300";
const steps = JSON.parse(readFileSync("src/app/how-it-works/tour.json", "utf8")).flatMap((c) => c.steps);
mkdirSync("public/tour", { recursive: true });

const db = new pg.Client({ connectionString: process.env.DATABASE_URL });
await db.connect();
const made = [];
// A short-lived session for a demo account, so authenticator codes are not needed for the pictures.
async function sessionFor(name) {
  const u = await db.query('select id from "User" where email = $1', [`${name}@demo.test`]);
  if (!u.rows.length) throw new Error(`No demo account ${name}. Run: npm run demo:seed`);
  const token = randomBytes(32).toString("base64url");
  const id = randomUUID();
  await db.query('insert into "Session" (id, "tokenHash", "userId", "expiresAt", "mfaVerified", "updatedAt") values ($1, $2, $3, now() + interval \'1 hour\', true, now())', [id, createHash("sha256").update(token).digest("hex"), u.rows[0].id]);
  made.push(id);
  return token;
}

const HIDE = ".theme-float, nextjs-portal, [class*='fixed'][class*='bottom-'][class*='right-']:not(nav) { display: none !important; }";
const browser = await chromium.launch();
const views = {
  desktop: { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1.25 },
  phone: { viewport: { width: 390, height: 780 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
};
const spots = {};
const problems = [];
try {
  const tokens = {};
  for (const s of steps) if (s.as && !tokens[s.as]) tokens[s.as] = await sessionFor(s.as);
  for (const [view, options] of Object.entries(views)) {
    for (const s of steps) {
      const context = await browser.newContext(options);
      await context.addInitScript(() => localStorage.setItem("hrms-install-dismissed", "1"));
      if (s.as) await context.addCookies([{ name: "PHPSESSID", value: tokens[s.as], url: BASE }]);
      const page = await context.newPage();
      const res = await page.goto(BASE + s.path, { waitUntil: "load", timeout: 90_000 });
      await page.waitForLoadState("networkidle", { timeout: 6000 }).catch(() => {});
      await page.addStyleTag({ content: HIDE });
      await page.waitForTimeout(500);
      const at = new URL(page.url()).pathname;
      if (!res?.ok() || (s.as && at === "/login")) problems.push(`${view} ${s.path}: got ${res?.status()} at ${at}`);
      const box = await page.locator(s.target).first().boundingBox().catch(() => null);
      const { width, height } = options.viewport;
      // Only point at things that are inside the picture; otherwise the tour shows no pointer.
      if (box && box.y >= 0 && box.y + box.height / 2 < height && box.x + box.width / 2 < width) {
        (spots[s.id] ??= {})[view] = { x: +(((box.x + box.width / 2) / width) * 100).toFixed(2), y: +(((box.y + box.height / 2) / height) * 100).toFixed(2) };
      }
      await page.screenshot({ path: `public/tour/${s.id}-${view}.jpg`, type: "jpeg", quality: 72 });
      if (view === "phone") {
        for (const w of [390, 320]) {
          await page.setViewportSize({ width: w, height: 780 });
          await page.waitForTimeout(200);
          const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
          if (over > 1) problems.push(`sideways scroll ${s.path} at ${w}px: ${over}px`);
        }
      }
      await context.close();
      process.stdout.write(".");
    }
  }
  writeFileSync("src/app/how-it-works/hotspots.json", JSON.stringify(spots, null, 1) + "\n");
} finally {
  await browser.close();
  if (made.length) await db.query('delete from "Session" where id = any($1)', [made]);
  await db.end();
}
console.log(`\n${steps.length} screens captured`);
console.log(problems.length ? problems.join("\n") : "No page problems, no sideways scroll on phones.");
