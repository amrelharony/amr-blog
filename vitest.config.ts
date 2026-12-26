import path from "node:path";
import { defineConfig } from "vitest/config";

// Run library and script tests in Node with mocked external services.
export default defineConfig({
  resolve: {
    // Mirrors tsconfig.json's `"@/*": ["./*"]`.
    alias: { "@": path.resolve(__dirname) },
  },
  test: {
    environment: "node",
    include: ["lib/**/*.test.ts", "scripts/**/*.test.mjs"],
    coverage: {
      provider: "v8",
      // Vitest 4 removed coverage.all — an explicit include is what makes
      // UNtested lib files show up in the report at 0%.
      include: ["lib/**/*.ts"],
      exclude: ["lib/**/*.test.ts"],
      reporter: ["text", "lcov"],
    },
  },
});
