# Factory operating model & domain architecture

Operational truth and domain boundary map for Bao bì Vạn Phát packaging factory. Each concept has one owner file; read the owner, not a copy. All schemas, validations, and agent decisions MUST conform to it, with zero speculative abstractions.

---

## 1. Operating model in one screen

| Concept | Owner |
| :--- | :--- |
| Operating scale: 5–10 staff, 1–10 sales orders/day, 1–20 delivery notes/day, 5–10 office users | this row |
| Roles, the action matrix, and screen access | [roles.md](roles.md) §1, §2, §3 |
| The four product groups, sourcing, and subcontracting | [catalog.md](catalog.md) §1, [flow.md](flow.md) §2.2 |
| Quotation → sales order → work order → delivery | [flow.md](flow.md) |
| Buying, stock, silk printing, production math | [supply.md](supply.md) |
| Cash vouchers, categories, gates, refunds, blowing machine | [money.md](money.md) |
| Labels, units, and refusal text | [glossary.md](glossary.md) |

The method is Musk Minimalism (question and subtract before adding) plus Lauren Tan (`pstack`: state machines, type-driven invariants, prove-it-works). ERPNext v16 `DocType` names are the vocabulary for the documents.

---

## 2. Domain specification index

A domain specification is modeled as a state machine where a lifecycle exists, with mathematical invariants, explicit refusal cases, and test hooks:

1. [docs/business/flow.md](flow.md): Quotations (`BG`), Sales orders (`DH`), Work orders (`SX`), Delivery notes (`PX`).
2. [docs/business/money.md](money.md): Cash vouchers (`PT`/`PC`), Payment Entry Reference, 2 prepaid gates, cylinder/plate rules, blowing machine dimension.
3. [docs/business/supply.md](supply.md): Purchase orders (`PO`), Receipts (`PN`), Single stock ledger, Silk printing (`IN`), production math.
4. [docs/business/catalog.md](catalog.md): Partners, Products (customer ownership vs shared bulk), Single active BOM, Cylinders, Pouch specification matrix.
5. [docs/business/roles.md](roles.md): Explicit 5-role permission matrix and lockout.
6. [docs/business/glossary.md](glossary.md): **Sole Bilingual Truth**: English codes <-> Vietnamese UI labels, entity IDs, Change Log schema.
