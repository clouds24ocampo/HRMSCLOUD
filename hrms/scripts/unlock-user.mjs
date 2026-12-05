// Opens an account locked by too many wrong passwords, for when no administrator can sign in to do it.
//   node scripts/unlock-user.mjs someone@example.com
// On the server:  docker compose -f docker-compose.prod.yml --env-file .env.production exec app node scripts/unlock-user.mjs someone@example.com
import pg from "pg";

const email = process.argv[2];
if (!email) {
  console.error("Usage: node scripts/unlock-user.mjs <email>");
  process.exit(1);
}
const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
await client.connect();
const r = await client.query(
  `UPDATE "User" SET "failedLogins" = 0, "lockLevel" = 0, "lockedUntil" = NULL, "lockedAt" = NULL WHERE lower(email) = lower($1)`,
  [email],
);
await client.end();
console.log(r.rowCount ? `Unlocked ${email}.` : `No account with the email ${email}.`);
process.exit(r.rowCount ? 0 : 1);
