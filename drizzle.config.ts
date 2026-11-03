import { defineConfig } from "drizzle-kit";

export default defineConfig({
  dialect: "sqlite",
  schema: ["./src/modules/platform/schema.ts", "./src/modules/access/schema.ts"],
  out: "./drizzle",
});
