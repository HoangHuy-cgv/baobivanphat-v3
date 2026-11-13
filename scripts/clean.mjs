import { rmSync } from "node:fs";
import path from "node:path";

import { TARGETS } from "./clean-targets.mjs";

const root = path.resolve(import.meta.dirname, "..");

for (const rel of TARGETS) {
  rmSync(path.join(root, rel), { recursive: true, force: true });
}

console.log(`clean: removed ${TARGETS.join(", ")} (missing entries skipped)`);
