# Open work

One row per item. The middle column is the fact that makes it open, with a number. Delete a row when
its proof lands; do not mark a row done.

| Item | Open because | Proof it closed |
| :--- | :--- | :--- |
| Phone viewport in the verification harness | `scripts/control-v3.mjs` renders 1280x720 only. Warehouse, technician, and worker are phone roles at 390x844 | one `snapshot` artifact per phone role at 390x844 |
| Five screens have no route | `src/modules/access/views/screens.ts` maps 3 of 7 screens. `me`, `purchase`, `production`, `money`, and a real `inventory` do not exist | one route per screen, one feature file per flow, one spec per flow |
| Numbered acceptance rows are orphaned | spec titles cite rows 23, 47, 48, 49a-62, and 63 from `docs/business/example-routes.md` section 7, and that file no longer exists | restore the file, or drop the row numbers from the spec titles |
| Screen contracts | decision `v3-list-drawer-contract-2026-11-06` names `docs/designs/ui-list-drawer-contract.md` and the file does not exist | the file, plus one answer for every open question in `docs/designs/screen-interview.md` |
