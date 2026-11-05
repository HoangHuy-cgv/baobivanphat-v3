import type { Env } from "../src/modules/platform/public.ts";
import { createApp, type ModuleRoutes } from "./app.ts";

const discovered = Object.entries(
  import.meta.glob<ModuleRoutes>("../src/modules/*/routes.ts", { eager: true }),
)
  .sort(([left], [right]) => left.localeCompare(right))
  .map(([, module]) => module);

export default createApp(discovered) satisfies ExportedHandler<Env>;
