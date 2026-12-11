import { existsSync, readdirSync, statSync } from "node:fs";
import path from "node:path";

// Doc-size budgets keep the index, the verify skill, and the feature map
// scannable: prose grows into pointers, not restated mechanisms.
// Run: node scripts/check-doc-budget.mjs [repo-root].
// Limits recalibrated after PR-A (#453, b7f10052) shrank the verify skill
// from 19346 B to 16668 B: 17408 B (17 KiB) locks that shrink instead of
// re-allowing the pre-A size. AGENTS.md (7158 B post-A vs 7156 B pre-A) and
// the features aggregate (72367 B, unchanged by PR-A) kept their limits.

const root = path.resolve(
  process.argv[2] ?? path.join(import.meta.dirname, ".."),
);

const AGENTS_LIMIT = 8192;
const VERIFY_SKILL_LIMIT = 17408;
const FEATURES_LIMIT = 80000;
const FEATURES_EXCLUDED = new Set(["glossary.md", "flow.md"]);

const failures = [];
const sizes = {};

function checkFile(rel, limit, label) {
  const abs = path.join(root, rel);
  if (!existsSync(abs)) {
    failures.push(`${rel}: missing (budget ${limit} B)`);
    sizes[label] = 0;
    return 0;
  }
  const size = statSync(abs).size;
  sizes[label] = size;
  if (size > limit)
    failures.push(
      `${rel}: ${size} B exceeds ${limit} B budget; shrink prose to pointers`,
    );
  return size;
}

checkFile("AGENTS.md", AGENTS_LIMIT, "agents");
checkFile(
  ".agents/skills/verify-baobivanphat-v3/SKILL.md",
  VERIFY_SKILL_LIMIT,
  "verifySkill",
);

const featuresDir = path.join(
  root,
  ".agents",
  "skills",
  "verify-baobivanphat-v3",
  "features",
);
let featuresFiles = [];
let featuresSize = 0;
if (!existsSync(featuresDir)) {
  failures.push(
    `.agents/skills/verify-baobivanphat-v3/features/: missing (aggregate budget ${FEATURES_LIMIT} B)`,
  );
} else {
  featuresFiles = readdirSync(featuresDir)
    .filter((entry) => entry.endsWith(".md") && !FEATURES_EXCLUDED.has(entry))
    .sort();
  featuresSize = featuresFiles.reduce(
    (sum, entry) => sum + statSync(path.join(featuresDir, entry)).size,
    0,
  );
  sizes.features = featuresSize;
  if (featuresSize > FEATURES_LIMIT)
    failures.push(
      `.agents/skills/verify-baobivanphat-v3/features/: ${featuresSize} B aggregate exceeds ${FEATURES_LIMIT} B budget (${featuresFiles.length} files, excl. glossary/flow); shrink prose to pointers`,
    );
}

if (failures.length > 0) {
  console.error(`doc-budget: ${failures.length} broken`);
  for (const failure of failures) console.error(`  ${failure}`);
  process.exit(1);
}

console.log(
  `doc-budget: AGENTS.md ${sizes.agents}/${AGENTS_LIMIT} B, verify SKILL ${sizes.verifySkill}/${VERIFY_SKILL_LIMIT} B, features aggregate ${featuresSize}/${FEATURES_LIMIT} B (${featuresFiles.length} files, excl. glossary/flow)`,
);
