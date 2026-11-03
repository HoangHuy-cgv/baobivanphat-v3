# Employee exclusions, round 2, production

Date: 2026-11-03

Target: production D1 `baobivanphat-v3`, id `54cacc79-0358-4364-9e1e-b4cadcfa0be0`.

Action: remove six employees, keep one, change its role. Instructed by the operator after a read-only
comparison of the 2026 staff list against production.

## Why

`DANH SACH NHAN VIEN NAM 2026.xlsx` holds 22 people with phone numbers. Six production employees with a
placeholder phone are absent from that file, and the operator confirmed they are not kept.

## Removed

```text
NV-00028  Võ Văn Chung         de3885bf-d379-4b36-958c-4946eaa16b9d
NV-00029  Nguyễn Ngọc Linh Tâm ebecc917-58df-45c4-a221-8a12ea63d981
NV-00030  Hồ Ngọc Sương        e7c23e73-6598-4e87-b26c-a32e30ec80ff
NV-00032  Phan Khánh Cương     f83de2fe-6928-45ad-8592-9d4b6cd8185e
NV-00033  Phạm Trung Hiếu      62775230-c3d1-40f5-a9a8-6c18c0bff08c
NV-00034  Phạm Thị Mai Thanh   1a75c282-a8ba-4c02-ad73-fb515a139885
```

## Kept

`NV-00035 Hoàng Kim`, role changed from `technician` to `warehouse`. `use_app` stays 0 and the phone stays
the placeholder `NV-00035`, because the operator has not supplied a number yet, so she cannot sign in.

## State after

```text
employee rows   27
user rows       27
account rows    27
session rows     0
sign_in_attempt  5   (retained as the audit trail)
rows left for the six codes        0
user rows left for the six ids     0
role counts: technician 14, sales 5, accountant 4, director 2, workshop_manager 1, warehouse 1
```

## Correction made during the run

The first statement batch deleted `employee` before the dependent deletes resolved their subquery, so the
subquery returned nothing and only six rows went. The three auth tables were then deleted by explicit user
id, which the state above confirms. The mistake spent no data and is recorded here rather than hidden.

## Guard

`scripts/import-v2-employees.mjs` now excludes all eight removed codes, so a rerun cannot recreate any of
them. Decision row: `v3-employee-exclusions-round-2-2026-11-03`.

## Not verified

No sign-in probe was run for the six removed numbers after the delete. The absence checks above prove the
rows are gone, not that the phones are refused. Earlier probes of the same shape returned 401.
