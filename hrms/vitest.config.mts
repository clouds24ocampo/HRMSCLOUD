import "dotenv/config";
import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";

export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  test: {
    isolate: false,
    setupFiles: ["next/dist/server/node-environment-baseline"], // the AsyncLocalStorage global Next.js expects
    include: ["src/**/*.test.ts"],
    exclude: ["**/node_modules/**", "e2e/**", "**/e2e/**", "backups/**"],
  },
});
