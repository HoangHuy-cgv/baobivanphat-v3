# Schema decisions, 2026-11-03

The five fields that blocked buying, production, and invoicing. Each row names the ERPNext v16 shape it
borrows, the v3 choice, and the business question that is still open, if any. The rule itself is a row in
[`decisions.tsv`](../decisions.tsv); this file keeps the shape and the reason.

| # | Field | ERPNext v16 shape | v3 choice | Open |
| :--- | :--- | :--- | :--- | :--- |
| B6 | BOM | `BOM` doctype with `BOM Item` child rows, versioned; one active default | child table `product_component` on the product, versioned; the order line stores the BOM version it was created with | none |
| B7 | selling price | `Item Price` with a price list, UOM, and valid-from date | one current `price_vnd` on the product; the order line snapshots `unit_price_vnd`; print sits inside it | none |
| B8 | design file | `File` attached to an Item or a BOM; no state machine | R2 key `design_file_key` on the order line; `new_print` and `reprint_edit` need a new key, `reprint` resolves the product's latest key | none; any role may attach or replace it, and the change log records the actor |
| B9 | sent timestamp | `Quotation.transaction_date`; the send itself is a Communication event | `sent_at` timestamp on `sales_order`, set by one explicit action | none; the explicit **Gửi báo giá** action |
| B10 | tax code | Tax Category or GST HSN on the party | nullable `tax_code` text on customer and supplier | none |

B11, who edits master data and the selling price, is a role rule in [roles.md §2](../business/roles.md#2-matrix).

## Why child rows, not one JSON column

A BOM is read by the material-need query, joined to a material, and priced per unit. A JSON blob moves all
three into application code and cannot enforce a foreign key. ERPNext already models it as rows, and the
order already copies the spec; copying a BOM version is the same idea.

## What stays out

- No price list. One price per product at this size; a second list is a decision row.
- No design approval state. The gate is the file's presence, not a signature.
- No tax-code format check. The e-invoice module will validate it when that module exists.
- No `sent_at` on a print job. That job has its own `sent` state; `sent_at` belongs to the quotation.

## Sources

- ERPNext BOM: <https://docs.frappe.io/erpnext/bill-of-materials> read 2026-11-03.
- ERPNext Item Price: <https://docs.frappe.io/erpnext/user/manual/en/item-price> read 2026-11-03.
- ERPNext File: <https://docs.frappe.io/framework/user/en/desk/attachments> read 2026-11-03.
- ERPNext Quotation: <https://docs.frappe.io/erpnext/user/manual/en/quotation> read 2026-11-03.
- ERPNext Tax Category: <https://docs.frappe.io/erpnext/user/manual/en/tax-category> read 2026-11-03.
