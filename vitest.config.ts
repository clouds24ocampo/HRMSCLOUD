import path from "node:path";
import { fileURLToPath } from "node:url";
import fs from "node:fs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Load hrms/.env so all database and app tests receive proper environment variables
const envPath = path.resolve(__dirname, "hrms/.env");
if (fs.existsSync(envPath)) {
  const content = fs.readFileSync(envPath, "utf-8");
  for (const line of content.split("\n")) {
    const trimmed = line.trim();
    if (trimmed && !trimmed.startsWith("#")) {
      const idx = trimmed.indexOf("=");
      if (idx > 0) {
        const key = trimmed.slice(0, idx).trim();
        const val = trimmed.slice(idx + 1).trim().replace(/^["']|["']$/g, "");
        if (!process.env[key]) {
          process.env[key] = val;
        }
      }
    }
  }
}

const vitestConfig = {
  cacheDir: path.resolve(__dirname, "hrms/node_modules/.vite"),
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "hrms/src"),
    },
  },
  test: {
    isolate: false,
    include: ["hrms/src/**/*.test.ts"],
    exclude: [
      "**/node_modules/**",
      "**/backups/**",
      "**/worksync-kit/**",
      "hrms/e2e/**",
    ],
  },
};

export default vitestConfig;
