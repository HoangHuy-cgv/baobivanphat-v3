# Code map

Generated from `src/modules`, each `manifest.ts`, and each `routes.ts` by `node scripts/gen-map.mjs`.
Run `pnpm map` after a change; `pnpm check` fails when this file is stale.

## Modules

| Module | Files | Source lines | Test lines | Depends | Tables | Doc |
| :--- | ---: | ---: | ---: | :--- | :--- | :--- |
| `access` | 36 | 2569 | 621 | platform | employee, sign_in_attempt | `docs/business/roles.md` |
| `catalog` | 63 | 6737 | 2404 | platform, access | partner, material, product, product_component, print_tool | `docs/business/catalog.md` |
| `platform` | 22 | 1297 | 139 | none | user, session, account, verification, code_allocation, change_log | `docs/business/platform.md` |
| `sales` | 26 | 3250 | 740 | platform, access, catalog | sales_order, sales_order_line, sales_quantity_lock | `docs/business/flow.md` |

## Surfaces

### access

Public API: `ASSIGNABLE_ROLES`, `ActionCode`, `EMPLOYEE_LABEL`, `EmployeePanel`, `EmployeeViewDrawer`, `EmployeeWithLockout`, `LABEL`, `Me`, `ROLE_LABEL`, `Role`, `ScreenRefusal`, `can`, `canOpenScreen`, `listSalespeople`, `loadEmployees`, `passwordGuard`, `readEmployee`, `screenIsOpen`, `seedEmployees`

Routes:
- `POST /api/auth/sign-in/phone-number`
- `POST /api/auth/change-password`
- `GET /api/access/me`
- `POST /api/dev/session`
- `GET /api/access/employees`
- `POST /api/access/employees`
- `PATCH /api/access/employees/:id`
- `POST /api/access/employees/:id/deactivate`
- `GET /api/access/employees/:id/history`
- `POST /api/access/check-action`
- `POST /api/access/unlock`

### catalog

Public API: `BomLineRow`, `BomVersionRow`, `CatalogPage`, `MaterialRow`, `PartnerRow`, `PrintToolRow`, `ProductRow`, `catalogAction`, `catalogLoader`, `createMaterialMaster`, `createPartnerMaster`, `createPrintToolMaster`, `createProductMaster`, `deactivatePartnerMaster`, `listMaterialMaster`, `listPartnerMaster`, `listPrintToolMaster`, `listProductBom`, `listProductMaster`, `materialHistory`, `partnerHistory`, `postPrintToolStock`, `printToolHistory`, `productHistory`, `refuseProductBomVersion`, `resetPrintToolMaster`, `resetProductMaster`, `saveProductBom`, `updateMaterialMaster`, `updatePartnerMaster`, `updatePrintToolMaster`, `updateProductMaster`

Routes:
- `GET /api/catalog/partners`
- `POST /api/catalog/partners`
- `PATCH /api/catalog/partners/:id`
- `POST /api/catalog/partners/:id/deactivate`
- `GET /api/catalog/partners/:id/history`
- `GET /api/catalog/materials`
- `POST /api/catalog/materials`
- `PATCH /api/catalog/materials/:id`
- `GET /api/catalog/materials/:id/history`
- `GET /api/catalog/products`
- `POST /api/catalog/products`
- `PATCH /api/catalog/products/:id`
- `GET /api/catalog/products/:id/history`
- `GET /api/catalog/products/:id/bom`
- `POST /api/catalog/products/:id/bom`
- `PATCH /api/catalog/products/:id/bom/:version`
- `GET /api/catalog/print-tools`
- `POST /api/catalog/print-tools`
- `GET /api/catalog/print-tools/:id/history`
- `POST /api/catalog/print-tools/stock`
- `PATCH /api/catalog/print-tools/:id`
- `POST /api/dev/seed`

### platform

Public API: `Actor`, `AllocatedCode`, `ApiContext`, `ApiGate`, `ApiGateEntry`, `ApiHandler`, `ApiMethod`, `ApiRoute`, `ChangeEntry`, `ChangeLog`, `ChangeRecord`, `CodeRequest`, `DocumentPrefix`, `Drawer`, `Env`, `MasterPrefix`, `Pagination`, `SearchField`, `allocateCode`, `computeFit`, `createCredentialUser`, `getPageItems`, `handleAuth`, `hasImportMarker`, `listChanges`, `matchesQuery`, `readSession`, `recordChange`, `reserveSeriesValues`, `resetCredentialPassword`, `routeParam`, `useFitPagination`, `useTablePage`, `user`

Routes:
- `GET /api/auth/*`
- `POST /api/auth/*`

### sales

Public API: `OrderLineView`, `OrderView`, `SalesErrorCode`, `SalesPage`, `noteOrderPurchase`, `salesAction`, `salesLoader`

Routes:
- `GET /api/sales/orders`
- `POST /api/sales/orders`
- `GET /api/sales/options`
- `GET /api/sales/orders/:id`
- `PATCH /api/sales/orders/:id`
- `POST /api/sales/orders/:id/send`
- `POST /api/sales/orders/:id/price`
- `POST /api/sales/orders/:id/confirm`
- `POST /api/sales/orders/:id/cancel-draft`
- `POST /api/sales/orders/:id/cancel`
- `POST /api/sales/orders/:id/design-file`
- `GET /api/sales/orders/:id/history`
- `POST /api/sales/orders/:id/note-purchase`
- `POST /api/sales/lines/:lineId/lock`

## Files

### access

- `src/modules/access/entry.tsx` 23
- `src/modules/access/manifest.ts` 6
- `src/modules/access/model/employee.ts` 12
- `src/modules/access/model/lockout.test.ts` 29 (test)
- `src/modules/access/model/lockout.ts` 18
- `src/modules/access/model/permissions.ts` 329
- `src/modules/access/model/roles.test.ts` 82 (test)
- `src/modules/access/model/roles.ts` 86
- `src/modules/access/public.ts` 17
- `src/modules/access/routes.ts` 58
- `src/modules/access/schema.ts` 37
- `src/modules/access/service/attempt.ts` 22
- `src/modules/access/service/dev-session.ts` 85
- `src/modules/access/service/employee-master.test.ts` 350 (test)
- `src/modules/access/service/employee-master.ts` 256
- `src/modules/access/service/employee.ts` 152
- `src/modules/access/service/password.ts` 49
- `src/modules/access/service/seed.ts` 93
- `src/modules/access/service/sign-in.ts` 74
- `src/modules/access/service/unlock.ts` 58
- `src/modules/access/views/ChangePasswordPage.tsx` 89
- `src/modules/access/views/EmployeePanel.tsx` 115
- `src/modules/access/views/employees.ts` 10
- `src/modules/access/views/EmployeeViewDrawer.tsx` 45
- `src/modules/access/views/HomePage.tsx` 39
- `src/modules/access/views/icons.tsx` 84
- `src/modules/access/views/InventoryPage.tsx` 66
- `src/modules/access/views/labels.ts` 47
- `src/modules/access/views/routes.test.ts` 160 (test)
- `src/modules/access/views/screen-access.ts` 13
- `src/modules/access/views/ScreenRefusal.tsx` 29
- `src/modules/access/views/screens.css` 357
- `src/modules/access/views/screens.ts` 7
- `src/modules/access/views/ShellLayout.tsx` 100
- `src/modules/access/views/SignInPage.tsx` 71
- `src/modules/access/views/theme.css` 122

### catalog

- `src/modules/catalog/entry.tsx` 7
- `src/modules/catalog/manifest.ts` 6
- `src/modules/catalog/model/bom.test.ts` 87 (test)
- `src/modules/catalog/model/bom.ts` 120
- `src/modules/catalog/model/material-fields.test.ts` 98 (test)
- `src/modules/catalog/model/material.test.ts` 38 (test)
- `src/modules/catalog/model/material.ts` 149
- `src/modules/catalog/model/name.test.ts` 28 (test)
- `src/modules/catalog/model/name.ts` 27
- `src/modules/catalog/model/partner.test.ts` 384 (test)
- `src/modules/catalog/model/partner.ts` 313
- `src/modules/catalog/model/print-tool.ts` 179
- `src/modules/catalog/model/product.test.ts` 351 (test)
- `src/modules/catalog/model/product.ts` 440
- `src/modules/catalog/public.ts` 36
- `src/modules/catalog/routes.ts` 125
- `src/modules/catalog/schema.ts` 253
- `src/modules/catalog/service/material-fields.test.ts` 238 (test)
- `src/modules/catalog/service/material.ts` 164
- `src/modules/catalog/service/partners.test.ts` 224 (test)
- `src/modules/catalog/service/partners.ts` 256
- `src/modules/catalog/service/print-tool.test.ts` 602 (test)
- `src/modules/catalog/service/print-tool.ts` 199
- `src/modules/catalog/service/products.ts` 485
- `src/modules/catalog/service/reset.ts` 60
- `src/modules/catalog/service/session.ts` 56
- `src/modules/catalog/views/ActionStrip.tsx` 46
- `src/modules/catalog/views/catalog-action.ts` 100
- `src/modules/catalog/views/catalog-intent.ts` 8
- `src/modules/catalog/views/catalog.css` 453
- `src/modules/catalog/views/CatalogPage.tsx` 233
- `src/modules/catalog/views/CatalogToolbar.tsx` 44
- `src/modules/catalog/views/employee/Drawers.tsx` 141
- `src/modules/catalog/views/employee/intents.ts` 35
- `src/modules/catalog/views/employee/Page.tsx` 75
- `src/modules/catalog/views/employee/Toolbar.tsx` 46
- `src/modules/catalog/views/labels.ts` 195
- `src/modules/catalog/views/material/Drawers.tsx` 186
- `src/modules/catalog/views/material/intents.ts` 25
- `src/modules/catalog/views/material/Page.tsx` 72
- `src/modules/catalog/views/material/Table.tsx` 69
- `src/modules/catalog/views/material/Toolbar.tsx` 47
- `src/modules/catalog/views/partner/Drawers.tsx` 117
- `src/modules/catalog/views/partner/Form.tsx` 355
- `src/modules/catalog/views/partner/intents.ts` 41
- `src/modules/catalog/views/partner/list.ts` 31
- `src/modules/catalog/views/partner/Page.tsx` 77
- `src/modules/catalog/views/partner/Table.tsx` 83
- `src/modules/catalog/views/partner/Toolbar.tsx` 50
- `src/modules/catalog/views/print-tool/Drawers.tsx` 195
- `src/modules/catalog/views/print-tool/intents.ts` 26
- `src/modules/catalog/views/print-tool/Page.tsx` 76
- `src/modules/catalog/views/print-tool/Table.tsx` 77
- `src/modules/catalog/views/print-tool/Toolbar.tsx` 51
- `src/modules/catalog/views/product/BomPanel.tsx` 195
- `src/modules/catalog/views/product/Drawers.tsx` 94
- `src/modules/catalog/views/product/Fields.tsx` 307
- `src/modules/catalog/views/product/Form.tsx` 44
- `src/modules/catalog/views/product/intents.ts` 59
- `src/modules/catalog/views/product/Page.tsx` 79
- `src/modules/catalog/views/product/Table.tsx` 83
- `src/modules/catalog/views/product/Toolbar.tsx` 47
- `src/modules/catalog/views/routes.test.ts` 354 (test)

### platform

- `src/modules/platform/manifest.ts` 6
- `src/modules/platform/model/actor.ts` 1
- `src/modules/platform/model/change-log.test.ts` 46 (test)
- `src/modules/platform/model/change-log.ts` 53
- `src/modules/platform/model/code.test.ts` 75 (test)
- `src/modules/platform/model/code.ts` 102
- `src/modules/platform/public.ts` 21
- `src/modules/platform/route.ts` 21
- `src/modules/platform/routes.ts` 7
- `src/modules/platform/schema.ts` 94
- `src/modules/platform/service/auth.ts` 112
- `src/modules/platform/service/change-log.ts` 57
- `src/modules/platform/service/code.ts` 88
- `src/modules/platform/service/import-marker.ts` 10
- `src/modules/platform/views/ChangeLog.tsx` 18
- `src/modules/platform/views/Drawer.tsx` 75
- `src/modules/platform/views/fit-page.test.ts` 18 (test)
- `src/modules/platform/views/fit-page.ts` 81
- `src/modules/platform/views/kit.css` 436
- `src/modules/platform/views/Pagination.tsx` 59
- `src/modules/platform/views/SearchField.tsx` 27
- `src/modules/platform/views/table-page.ts` 29

### sales

- `src/modules/sales/entry.tsx` 7
- `src/modules/sales/manifest.ts` 6
- `src/modules/sales/model/order.test.ts` 245 (test)
- `src/modules/sales/model/order.ts` 305
- `src/modules/sales/public.ts` 4
- `src/modules/sales/routes.ts` 77
- `src/modules/sales/schema.ts` 103
- `src/modules/sales/service/cancel.ts` 107
- `src/modules/sales/service/catalog-read.ts` 170
- `src/modules/sales/service/confirm.ts` 199
- `src/modules/sales/service/extras.ts` 166
- `src/modules/sales/service/order-view.ts` 177
- `src/modules/sales/service/orders.test.ts` 495 (test)
- `src/modules/sales/service/orders.ts` 380
- `src/modules/sales/service/session.ts` 53
- `src/modules/sales/service/update.ts` 315
- `src/modules/sales/views/labels.ts` 78
- `src/modules/sales/views/OrderActions.tsx` 55
- `src/modules/sales/views/OrderCreate.tsx` 124
- `src/modules/sales/views/OrderDrawer.tsx` 235
- `src/modules/sales/views/OrderLockSection.tsx` 75
- `src/modules/sales/views/OrderTable.tsx` 79
- `src/modules/sales/views/sales-action.ts` 57
- `src/modules/sales/views/sales-intent.ts` 96
- `src/modules/sales/views/sales.css` 104
- `src/modules/sales/views/SalesPage.tsx` 278
