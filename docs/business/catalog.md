# Catalog

Owns the master records the rest of the app points at. [POLICY.md §2](../POLICY.md#2-module-shape) gives the
module its scope. This file owns the shape and lifecycle of each master record as it lands. Who may perform
an action is owned by [roles.md §2](roles.md#2-matrix); a code is owned by
[platform.md §1](platform.md#1-codes).

## 1. Customer master

One row per buyer. The row carries the `KH` code, the buyer's name, one payment mode, an assigned
salesperson, and a status.

| Field | Rule |
| :--- | :--- |
| code | `KH` and five digits, from [platform.md §1](platform.md#1-codes). Never edited. |
| name | Required. Trimmed, not empty, at most 200 characters. |
| payment mode | `prepaid` or `postpaid`. [money.md §1.3](money.md#13-payment-mode-and-the-prepaid-gate) owns the default and the one-way move. |
| assigned salesperson | Optional. The employee who owns the account. |
| status | `active` or `inactive`. A new customer is `active`. |

- **Create.** Validate the fields, allocate the `KH` code, then store the row. The allocation is the last
  step before the write, as [platform.md §1](platform.md#1-codes) requires.
- **Edit.** Every changed field writes one change-log row with the actor, the field, the value before, and
  the value after, as [platform.md §2](platform.md#2-change-log) requires. A save that changes nothing writes
  no row.
- **Deactivate.** Deactivation sets the status to `inactive` and writes one change-log row on the status
  field. The row is never deleted and leaves the active list. [roles.md §2](roles.md#2-matrix) owns who may
  deactivate it.

The customer master holds no money. The wallet is [money.md §1.1](money.md#11-one-wallet); the print tool is
[glossary.md §1](glossary.md#1-core-entities).

## 2. Supplier master

One row per supplier. The row carries the `NCC` code, the supplier's name, one kind, and one payment
mode. A purchase order goes to one supplier, so the row exists before the purchase order
([supply.md §5.2](supply.md#52-shape)).

| Field | Rule |
| :--- | :--- |
| code | `NCC` and five digits, from [platform.md §1](platform.md#1-codes). Never edited. |
| name | Required. Trimmed, not empty, at most 200 characters. |
| kind | `material` or `silk`, from [glossary.md §11](glossary.md#11-parties). |
| payment mode | `prepaid` or `postpaid`, default `prepaid`. [money.md §2](money.md#2-supplier-payables) owns the payable. A `silk` supplier is always `postpaid`. |

- **Create.** Validate the fields, allocate the `NCC` code, then store the row. The allocation is the last
  step before the write, as [platform.md §1](platform.md#1-codes) requires.
- **Edit.** Every changed field writes one change-log row with the actor, the field, the value before, and
  the value after, as [platform.md §2](platform.md#2-change-log) requires. A save that changes nothing writes
  no row.

The supplier master holds no money and no balance. The payable is [money.md §2](money.md#2-supplier-payables).

## 3. Material master

One row per purchasable input. The row carries the `NVL` code and the material's name. Its id is the
inventory item that [supply.md §5.2](supply.md#52-shape) requires on every material line, so a purchase line
stores the row's id and can move stock.

| Field | Rule |
| :--- | :--- |
| code | `NVL` and five digits, from [platform.md §1](platform.md#1-codes). Never edited. |
| name | Required. Trimmed, not empty, at most 200 characters. |

- **Create.** Validate the fields, allocate the `NVL` code, then store the row. The allocation is the last
  step before the write, as [platform.md §1](platform.md#1-codes) requires.
- **Edit.** Every changed field writes one change-log row with the actor, the field, the value before, and
  the value after, as [platform.md §2](platform.md#2-change-log) requires. A save that changes nothing writes
  no row.

The material master holds no price and no opening balance. It is the item a purchase order buys, not a
stock balance; [supply.md §6](supply.md#6-inventory) owns the ledger.
