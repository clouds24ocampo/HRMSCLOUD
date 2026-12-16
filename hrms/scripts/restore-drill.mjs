// Proves a database dump can be restored. Uses a throwaway database and deletes it.
import { execFileSync } from "node:child_process";
import "dotenv/config";

const user = process.env.DB_USER;
const db = process.env.DB_NAME;
if (!user || !db) {
  console.error("DB_USER and DB_NAME must be set");
  process.exit(1);
}

const run = (args, quiet = false) => {
  const out = execFileSync("docker", ["exec", "hrms-db-1", ...args], {
    encoding: "utf8",
    stdio: quiet ? ["ignore", "ignore", "pipe"] : ["ignore", "pipe", "pipe"],
  });
  return (out ?? "").trim();
};

const psql = (database, sql) => run(["psql", "-U", user, "-d", database, "-tAc", sql]);

run(["pg_dump", "-U", user, "-d", db, "-f", "/tmp/hrms-drill.sql"], true);
psql("postgres", "DROP DATABASE IF EXISTS hrms_restore_drill");
psql("postgres", "CREATE DATABASE hrms_restore_drill");
run(["psql", "-U", user, "-d", "hrms_restore_drill", "-v", "ON_ERROR_STOP=1", "-f", "/tmp/hrms-drill.sql"], true);
const live = psql(db, 'SELECT count(*) FROM "User"');
const restored = psql("hrms_restore_drill", 'SELECT count(*) FROM "User"');
psql("postgres", "DROP DATABASE IF EXISTS hrms_restore_drill");
run(["rm", "-f", "/tmp/hrms-drill.sql"], true);
if (live !== restored) {
  console.error(`restore drill failed: live ${live} restored ${restored}`);
  process.exit(1);
}
console.log(`restore drill ok: ${live} accounts`);
