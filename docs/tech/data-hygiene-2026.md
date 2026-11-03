# Data hygiene, state at 2026-11-02

Proposal for the operator, written against the free-tier numbers in
[cloudflare-2026.md](cloudflare-2026.md#free-tier-the-numbers-that-decide-the-stack). **Not a decision.** It
answers one question: what keeps this app inside the free plan for three years without deleting a posted
document.

Every number marked `[suy ra]` is arithmetic on the stated volume, not a measurement.

## 1. Where the space actually goes

| Data | Volume assumption | Size per year | Wall |
| :--- | :--- | :--- | :--- |
| Stock ledger, change log, money | 500 rows/day at 250 B `[suy ra]` | ~45 MB | 500 MB lasts ~10 years |
| Proof photos | 20 deliveries/day at 3.5 MB, kept 60 days `[suy ra]` | ~4.2 GB steady state | ~42 % of the 10 GB R2 budget |
| Design files | 2 new designs/week at 80 MB, kept 2 years `[suy ra]` | ~8.3 GB | 2 years ≈ 16 GB, **over budget** |

So the database is not the problem. Photos and design files are. Compress the photo, never the design file,
and measure the design-file size in the first month before trusting the 80 MB guess.

## 2. Compression levels

| Asset | Rule | Why |
| :--- | :--- | :--- |
| Proof photo, scrap photo | Long edge 1600 px, WebP q72, target ≤ 400 KB, resized **on the phone before upload** | Evidence that goods left; 1600 px is enough to read a carton and a signature |
| Fallback when the phone has no WebP encoder | JPEG q75, same 1600 px | Same budget |
| Thumbnail in a list | 480 px, q70, made once at upload | A list never loads the full image |
| Design file | **Never recompressed**, stored byte for byte; deduplicated by SHA-256 | A print file is the customer's artwork; a lossy pass is a defect |
| PDF export of a voucher | Generated on demand, not stored | Nothing to keep |

Do not resize inside a Worker. Image work costs far more than the 10 ms free CPU budget, and the phone is
idle while it uploads.

## 3. Indexes

One index per query the screens actually run, not one per column. SQLite reads a table index as a range
scan; an unused index only slows writes.

| Table | Index | Query it serves |
| :--- | :--- | :--- |
| `stock_ledger_entry` | `(item_id, place, posted_at)` | on-hand and movement history per item |
| `stock_ledger_entry` | `(ref_kind, ref_id)` | drill down from a document |
| `stock_ledger_entry` | `(posted_at)` | period report |
| `sales_order` | `(state, created_at)` | open order list, receivables |
| `sales_order` | `(customer_id, created_at)` | customer history |
| `sales_order_line` | `(order_id)` | order detail |
| `receipt` | `(purchase_order_id, state)` | purchase order status |
| `delivery` | `(state, delivered_at)` | delivery list and aging |
| `delivery_line` | `(delivery_id, order_line_id)` | delivered quantity per line |
| `job_card` | `(state, step)` | the phone queue, own step only |
| `job_card` | `(work_order_id)` | work order detail |
| `cash_voucher` | `(kind, voucher_date)` | money in and out by period |
| `wallet_allocation` | `(order_id)`, `(voucher_id)` | order paid, voucher detail |
| `change_log` | `(entity, entity_id, at)` | document history |
| `print_job_line` | `(job_id)`, `(order_line_id)` | print outstanding |

Every report query ships with the `EXPLAIN QUERY PLAN` output in its test. A plan that says `SCAN` on a table
above 10 000 rows is a failing test, not a note.

## 4. Monthly, one Cron job

Runs on the first day at 02:00, writes to `ops_check`, and fails loudly on the first mismatch.

1. **Balance check.** Rebuild `stock_balance` from `stock_ledger_entry` for every item and place, compare
   with the cached row. A non-zero difference means a writer bypassed the ledger; stop and report.
2. **Growth check.** Record `COUNT(*)` per large table. Row counts need no vendor-specific pragma.
3. **Month snapshot.** Write the month's report rows to R2 under `reports/YYYY-MM/`. The snapshot is
   immutable and independent of D1.
4. **Retention check.** Assert that no photo object is older than 60 days. The R2 lifecycle rule deletes;
   the job only proves it ran.

The monthly job creates no index and deletes no document.

## 5. Quarterly, thirty minutes by hand

1. **Index review.** Take the slowest queries from Workers Logs, compare with §3, add or drop one index at a
   time, and re-run the `EXPLAIN QUERY PLAN` test.
2. **Size review.** D1 bytes, R2 GB-month, rows read and written per day, against the warning line below.
3. **Restore drill.** Use D1 Time Travel to restore a seven-day-old copy into a scratch database and run
   [example-order.md](../business/example-order.md) against it. A backup that has not been restored is not a
   backup.
4. **Compression spot-check.** Ten random photos at or below 400 KB; one design file compared byte for byte
   with its original.

| Budget | Free limit | Warning line | Action at the line |
| :--- | :--- | :--- | :--- |
| D1 storage | 500 MB per database | 350 MB | export closed-year documents to R2, keep the rows |
| D1 rows written | 100 000/day | 50 000/day | batch the writer, drop per-line loops |
| D1 rows read | 5 000 000/day | 2 000 000/day | add the index, or read a monthly rollup |
| R2 storage | 10 GB-month | 8 GB | tighten design-file retention, never photos |
| Workers CPU | 10 ms per request | — | keep every API endpoint under 5 ms and measure it |

## 6. What not to do

- **No hard delete of a posted document.** [money.md §9](../business/money.md#9-accounting-readiness) keeps the books reproducible; an archive is an export,
  not a delete.
- **No lossy design files.** The customer's artwork is a legal artifact.
- **No image resizing in a Worker** on the free plan.
- **No `VACUUM` or `PRAGMA optimize` step** until Cloudflare documents it for D1. SQLite documents both; D1
  does not, on the pages read for this note.
- **No index on every column.** Write cost doubles for a query nobody runs.
