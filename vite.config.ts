import { cloudflare } from "@cloudflare/vite-plugin";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

import { buildStylesheets } from "./scripts/build-stylesheets.mjs";

export default defineConfig({
  plugins: [
    react(),
    buildStylesheets(),
    cloudflare({
      inspectorPort: false,
      persistState:
        process.env.CF_STATE_DIR !== undefined && process.env.CF_STATE_DIR !== ""
          ? { path: process.env.CF_STATE_DIR }
          : true,
    }),
  ],
  server: {
    watch: {
      ignored: [
        "**/.*.tmpdir/**",
        "**/.*.tmpdir",
        "**/.audit/**",
        "**/.audit",
      ],
    },
  },
});
