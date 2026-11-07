# Workspace Agents Contract (Minimalist Edition)

Follow [`src/modules/AGENTS.md`](src/modules/AGENTS.md) for stack, UI-first delivery, and module layout.

## 1. Core Principles (Musk Algorithm)

1. **Question & Delete First**: Build for the real factory scale (1–10 orders/day, 5–10 users). Never invent edge-case branches, multi-tier state machines, or secondary approvals that `docs/business/` does not require.
2. **UI-First, Thin Backend**: Deliver working screens (List + Drawer) backed by direct Drizzle D1 queries and Hono routes. Do not build speculative backend abstractions.
3. **Identifiers English, UI Vietnamese**: Code identifiers stay English; UI labels stay Vietnamese (`docs/business/glossary.md`).
4. **Report Business Outcomes**: Report passed checks, refusal cases verified, and screen URLs; never dump raw stack traces or unverified claims.

## 2. Clarification Gate

1. Search `docs/business/`, `docs/decisions.tsv`, and the code before asking.
2. Ask **only** when a real business rule is missing or contradictory (who acts, what happens to money or stock, what refusal the user sees). Decide schema, file layout, and API shape yourself.
3. Batch questions into one turn with 2–4 concrete situation options and mark `(Recommended)` on the simplest safe option.

## 3. Verification

1. Run `pnpm check` (`cf workers types`, `tsc --noEmit`, `eslint`, `vitest`) after code edits.
2. Run `pnpm test:e2e` when changing user-facing screens or critical workflows.
3. Stage explicit file paths (`git add -- <path>...`); never run `git add -A` or `git add .`.
