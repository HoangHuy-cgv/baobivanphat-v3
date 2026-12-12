# Catalog (Danh mục)

The master-data hub: partners, materials, products with BOM, print cylinders, and employees on one screen with five tabs. Proving specs: `tests/e2e/partner-master.spec.ts`, `tests/e2e/partner-authority.spec.ts`, `tests/e2e/product-master.spec.ts`, `tests/e2e/product-bom.spec.ts`, `tests/e2e/material-master.spec.ts`, `tests/e2e/employee-master.spec.ts`, `tests/e2e/print-tool-master.spec.ts`, `tests/e2e/catalog-screen-access.spec.ts`, `tests/e2e/concurrent-edit.spec.ts`.

## Sub-features

- `catalog-partner` keep customer, supplier, and dual-role partners with one shared payment mode (`Trả trước`, `Trả sau`, `Công nợ`) and salesperson ownership ([roles.md §2](../../../docs/business/roles.md)).
- `catalog-material` keep film, chemical, and packaging materials with group and unit.
- `catalog-product` keep pouch products with full spec, selling price, and a bill of materials per product.
- `catalog-print-tool` keep rotogravure cylinders (`Trục in`) with size-class pricing.
- `catalog-employee` keep employees with roles, workshop assignment, and active status.
- `catalog-employee-password-reset` the Director resets a forgotten employee password from the employee row or its detail drawer and hands over the one-time temporary password; the employee must change it at first sign-in.
- `catalog-concurrent-edit` when two people save the same master row, the newer save stays and the older screen shows a Vietnamese reload notice instead of overwriting it.

## How to get to it (user POV)

- Sign in as director, accountant, or workshop manager; open the Danh mục sidebar entry; the Đối tác tab opens with four more tabs beside it.
- Open `/catalog` directly; each tab is its own view (`Đối tác`, `Vật tư`, `Sản phẩm`, `Trục in`, `Nhân sự`).
- Sales sees only the Đối tác tab (own customers); warehouse is refused the whole screen with a Không có quyền alert.

## Driving it with control-v3

Preconditions:

- The app is served at `http://localhost:5173` and `control-v3 doctor` exits `0` with `usable` true.
- Drive as a role that owns the screen (director `0901000003`, sales `0901000004`, warehouse `0901000001` for the refusal).

- Open the hub authorized: `node scripts/control-v3.mjs open /catalog --phone 0901000003 --expect-screen "Danh mục" --expect-no-text "Không có quyền"` — exits `0`, lands on Danh mục through the sidebar with a dev session (measured 2026-12-02).
- Walk each tab: `node scripts/control-v3.mjs snapshot /catalog --phone 0901000003 --expect-screen "Danh mục" --click catalog-tab-partner --out .audit/evidence/catalog` — exits `0`, and the same shape with `catalog-tab-material`, `catalog-tab-product`, `catalog-tab-print-tool`, `catalog-tab-employee` — exits `0` each; the after frame shows that tab's table (measured 2026-12-02).
- Prove the sales restriction: `node scripts/control-v3.mjs snapshot /catalog --phone 0901000004 --expect-screen "Danh mục"` — exits `0`; the ARIA tree carries only the Đối tác tab, no Vật tư, Sản phẩm, Trục in, or Nhân sự (measured 2026-12-02).
- Prove the warehouse refusal: `node scripts/control-v3.mjs open /catalog --phone 0901000001 --expect-text "Không có quyền"` — exits `0`; the refusal screen names the missing right instead of any catalog table (measured 2026-12-02, also covered by `catalog-screen-access.spec.ts`).
- Check for page errors: `node scripts/control-v3.mjs console /catalog --phone 0901000003 --expect-screen "Danh mục" --out .audit/evidence/catalog` — exits `0` with no console errors and no page errors (measured 2026-12-02).
- Check for failed requests: `node scripts/control-v3.mjs network-log /catalog --phone 0901000003 --out .audit/evidence/catalog` — exits `0` with no failed requests (measured 2026-12-02).
- **Proof.** Capture the authorized hub plus the sales and warehouse views: the `snapshot /catalog` ARIA tree and PNG for the full five-tab hub, the sales single-tab tree, and the warehouse refusal screen — each paired with its command and exit code.

## Gotchas

- Sales sees only its own customers on the single Đối tác tab; every other tab is hidden, not disabled.
- Warehouse gets the refusal screen instead of any catalog table.
- A product keeps its BOM per product; the silk-screen print price lives on the product for Túi NGCS only, and per-kilogram versus per-piece follows the BOM unit — rotogravure cylinder pricing lives on the print tool, not the product.
- Two people editing the same partner, material, product, or print tool row race safely: the first save wins, the second save answers with a reload notice and changes nothing. The on-screen reload notice is proved end to end for a partner row (`tests/e2e/concurrent-edit.spec.ts` `@C9`); material, product, and print-tool endpoints prove the same fresh-200 / stale-409 / omitted-token contract in unit tests.
