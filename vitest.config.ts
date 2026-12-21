import { defineConfig } from "vitest/config";
import path from "node:path";

export default defineConfig({
  // Lets .ts tests render .tsx components (react-dom/server), e.g. the loading placeholders.
  oxc: { jsx: { runtime: "automatic" } },
  resolve: { alias: { "@": path.resolve(__dirname, "src") } },
  test: { environment: "node", include: ["src/**/*.test.ts", "supabase/tests/**/*.test.ts", "scripts/**/*.test.ts"], testTimeout: 20_000 },
});
