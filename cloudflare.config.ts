import { bindings, defineConfig } from "cf/config";

import * as entrypoint from "./api/index.ts" with { type: "cf-worker" };

export default defineConfig(({ mode }) => {
  const production = mode === "production";
  const devOrigin = process.env.E2E_BASE_URL ?? "http://localhost:5173";
  const origin = production ? "https://app.vanphat.io.vn" : devOrigin;

  return {
    worker: {
      name: "baobivanphat-v3",
      compatibilityDate: "2026-11-01",
      entrypoint,
      ...(production ? { domains: ["app.vanphat.io.vn"] } : {}),
      assets: {
        notFoundHandling: "single-page-application",
        runWorkerFirst: ["/api/*"],
      },
      env: {
        DB: bindings.d1({ name: "baobivanphat-v3" }),
        MEDIA: bindings.r2({ name: "baobivanphat-v3-media" }),
        BETTER_AUTH_URL: bindings.text(origin),
        BETTER_AUTH_SECRET: bindings.secret(),
        DEV_SEED_KEY: production ? undefined : bindings.secret(),
        DEV_AUTH_BYPASS: production ? undefined : bindings.text("1"),
      },
    },
  };
});
