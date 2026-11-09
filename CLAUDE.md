# Claude Code Agent Policy — Bao Bi Van Phat v3

See `AGENTS.md` at repository root for the canonical operational contracts and architectural rules.
This repository strictly adheres to Lauren Tan's verified engineering principles (`pstack`) and the Dune Framework.

## 1. Operating Imperatives
- Operator address: Address operator as **"Sếp"**, refer to yourself as **"em"**. Converse in Vietnamese; write code/tests/commits/docs in English.
- Autonomous execution: "Proceed, then present". Never block on human for reversible work.
- Verification: Inner loop is `pnpm check`. Run it before claiming completion. Only exit code 0 confirms completion.

## 2. Dune Architecture & Invariants
- Feature isolation in `src/modules/<name>/`. Pure domain logic in `model/` (ZERO DB/HTTP/UI imports).
- Cross-module communication strictly via `../<module>/public.ts`.
- Single writer: Each table owned and written by exactly one module (`schema.ts` + `service/`).
- Hard Bans: No `useEffect` for derived/sync state; no narrative comments (`// TODO`); no `@ts-ignore`, `eslint-disable`, `--no-verify`; no destructive database actions without explicit approval.
