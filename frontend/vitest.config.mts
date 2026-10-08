import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";
export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
    env: {
      NEXT_PUBLIC_API_URL: "http://localhost:3001/api/v1",
      NEXT_PUBLIC_USE_MOCK_AUTH: "true",
      NEXT_PUBLIC_USE_MOCK_REGISTRATION: "true",
    },
  },
});
