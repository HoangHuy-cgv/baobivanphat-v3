import { bindings, defineConfig } from "cf/config";

import * as entrypoint from "./api/index.ts" with { type: "cf-worker" };

export default defineConfig({
  worker: {
    name: "baobivanphat-v3",
    compatibilityDate: "2026-11-01",
    entrypoint,
    assets: {
      notFoundHandling: "single-page-application",
      runWorkerFirst: ["/api/*"],
    },
    env: {
      DB: bindings.d1({ name: "baobivanphat-v3" }),
      BETTER_AUTH_URL: bindings.text("http://localhost:5173"),
      BETTER_AUTH_SECRET: bindings.secret(),
      DEV_SEED_KEY: bindings.secret(),
    },
  },
});
