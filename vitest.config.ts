import { defineConfig } from "vitest/config";

// Keep separate from vite.config.ts (which sets root to src/presentation/web/client)
// so Vitest discovers tests from the repository root.
export default defineConfig(({ mode }) => {
  if (mode === "pg") {
    return {
      test: {
        include: ["tests/integration/postgres/**/*.test.ts"],
        fileParallelism: false,
        testTimeout: 30_000,
      },
    };
  }

  return {
    test: {
      isolate: false,
      fsModuleCache: true,
      exclude: ["**/node_modules/**", "**/dist/**", "tests/integration/postgres/**"],
      coverage: {
        provider: "v8",
        reporter: ["text", "lcov"],
        include: ["src/**/*.ts"],
        exclude: ["src/index.ts", "src/data/postgres/**"],
      },
    },
  };
});
