# v2 employee import report

Date: 2026-11-03

Source: `C:\Workspace\repos\work\baobivanphat-v2\work\import-master.sql`, employee rows
439-473. Read-only: no data was written to v2 or v3.

Total: **35 employees**.

## Role mapping

```text
v2 role            count  v3 role
worker             18     technician
Admin              1      director
technician         5      technician
sales              5      sales
accountant         4      accountant
workshop_manager   1      workshop_manager
director           1      director
TOTAL              35
```

## Resulting v3 role counts

| v3 role | Count |
| :--- | ---: |
| `technician` | 23 |
| `director` | 2 |
| `sales` | 5 |
| `accountant` | 4 |
| `workshop_manager` | 1 |
| `warehouse` | 0 |
| **Total** | **35** |

## short_name

All 35 rows have a non-empty v2 `short_name`, so **0 rows need a derived `short_name`**.

There are 33 distinct values. The duplicates are `DieuNguyen` (NV-00002, NV-00031) and
`AnhNguyen` (NV-00011, NV-00012). v3 does not require `short_name` to be unique.
