# Open work

One row per item. The middle column is the fact that makes it open, with a number. Delete a row when
its proof lands; do not mark a row done.

| Item | Open because | Proof it closed |
| :--- | :--- | :--- |
| Phone viewport in the verification harness | `scripts/control-v3.mjs` renders 1280x720 only. Warehouse, technician, and worker are phone roles at 390x844 | one `snapshot` artifact per phone role at 390x844 |
| Frontend UI rebuild (Stages 1-3) | `platform`, `access`, `catalog`, and `sales` views predate `docs/designs/ui-list-drawer-contract.md` and lack responsive 390px shell, conditional product fields, and the 4-row sales tax table | Stages 1-3 Done predicates in `docs/designs/frontend-feature-map.md` pass with PNG + E2E proof |
| Five screens have no route | `src/modules/access/views/screens.ts` maps 3 of 7 screens (`inventory` is a placeholder). `me`, `purchase`, `production`, `money`, and a real `inventory` do not exist | Stages 4-8 in `docs/designs/frontend-feature-map.md`: one route per screen, one feature file per flow, one spec per flow |
