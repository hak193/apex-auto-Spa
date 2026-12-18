import { defineConfig } from "@playwright/test";
export default defineConfig({
  testMatch: "**/*.spec.ts",
  workers: 1,
  use: {
    baseURL: "http://127.0.0.1:3457",
    launchOptions: {
      executablePath: process.env.CHROME_BIN,
      args: process.env.CHROME_BIN
        ? ["--no-zygote", "--single-process", "--disable-gpu"]
        : [],
    },
  },
  webServer: {
    command: "npm start -- -H 127.0.0.1 -p 3457",
    url: "http://127.0.0.1:3457",
    env: {
      SUPABASE_URL: "http://127.0.0.1:3599",
      SUPABASE_PUBLISHABLE_KEY: "sb_publishable_test",
    },
  },
});
