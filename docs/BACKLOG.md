# Backlog

Open work only. Done work lives in git. Section 2 holds every question still waiting on the operator.

## 1. Agent work (no operator answer)

| # | Item | Why it is here |
| :--- | :--- | :--- |
| B8 | Remove the `useEffect` in `CatalogPage.tsx` | `src/modules/AGENTS.md` F1 forbids it, and `check-boundaries` does not catch it, so the gate stays green while the rule is broken. The effect closes a create drawer when `actionData` reports success. The replacement is a per-drawer token sent with the form and echoed by the action, so the drawer's open state is derived instead of synchronised. Held until B7 is green, because the create flows have no other proof. |

## 2. Needs the operator

| # | Item | Why it is here |
| :--- | :--- | :--- |
| B5 | Run the v2 data migration | The map is written: [v2-to-v3.md](migration/v2-to-v3.md) and `v2-columns.tsv`. Running it needs read access to the v2 database. The mapping script must be rewritten against the partner shape first, because the customer and supplier masters became one `partner` record |

## 3. Phase 2, decide before money and inventory land

| # | Item | Blocking question |
| :--- | :--- | :--- |
| M1 | Blowing machine as an accounting unit | Decided, rules codified in [unit.md](business/unit.md). Remaining work: build the `unit` column into `money` and `inventory` migrations, and build month-end settlement. |
