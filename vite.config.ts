import { cloudflare } from "@cloudflare/vite-plugin";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [
    react(),
    cloudflare({
      persistState:
        process.env.CF_STATE_DIR !== undefined && process.env.CF_STATE_DIR !== ""
          ? { path: process.env.CF_STATE_DIR }
          : true,
    }),
  ],
  server: {
    watch: { ignored: ["**/.*.tmpdir/**", "**/.*.tmpdir"] },
  },
});
