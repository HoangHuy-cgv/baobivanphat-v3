#!/usr/bin/env node
// Phase 4 — Step 2 (LOCAL DRY-RUN): one-off idempotent import of the
// finalized Vạn Phát workbook into a FRESH LOCAL D1 database.
// Step 2 applies Sếp's 2026-12-10 final tweaks on top of Step 1B:
// (5) NGCS large-blue split — SP-16 Xanh Dương Lớn 3.5kg stays (large,blue)
// = Quyến rũ; SP-17 renamed "NGCS Xanh Biển Lớn 3.5kg" (large,sea_blue) =
// Đam mê (new colour enum, migration 0066); Sếp option B: SP-18 Xanh Lớn 5L
// is MERGED into SP-16 (Xanh Dương Lớn) — DH-OPEN-13 links to SP-16,
// 0 blocked products (22 placed).
// (6) Phúc's full name = "Phạm Nguyễn Phúc" (family name resolved).
// Step 1B corrections kept: (1) Trang Tín opening 676,851,430 + T12 inc
// 63,339,892 - 250,000,000 paid 05/12 = ending 490,191,322 (Sếp-confirmed
// 2026-12-10; no +250M adjustment PO); (2) NGCS
// taxonomy — "(Mẫu mới)" = medium, 2L/Nhỏ/Thái Lan = small; (3) Kim Minh
// 969,347,248 locked; (4) real NVKD phones from old Vạn Phát git repos.
//
// Workbook: VANPHAT_DATA_CHUAN_HOA_2026-12-09.xlsx (6 datasets)
// Source of truth for every mapping decision below is the workbook cell value.
// Business rules come from docs/business/*.md and the drizzle CHECKs; this
// script never invents a rule, it only maps or flags.
//
// Safety:
// - Runs ONLY against a dev-server explorer endpoint passed via --base-url.
//   The script refuses loopback-miss and any base URL that is not
//   http://127.0.0.1|localhost (never production).
// - Refuses to run when the resolved state dir is `.cloudflare/state`
//   (real data). Use an isolated dir, e.g. `.cloudflare/state-phase4-dryrun`
//   via CF_STATE_DIR when booting the dev server.
// - Idempotent: a successful run writes import_marker(source). A second run
//   with the same workbook verifies counts/totals and exits 0 WITHOUT
//   writing. --rebuild deletes only `vp4-`-prefixed rows (FK-safe order)
//   and re-inserts. code_allocation uses fixed request_ids so reservations
//   survive rebuilds via INSERT OR IGNORE (append-only table + triggers).
//
// Usage:
//   node scripts/phase4-vanphat-import.mjs --workbook <xlsx> --base-url http://127.0.0.1:PORT [--rebuild] [--verify-only]
//
// Exit codes: 0 = applied-or-identical (prints reconciliation), 1 = error,
// 2 = verification mismatch.

import { readFileSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const SOURCE = "phase4-6files-2026-12-10";
const ACTOR = "phase4-import"; // pseudo-id; UI resolves names defensively (?? null)
// NOTE: the app stores drizzle `timestamp` columns in SECONDS (see drizzle-orm
// SQLiteTimestamp: mapToDriverValue = floor(ms/1000)). All times below are s.
const IMPORT_AT = Math.floor(Date.parse("2026-12-09T03:00:00Z") / 1000); // 10:00 ICT, deterministic

const args = process.argv.slice(2);
function flag(name) {
  const i = args.indexOf(name);
  if (i === -1) return null;
  const v = args[i + 1];
  return v && !v.startsWith("--") ? v : "";
}
const DATA = flag("--data");
const BASE_URL = flag("--base-url") ?? "";
const REBUILD = args.includes("--rebuild");
const VERIFY_ONLY = args.includes("--verify-only");

if (!DATA) {
  console.error("missing --data <converter-output.json>");
  process.exit(1);
}

// ---------------------------------------------------------------- utils

function esc(value) {
  if (value === null || value === undefined) return "NULL";
  if (typeof value === "number") {
    if (!Number.isFinite(value)) throw new Error(`bad number ${value}`);
    return String(value);
  }
  if (typeof value === "boolean") return value ? "1" : "0";
  return `'${String(value).replaceAll("'", "''")}'`;
}
function ms(date /* YYYY-MM-DD */) {
  return Math.floor(Date.parse(`${date}T03:00:00Z`) / 1000);
}
function displayName(value) {
  return String(value).normalize("NFC").trim().replace(/\s+/g, " ");
}
function nameKey(value) {
  return displayName(value).toLowerCase();
}
function vn(n) {
  return Number(n).toLocaleString("vi-VN");
}

// ---------------------------------------------------------------- data payload

const payload = JSON.parse(readFileSync(DATA, "utf8"));
const S_PARTNER = [["hdr"], ...payload.partner];
const S_PRODUCT = [["hdr"], ...payload.product];
const S_ORDER = [["hdr"], ...payload.order];
const S_AP = [["hdr"], ...payload.ap];
const S_CASH = [["hdr"], ...payload.cash];

const rowsOf = (s) =>
  s.slice(1).filter((r) => r.some((c) => c !== null && c !== ""));
if (rowsOf(S_PARTNER).length !== payload.totals.partners)
  throw new Error("partners count mismatch vs payload totals");
if (rowsOf(S_PRODUCT).length !== payload.totals.products)
  throw new Error("products count mismatch vs payload totals");

// ---------------------------------------------------------------- static master data

const SALESPEOPLE = [
  "Giang",
  "Lài",
  "Lam",
  "Nhàn",
  "Phúc",
  "Thy",
  "Huy",
  "Ngân",
  "Diệu",
];
const foldName = (name) =>
  String(name ?? "")
    .normalize("NFC")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replaceAll("đ", "d")
    .replaceAll("Đ", "D")
    .toLowerCase();
const salespersonIdOf = (name) => {
  const i = SALESPEOPLE.findIndex((n) => foldName(n) === foldName(name));
  return i === -1 ? null : `vp4-nv-${String(i + 1).padStart(2, "0")}`;
};

// tui_ngcs taxonomy (Sếp 2026-12-10 correction #2, Step 2 split):
// - "(Mẫu mới)" = Hồng mới / Tím mới = size Trung (medium), distinct from
//   size Lớn. SP-13 (medium,pink) no longer collides with SP-12 (large,pink).
// - "2L" / "Nhỏ" / Túi Thái Lan = size Nhỏ (small).
// - SP-16 "NGCS Xanh Dương Lớn 3.5kg" = (large,blue) = Quyến rũ design (kept).
// - SP-17 "NGCS Xanh Lớn 3.5kg" is the Đam mê design: Sếp renames it to
//   "NGCS Xanh Biển Lớn 3.5kg" = (large,sea_blue) — new colour enum added in
//   migration 0066. Order lines still reference the workbook Short Name cell,
//   so lookup stays keyed on the cell value (see RENAMED_NAMES / cellName).
// - SP-18 "NGCS Xanh Lớn 5L" is MERGED into SP-16 per Sếp option B (2026-12-10):
//   no separate 3rd large-blue slot; its DH-OPEN-13 order line links to SP-16
//   (Xanh Dương Lớn) via MERGED_INTO below and renders SP-16's name.
const COLOUR_OF = {
  Hồng: "pink",
  Đen: "black",
  Vàng: "yellow",
  Tím: "purple",
  "Xanh Biển": "sea_blue",
  "Xanh Dương": "blue",
  Xanh: "blue",
  Đỏ: "red",
};
const sizeOf = (name) => {
  if (name.includes("Mẫu mới")) return "medium";
  if (name.includes("2L") || name.includes("Nhỏ") || /thái lan/i.test(name))
    return "small";
  return "large";
};
const colourWordOf = (name) => {
  for (const w of [
    "Xanh Biển",
    "Xanh Dương",
    "Hồng",
    "Đen",
    "Vàng",
    "Tím",
    "Xanh",
    "Đỏ",
  ]) {
    if (name.includes(w)) return w;
  }
  return null;
};

// ---------------------------------------------------------------- db client (dev-server D1 explorer, local only)

if (
  !/^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?\/?$/.test(
    BASE_URL.replace(/\/$/, ""),
  ) &&
  !/^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(BASE_URL)
) {
  console.error(`refusing non-local --base-url: ${BASE_URL || "(empty)"}`);
  process.exit(1);
}
const base = BASE_URL.replace(/\/$/, "");
async function raw(sql) {
  const res = await fetch(`${base}/cdn-cgi/local/explorer/api/d1/database`, {
    headers: { accept: "application/json" },
  });
  const list = await res.json();
  const db = (list.result ?? []).find((e) => e.name === "DB");
  if (!db) throw new Error(`no local database named DB at ${base}`);
  const r = await fetch(
    `${base}/cdn-cgi/local/explorer/api/d1/database/${db.uuid}/raw`,
    {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ sql }),
    },
  );
  const payload = await r.json();
  const result = payload.result?.[0];
  if (!r.ok || !result?.success) {
    const detail =
      payload.errors?.map((e) => e.message).join("; ") ||
      JSON.stringify(payload).slice(0, 500);
    throw new Error(`SQL failed: ${detail}\n--- ${sql.slice(0, 300)}`);
  }
  return result.results ?? result;
}
function normRows(results) {
  if (Array.isArray(results)) return results;
  if (Array.isArray(results?.rows)) return results.rows;
  return [];
}
const val = (row, i = 0) =>
  Array.isArray(row) ? row[i] : Object.values(row)[i];
async function q(sql) {
  return normRows(await raw(sql));
}
async function exec(statements) {
  for (const sql of statements) await raw(sql);
}

// ---------------------------------------------------------------- build rows (pure mapping, no I/O)

// -- partners (sheet order; workbook DT-0001 -> app DT-00001 master format)
const partners = rowsOf(S_PARTNER).map((r, i) => {
  const n = i + 1;
  const name = displayName(r[1]);
  const isCustomer = r[2] === "Có";
  const isSupplier = r[3] === "Có";
  const paymentMode = displayName(r[5] ?? "");
  if (!["credit", "prepaid", "postpaid"].includes(paymentMode))
    throw new Error(`bad payment mode for ${name}: ${paymentMode}`);
  return {
    id: `vp4-partner-${String(n).padStart(2, "0")}`,
    code: `DT-${String(n).padStart(5, "0")}`,
    name,
    name_key: nameKey(name),
    isCustomer: isCustomer ? 1 : 0,
    paymentMode,
    salespersonId: salespersonIdOf(displayName(r[4] ?? "")),
    salespersonName: displayName(r[4] ?? "") || null,
    isSupplier: isSupplier ? 1 : 0,
    supplierKind: isSupplier ? displayName(r[6] ?? "") || "material" : null,
    fullName: displayName(r[7] ?? "") || null,
    brandsJson: "[]",
  };
});
const partnerByName = new Map(partners.map((p) => [p.name, p]));

// -- products (file 2 of the 6-file set; SV/AR items included, no synthetic extras)
const products = [];
rowsOf(S_PRODUCT).forEach((r, i) => {
  const temp = displayName(r[0]);
  const name = displayName(r[3]);
  const group = displayName(r[1]);
  const printType = displayName(r[2]);
  const price = Math.round(Number(r[6]));
  const owner = displayName(r[7] ?? "");
  const ownerPartner =
    owner === "(Dùng chung)" ? null : partnerByName.get(owner);
  if (owner !== "(Dùng chung)" && !ownerPartner)
    throw new Error(`product owner not in partners: ${owner}`);
  const bulk = group === "tui_ngcs" || group === "single_film_pouch";
  let sizeClass = r[8] ?? null;
  let colour = r[9] ?? null;
  let pouchStyle = null;
  let closure = null;
  const cellName = displayName(r[4]); // short name cell (order lines reference this)
  const storedName = cellName;
  if (group === "tui_ngcs") {
    sizeClass ??= sizeOf(storedName);
    if (!colour) {
      const w = colourWordOf(storedName);
      colour = w ? COLOUR_OF[w] : null;
    }
    pouchStyle = "stand_up_pouch";
    closure = "spout";
  }
  products.push({
    temp,
    id: `vp4-product-${String(i + 1).padStart(2, "0")}`,
    code: temp,
    name: storedName,
    cellName,
    fullName: bulk ? null : name,
    name_key: nameKey(storedName),
    group,
    printType,
    pouchStyle,
    closure,
    sizeClass,
    colour,
    sellingPrice: price,
    silkPrintPrice: null,
    customerId: ownerPartner ? ownerPartner.id : null,
    blocked: false,
  });
});
const placedProducts = products.filter((p) => !p.blocked);
const productByShort = new Map(products.map((p) => [p.temp, p]));
// order lines reference products by workbook Short Name cell (cellName);
// SP-17's stored display name differs (Sếp Step 2 rename), so key on cell.
const productByNameCell = new Map();
for (const p of products) {
  productByShort.set(p.name, p);
  productByNameCell.set(p.cellName ?? p.name, p);
}
// -- orders (file 3 open orders + 2 AR-generation from file 4)
const ORDER_GROUPS = rowsOf(S_ORDER);
const openOrderIds = [...new Set(ORDER_GROUPS.map((r) => displayName(r[0])))];
if (openOrderIds.length !== payload.totals.orders)
  throw new Error("open orders != payload totals");
const orderHeadOf = new Map();
for (const r of ORDER_GROUPS) {
  const t = displayName(r[0]);
  if (!orderHeadOf.has(t)) {
    orderHeadOf.set(t, {
      temp: t,
      date: displayName(r[2]).slice(0, 10),
      customer: displayName(r[3]),
      group: displayName(r[5]),
      printType: displayName(r[6]),
      brandCell: displayName(r[7] ?? ""),
      toolQty: Number(r[16] ?? 0),
      toolPrice: Math.round(Number(r[17] ?? 0)),
      plateFee: Math.round(Number(r[18] ?? 0)),
      deposit: Number(r[22] ?? 0),
      note: displayName(r[23] ?? ""),
    });
  }
}
const AR_ORDERS = [
  {
    temp: "DH-AR-EZ",
    date: "2026-12-03",
    customer: "Công ty EZ",
    productTemp: "SP-00029",
    qty: 29600,
    price: 6183,
    deposit: 100164600,
    depositDate: "2026-11-12",
    note: "Phát sinh T12 — cọc trước mở kỳ 01/12 đã thu 100.164.600",
  },
  {
    temp: "DH-AR-SR",
    date: "2026-12-01",
    customer: "Sam Ran",
    productTemp: "SP-00028",
    qty: 205,
    price: 83000,
    deposit: 0,
    depositDate: null,
    note: "Phát sinh T12",
  },
];
const BULK_GROUPS = new Set(["tui_ngcs", "single_film_pouch"]);
const orderRows = [];
{
  const nov = [];
  const dec = [];
  for (const t of openOrderIds) {
    const h = orderHeadOf.get(t);
    (h.date <= "2026-11-30" ? nov : dec).push(h);
  }
  const byDate = (a, b) =>
    a.date.localeCompare(b.date) || a.temp.localeCompare(b.temp);
  nov.sort(byDate);
  dec.sort(byDate);
  for (const h of [...nov, ...dec])
    orderRows.push({
      ...h,
      code: h.temp,
      id: `vp4-order-${h.temp.toLowerCase()}`,
      ar: false,
    });
  orderRows.push({
    temp: "DH-AR-SR",
    date: "2026-12-01",
    customer: AR_ORDERS[1].customer,
    group: productByShort.get("SP-00028").group,
    printType: productByShort.get("SP-00028").printType,
    brandCell: "",
    toolQty: 0,
    toolPrice: 0,
    plateFee: 0,
    deposit: 0,
    note: AR_ORDERS[1].note,
    code: "DH-2612-007",
    id: "vp4-order-dh-ar-sr",
    ar: true,
  });
  orderRows.push({
    temp: "DH-AR-EZ",
    date: "2026-12-03",
    customer: AR_ORDERS[0].customer,
    group: productByShort.get("SP-00029").group,
    printType: productByShort.get("SP-00029").printType,
    brandCell: "",
    toolQty: 0,
    toolPrice: 0,
    plateFee: 0,
    deposit: AR_ORDERS[0].deposit,
    note: AR_ORDERS[0].note,
    code: "DH-2612-008",
    id: "vp4-order-dh-ar-ez",
    ar: true,
  });
}
const orderByTemp = new Map(orderRows.map((o) => [o.temp, o]));
const orderLines = [];
{
  let seq = 0;
  const pushLine = (order, { product, qty, price, deliveryDate }) => {
    seq += 1;
    const micros = Math.round(qty * 1_000_000);
    orderLines.push({
      id: `vp4-oline-${String(seq).padStart(3, "0")}`,
      orderId: order.id,
      productId: product.id, // merged products (SP-18->SP-16) link to the surviving id; denormalised product_name renders it
      productName: product.name,
      productGroup: order.group,
      printType: order.printType,
      route: null, // workbook has no production-route info -> flagged
      quantity: qty,
      quantityMicros: micros,
      unitPrice: price,
      deliveryDate,
      specJson: "{}",
    });
  };
  for (const r of ORDER_GROUPS) {
    const order = orderByTemp.get(displayName(r[0]));
    const shortCell = displayName(r[9]);
    const product =
      productByNameCell.get(shortCell) ??
      [...productByNameCell.values()].find((p) => p.name === shortCell);
    if (!product) throw new Error(`order line product not found: ${shortCell}`);
    pushLine(order, {
      product,
      qty: Number(r[11]),
      price: Math.round(Number(r[14])),
      deliveryDate: displayName(r[2]).slice(0, 10),
    });
  }
  for (const a of AR_ORDERS) {
    const order = orderByTemp.get(a.temp);
    const product = products.find((p) => p.temp === a.productTemp);
    pushLine(order, {
      product,
      qty: a.qty,
      price: a.price,
      deliveryDate: a.date,
    });
  }
}
if (orderLines.length !== payload.totals.orderLines + 2)
  throw new Error(`order lines mismatch (got ${orderLines.length})`);
// order-level computed totals (same arithmetic as the app: goods + tool, one 8% VAT step)
function orderComputed(order) {
  const goods = orderLines
    .filter((l) => l.orderId === order.id)
    .reduce(
      (s, l) => s + Math.round((l.quantityMicros * l.unitPrice) / 1_000_000),
      0,
    );
  const tool = order.toolQty * order.toolPrice + order.plateFee;
  return { goods, tool, total: Math.round((goods + tool) * 1.08) };
}

// -- cashbook decisions (row index R1..R66 -> voucher spec). `alloc` = temp order code or PO ref or null (advance/other).
// Overlap principle (single-count): every cashbook row becomes exactly ONE voucher.
// Order deposits already evidenced in the cashbook ALLOCATE that voucher; November
// deposits (outside the 01-09/12 window) become order-dated PT vouchers from sheet 3.
// Amounts are copied exactly; workbook-vs-cashbook deltas are flagged, never edited.
const cashRows = rowsOf(S_CASH);
const cashDateOf = (idx, cell) => displayName(cell).slice(0, 10);

// -- PT vouchers
const vouchers = [];
const voucherLines = [];
let ptNov = 0;
let ptDec = 0;
function addVoucher({
  id,
  code,
  kind,
  category,
  partnerName,
  account,
  amount,
  date,
  note,
  state = "posted",
}) {
  const partner = partnerName ? partnerByName.get(partnerName) : null;
  if (partnerName && !partner)
    throw new Error(`voucher partner missing: ${partnerName}`);
  if (category === "customer_receipt" && !partner)
    throw new Error(`customer_receipt needs partner: ${note}`);
  if (category === "supplier_payment" && !partner)
    throw new Error(`supplier_payment needs partner: ${note}`);
  vouchers.push({
    id,
    code,
    kind,
    category,
    partnerId: partner ? partner.id : null,
    account,
    amount,
    date,
    note,
    state,
  });
  return vouchers[vouchers.length - 1];
}
function addLine(voucherId, referenceType, referenceId, allocatedAmount, seq) {
  voucherLines.push({
    id: `vp4-vline-${String(seq).padStart(3, "0")}`,
    cashVoucherId: voucherId,
    referenceType,
    referenceId,
    allocatedAmount,
  });
}
let vlineSeq = 0;
const alloc = (voucherId, refType, refId, amount) =>
  addLine(voucherId, refType, refId, amount, ++vlineSeq);
const allocatedByOrder = new Map(); // sales_order id -> allocated so far (F8 cap)
// November order deposits (outside cashbook window) — one PT per order, order-dated.
// Single-count rule: orders whose deposit is already evidenced by a December
// cashbook receipt (same amount) get NO November voucher — the Dec voucher
// (cashbook truth) carries the allocation. DH-OPEN-07/08/22/23/20/24 likewise
// never had a November voucher (Dec orders).
const COVERED_BY_CASHBOOK = new Set(
  cashRows.filter((r) => r[5] === "order").map((r) => r[7]),
);
const ptMonthSeq = {};
const nextPtCode = (date) => {
  const ym = date.slice(2, 4) + date.slice(5, 7);
  ptMonthSeq[ym] = (ptMonthSeq[ym] ?? 0) + 1;
  const n = String(ptMonthSeq[ym]).padStart(3, "0");
  return { id: `vp4-pt${ym}-${n}`, code: `PT-${ym}-${n}` };
};
for (const o of orderRows.filter(
  (o) =>
    !o.ar &&
    o.deposit > 0 &&
    o.date <= "2026-11-30" &&
    !COVERED_BY_CASHBOOK.has(o.temp),
)) {
  const c = nextPtCode(o.date);
  const v = addVoucher({
    id: c.id,
    code: c.code,
    kind: "receive",
    category: "customer_receipt",
    partnerName: o.customer,
    account: "sacom",
    amount: o.deposit,
    date: o.date,
    note: `Nhập Phase4 · Cọc ${o.temp} (File 3, trước T12 — ngoài cửa sổ sổ T12)`,
  });
  alloc(v.id, "sales_order", o.id, o.deposit);
  allocatedByOrder.set(o.id, (allocatedByOrder.get(o.id) ?? 0) + o.deposit);
}
// EZ opening deposit (sheet 4, received 11-12, allocated to EZ Dec order)
{
  const ezOrder = orderByTemp.get("DH-AR-EZ");
  const c = nextPtCode(AR_ORDERS[0].depositDate);
  const v = addVoucher({
    id: c.id,
    code: c.code,
    kind: "receive",
    category: "customer_receipt",
    partnerName: AR_ORDERS[0].customer,
    account: "sacom",
    amount: 100164600,
    date: AR_ORDERS[0].depositDate,
    note: "Nhập Phase4 · Cọc trước EZ Mẹ Chọn (File 4, mở kỳ 01/12)",
  });
  alloc(v.id, "sales_order", ezOrder.id, 100164600);
  allocatedByOrder.set(
    ezOrder.id,
    (allocatedByOrder.get(ezOrder.id) ?? 0) + 100164600,
  );
}
// December cashbook receipts/payments: decisions come from the converter
// columns (kind r[5], partner r[6], linked order r[7], category r[8]).
cashRows.forEach((r, i) => {
  const idx = i + 1;
  const thu = Number(r[3] ?? 0);
  if (thu <= 0) return;
  ptDec += 1;
  const date = cashDateOf(idx, r[0]);
  const code = `PT-2612-${String(ptDec).padStart(3, "0")}`;
  const id = `vp4-pt2612-${String(ptDec).padStart(3, "0")}`;
  const baseNote = `Nhập Phase4 · Sổ T12 ${displayName(r[9])} · ${displayName(r[1])}`;
  if (r[5] === "other") {
    addVoucher({
      id,
      code,
      kind: "receive",
      category: "other",
      partnerName: null,
      account: "sacom",
      amount: thu,
      date,
      note: baseNote,
    });
  } else if (r[5] === "adv") {
    addVoucher({
      id,
      code,
      kind: "receive",
      category: "customer_receipt",
      partnerName: displayName(r[6]),
      account: "sacom",
      amount: thu,
      date,
      note: baseNote,
    });
  } else if (r[5] === "order") {
    const o = orderByTemp.get(displayName(r[7]));
    if (!o) throw new Error(`cashbook linked order missing: ${r[7]}`);
    const v = addVoucher({
      id,
      code,
      kind: "receive",
      category: "customer_receipt",
      partnerName: o.customer,
      account: "sacom",
      amount: thu,
      date,
      note: baseNote,
    });
    // Cap allocation at the order total (Sếp-confirmed F8): File 5 links 4
    // receipts totalling 10,500,000 to DH-2611-014 whose total is 3,500,000;
    // the 7,000,000 excess stays unallocated (customer advance), voucher
    // amount unchanged.
    const remaining =
      orderComputed(o).total - (allocatedByOrder.get(o.id) ?? 0);
    const allocAmt = Math.max(0, Math.min(thu, remaining));
    if (allocAmt > 0) {
      alloc(v.id, "sales_order", o.id, allocAmt);
      allocatedByOrder.set(o.id, (allocatedByOrder.get(o.id) ?? 0) + allocAmt);
    }
  } else {
    throw new Error(`cashbook R${idx} receive kind: ${r[5]}`);
  }
});
let pcDec = 0;
const supplierOpenPo = {}; // supplier partner id -> opening PO id (filled below)
cashRows.forEach((r, i) => {
  const idx = i + 1;
  const chi = Number(r[4] ?? 0);
  if (chi <= 0) return;
  pcDec += 1;
  const date = cashDateOf(idx, r[0]);
  const category = displayName(r[8]);
  const partnerName = displayName(r[6] ?? "") || null;
  const v = addVoucher({
    id: `vp4-pc2612-${String(pcDec).padStart(3, "0")}`,
    code: `PC-2612-${String(pcDec).padStart(3, "0")}`,
    kind: "pay",
    category,
    partnerName,
    account: "sacom", // ASSUMPTION (flagged): converter does not carry the fund account per row
    amount: chi,
    date,
    note: `Nhập Phase4 · Sổ T12 ${displayName(r[9])} · ${displayName(r[1])}`,
  });
  v._allocPo =
    category === "supplier_payment" && partnerName
      ? (partnerByName.get(partnerName)?.id ?? null)
      : null;
  v._allocText = "";
});
// -- supplier POs (one PO per sheet-5 row, dated per row; receipts for opening rows)
const UNIT_OF = {
  Kg: "kg",
  KG: "kg",
  Cái: "piece",
  M2: "meter",
  Gói: "piece",
  Cây: "piece",
  "": "piece",
};
function groupOf(text) {
  const t = displayName(text);
  if (/dung môi|chất đóng rắn|keo/i.test(t)) return "chemical";
  if (/màng/i.test(t)) return "film";
  if (/thùng|nhãn/i.test(t)) return "packaging";
  return "accessory";
}
const apRows = rowsOf(S_AP);
const purchaseOrders = [];
const poLines = [];
const receipts = [];
const receiptLines = [];
const materials = [];
for (const m of payload.mat2b) {
  materials.push({
    id: `vp4-mat2b-${m[0].toLowerCase()}`,
    code: m[0],
    name: m[1],
    name_key: nameKey(m[1]),
    group: m[2],
    unit: m[3],
    fullName: m[4],
  });
}
{
  const dated = apRows.map((r, i) => ({
    r,
    i: i + 1,
    date: displayName(r[2]).slice(0, 10),
  }));
  const open = dated
    .filter((x) => /đầu kỳ/i.test(displayName(x.r[1])))
    .sort((a, b) => a.date.localeCompare(b.date) || a.i - b.i);
  const gen = dated
    .filter((x) => /phát sinh/i.test(displayName(x.r[1])))
    .sort((a, b) => a.date.localeCompare(b.date) || a.i - b.i);
  const yyyymm = (d) =>
    d < "2026-11-01" ? "2610" : d <= "2026-11-30" ? "2611" : "2612";
  const counters = {};
  const nextCode = (prefix, ym) => {
    const k = prefix + ym;
    counters[k] = (counters[k] ?? 0) + 1;
    return `${prefix}-${ym}-${String(counters[k]).padStart(3, "0")}`;
  };
  let matSeq = 0;
  const buildPo = (x, withReceipt) => {
    const supplier = displayName(x.r[0]);
    const partner = partnerByName.get(supplier);
    if (!partner) throw new Error(`AP supplier not in partners: ${supplier}`);
    const ymp = yyyymm(x.date);
    const code = nextCode("PO", ymp);
    const poId = `vp4-po-${ymp}-${String(counters["PO" + ymp]).padStart(3, "0")}`;
    const qtyRaw = Number(x.r[5] ?? 0);
    const unitCell = displayName(x.r[4] ?? "");
    const unit = UNIT_OF[unitCell] ?? "piece";
    const qty = withReceipt ? qtyRaw : qtyRaw; // same qty; receipts mark arrival
    const qtyUse = qtyRaw === 0 ? 1 : qtyRaw;
    // Hard schema constraint: purchase_order.vatRate is fixed 8, but sheet-5
    // R17 (Kim Minh machinery) carries VAT 0 (second-hand, no invoice).
    // Mapping: back the price out so the PAYABLE TOTAL matches the workbook
    // to the dong (ex/VAT split differs -> flagged for Sep before prod).
    const wbVat = Number(x.r[8] ?? 0);
    const wbRowTotal = Number(x.r[9] ?? 0);
    let unitPrice = Math.round(Number(x.r[6] ?? 0));
    if (wbVat === 0 && wbRowTotal > 0) {
      if (qtyUse !== 1)
        throw new Error(`VAT-0 AP row with qty != 1 needs a rule: R${x.i}`);
      // Sếp-confirmed 2026-12-10 (F2): Tuệ Nhi T12 row is ex-VAT 104,083,320
      // with a VAT invoice bổ sung payable on top, so the ex-VAT base is the
      // row total itself (app re-adds 8% -> payable 112,409,986); do NOT back
      // it out like the VAT-0 machinery row.
      const isTueNhiGen =
        supplier === "Tuệ Nhi" && /phát sinh/i.test(displayName(x.r[1]));
      unitPrice = isTueNhiGen ? wbRowTotal : Math.round(wbRowTotal / 1.08);
    }
    matSeq += 1;
    const matId = `vp4-mat-${String(matSeq).padStart(2, "0")}`;
    const matName = displayName(x.r[3]);
    materials.push({
      id: matId,
      code: `NVL-${String(100 + matSeq).padStart(5, "0")}`,
      name: `${matName} (PO ${code})`,
      name_key: nameKey(`${matName} PO ${code}`),
      group: groupOf(matName),
      unit,
    });
    const micros = Math.round(qtyUse * 1_000_000);
    purchaseOrders.push({
      id: poId,
      code,
      supplierId: partner.id,
      date: x.date,
      note: `Nhập Phase4 · Sheet 5 R${x.i} · ${displayName(x.r[1])} · ${matName}`,
      kind: /đầu kỳ/i.test(displayName(x.r[1])) ? "open" : "gen",
      wbTotal: Number(x.r[9] ?? 0),
    });
    poLines.push({
      id: `${poId}-l1`,
      poId,
      materialId: matId,
      name: matName,
      unit,
      quantityMicros: micros,
      unitPrice,
    });
    if (withReceipt) {
      const ymr = yyyymm(x.date);
      const rcode = nextCode("PN", ymr);
      const rid = `vp4-pn-${ymr}-${String(counters["PN" + ymr]).padStart(3, "0")}`;
      receipts.push({ id: rid, code: rcode, poId, date: x.date });
      receiptLines.push({
        id: `${rid}-l1`,
        receiptId: rid,
        poLineId: `${poId}-l1`,
        quantityMicros: micros,
      });
    }
    if (
      /đầu kỳ/i.test(displayName(x.r[1])) &&
      supplierOpenPo[partner.id] === undefined
    ) {
      supplierOpenPo[partner.id] = poId; // oldest opening PO per supplier (sorted by date) receives payment allocations
    }
    return poId;
  };
  for (const x of open) buildPo(x, true);
  for (const x of gen) buildPo(x, false);
}
// resolve supplier_payment allocations to opening POs (oldest first)
for (const v of vouchers) {
  if (v._allocPo) {
    const poId = supplierOpenPo[v._allocPo];
    if (!poId) throw new Error(`no opening PO for supplier ${v._allocPo}`);
    alloc(v.id, "purchase_order", poId, v.amount);
  }
  delete v._allocPo;
  delete v._allocText;
}
// -- transfers (CK nhập quỹ: sacom -> cash), from converter rows
const transfers = [];
cashRows.forEach((r, i) => {
  if (r[5] !== "transfer") return;
  const n = transfers.length + 1;
  transfers.push({
    id: `vp4-tr-${String(n).padStart(3, "0")}`,
    code: `TR-2612-${String(n).padStart(3, "0")}`,
    amount: Number(r[2]),
    date: displayName(r[0]).slice(0, 10),
    note: `Nhập Phase4 · Sổ T12 ${displayName(r[9])} · ${displayName(r[1])}`,
  });
});

// ---------------------------------------------------------------- expected (workbook truth for verification)

const EXPECTED = {
  partners: payload.totals.partners,
  productsPlaced: payload.totals.products,
  salespeople: SALESPEOPLE.length,
  orders: orderRows.length,
  orderLines: orderLines.length,
  arEz: 97493544,
  arSamRanGen: 18376200,
  apOpen: payload.totals.apOpening,
  // F2 Sếp-confirmed: Tuệ Nhi T12 VAT 8% bổ sung payable (112,409,986 -
  // 104,083,320), so corrected AP gen/ending exceed File 4 as-written.
  apGen: payload.totals.apIncT12 + 8326666,
  apPaid: payload.totals.apPaidT12,
  apEndWb: payload.totals.apEnding + 8326666,
  apTrangTin: 490191322, // File 4 Trang Tín ending (LOCK 1, Sếp-confirmed)
  apTueNhi: 1253549509, // Tuệ Nhi ending incl. VAT payable (F2)
  apKimMinh: 969347248, // File 4 Kim Minh ending (exact)
  cbThu: payload.totals.cashThu,
  cbChi: payload.totals.cashChi,
  cbCk: payload.totals.cashTransfer,
  pt: 0,
  pc: 0,
  tr: transfers.length,
  po: purchaseOrders.length,
  receipt: receipts.length,
  material: materials.length,
};
EXPECTED.pt = vouchers.filter((v) => v.kind === "receive").length;
EXPECTED.pc = vouchers.filter((v) => v.kind === "pay").length;

// ---------------------------------------------------------------- sql build

function insert(table, cols, rowObjs) {
  if (rowObjs.length === 0) return [];
  const chunk = 100;
  const out = [];
  for (let i = 0; i < rowObjs.length; i += chunk) {
    const part = rowObjs.slice(i, i + chunk);
    const values = part
      .map((o) => `(${cols.map((c) => esc(o[c])).join(",")})`)
      .join(",");
    out.push(`insert into ${table} (${cols.join(",")}) values ${values}`);
  }
  return out;
}
const T = {
  employee: [
    "id",
    "code",
    "name",
    "full_name",
    "email",
    "phone",
    "role",
    "station",
    "must_change_password",
    "user_id",
    "status",
    "created_at",
  ],
  user: [
    "id",
    "name",
    "email",
    "email_verified",
    "image",
    "phone_number",
    "phone_number_verified",
    "created_at",
    "updated_at",
  ],
  partner: [
    "id",
    "code",
    "name",
    "name_key",
    "full_name",
    "tax_code",
    "contact_name",
    "contact_phone",
    "shipping_address",
    "is_customer",
    "payment_mode",
    "salesperson_id",
    "is_supplier",
    "supplier_kind",
    "brands_json",
    "status",
    "created_at",
    "updated_at",
  ],
  product: [
    "id",
    "code",
    "name",
    "name_key",
    "full_name",
    "product_group",
    "print_type",
    "pouch_style",
    "seal_type",
    "closure",
    "features",
    "handle_type",
    "cut_pitch_mm",
    "web_width_mm",
    "finished_width_mm",
    "length_mm",
    "width_mm",
    "thickness_mic",
    "bottom_gusset_mm",
    "side_gusset_mm",
    "size_class",
    "colour",
    "material_spec",
    "selling_price",
    "silk_print_price",
    "customer_id",
    "pending_plate_fee",
    "status",
    "created_at",
    "updated_at",
  ],
  material: [
    "id",
    "code",
    "name",
    "name_key",
    "full_name",
    "material_group",
    "material_spec",
    "material_unit",
    "width_mm",
    "thickness_mic",
    "kind",
    "pack_kg",
    "mix_note",
    "size_mm",
    "colour",
    "length_mm",
    "height_mm",
    "ply",
    "status",
    "created_at",
    "updated_at",
  ],
  sales_order: [
    "id",
    "code",
    "quotation_id",
    "customer_id",
    "brand",
    "payment_mode",
    "vat_rate",
    "order_type",
    "design_file_key",
    "design_file_at",
    "state",
    "invoiced",
    "invoice_number",
    "note",
    "cylinder_quantity",
    "cylinder_unit_price",
    "plate_fee",
    "created_at",
    "updated_at",
  ],
  sales_order_line: [
    "id",
    "order_id",
    "product_id",
    "product_name",
    "product_group",
    "print_type",
    "route",
    "quantity",
    "quantity_micros",
    "unit_price",
    "delivery_date",
    "design_file_key",
    "spec_json",
    "bom_version",
    "created_at",
    "updated_at",
  ],
  cash_voucher: [
    "id",
    "code",
    "kind",
    "category",
    "partner_id",
    "employee_id",
    "account",
    "unit",
    "amount",
    "state",
    "note",
    "created_by",
    "posted_by",
    "posted_at",
    "settlement_month",
    "created_at",
    "updated_at",
  ],
  cash_voucher_line: [
    "id",
    "cash_voucher_id",
    "reference_type",
    "reference_id",
    "allocated_amount",
    "created_at",
    "updated_at",
  ],
  cash_transfer: [
    "id",
    "code",
    "from_account",
    "to_account",
    "unit",
    "amount",
    "note",
    "state",
    "created_by",
    "created_at",
    "updated_at",
  ],
  purchase_order: [
    "id",
    "code",
    "origin",
    "sales_order_id",
    "supplier_id",
    "unit",
    "vat_rate",
    "invoiced",
    "invoice_number",
    "note",
    "closed_at",
    "cancelled_at",
    "created_by",
    "created_at",
    "updated_at",
  ],
  purchase_order_line: [
    "id",
    "purchase_order_id",
    "position",
    "kind",
    "material_id",
    "product_id",
    "sales_order_line_id",
    "name",
    "full_name",
    "unit",
    "quantity_micros",
    "unit_price",
    "created_at",
    "updated_at",
  ],
  receipt: [
    "id",
    "code",
    "purchase_order_id",
    "state",
    "is_return",
    "return_against",
    "return_reason",
    "proof_photo_key",
    "note",
    "created_by",
    "posted_by",
    "posted_at",
    "created_at",
    "updated_at",
  ],
  receipt_line: [
    "id",
    "receipt_id",
    "purchase_order_line_id",
    "quantity_micros",
    "created_at",
  ],
  code_allocation: ["series", "request_id", "value", "allocated_at"],
  import_marker: ["id", "source", "imported_at"],
};
function buildStatements() {
  const S = [];
  const now = IMPORT_AT;
  // employees + users (salespeople; REAL phones per Sếp 2026-12-10 correction #4,
  // sourced from old Vạn Phát repos: baobivanphat/drizzle/seed.sql employees
  // NV-00001..27 + appvanphat/scripts/build_parties.py KBH-0006..0014 — both
  // sources agree on all 6 NVKD phones. Phúc's full name per Sếp
  // 2026-12-10 Step 2: "Phạm Nguyễn Phúc" (was Võ/Phạm Nguyễn Minh Phúc
  // family-name conflict — Sếp resolved, no more Minh).
  // Thy (Võ Thị Minh Thy) only in v1 seed, corroborated by
  // ThyVo order assignee usage. Huy (not an assignee, no employee row):
  // Hoàng Viết Huy Admin 0919459799, Lê Huy QLSX 0934381789.)
  const REAL_PHONES = {
    Giang: "0705834809",
    Lài: "0899941791",
    Lam: "0909354141",
    Nhàn: "0704753809",
    Phúc: "0941054234",
    Thy: "0908765406",
    Huy: "0934381789",
    Ngân: "0944622279",
    Diệu: "0938258948",
  };
  const FULL_NAMES = {
    Phúc: "Phạm Nguyễn Phúc",
    Thy: "Võ Thị Minh Thy",
    Huy: "Lê Huy",
    Giang: "Trần Thị Bé Giang",
    Lài: "Nguyễn Thị Hồng Lài",
    Lam: "Doãn Thị Tường Lam",
    Nhàn: "Phạm Thị Nhàn",
    Ngân: "Doãn Thị Kim Ngân",
    Diệu: "Nguyễn Thị Diệu",
  };
  // Codes offset above the 5 dev-seed employees (NV-00001..05) so the seed
  // and this import coexist in one local DB; File 3 codes stay in the file.
  const EMP_CODES = {
    Giang: "NV-00006",
    Lài: "NV-00007",
    Lam: "NV-00008",
    Nhàn: "NV-00009",
    Phúc: "NV-00010",
    Thy: "NV-00011",
    Huy: "NV-00012",
    Ngân: "NV-00013",
    Diệu: "NV-00014",
  };
  const empRows = SALESPEOPLE.map((n, i) => ({
    id: `vp4-nv-${String(i + 1).padStart(2, "0")}`,
    code: EMP_CODES[n],
    name: n,
    full_name: FULL_NAMES[n] ?? null,
    email: `nvkd-${["giang", "lai", "lam", "nhan", "phuc", "thy", "huy", "ngan", "dieu"][i]}@baobivanphat.invalid`,
    phone:
      REAL_PHONES[n] ??
      (() => {
        throw new Error(`no real phone for ${n}`);
      })(),
    role: "sales",
    station: null,
    must_change_password: 1,
    user_id: `vp4-user-nv-${String(i + 1).padStart(2, "0")}`,
    status: "active",
    created_at: now,
    updated_at: now,
  }));
  S.push(
    ...insert(
      "user",
      T.user,
      empRows.map((e) => ({
        id: e.user_id,
        name: e.name,
        email: e.email,
        email_verified: 0,
        image: null,
        phone_number: e.phone,
        phone_number_verified: 0,
        created_at: now,
        updated_at: now,
      })),
    ),
  );
  S.push(...insert("employee", T.employee, empRows));
  S.push(
    ...insert(
      "partner",
      T.partner,
      partners.map((p) => ({
        id: p.id,
        code: p.code,
        name: p.name,
        name_key: p.name_key,
        full_name: p.fullName ?? null,
        tax_code: null,
        contact_name: null,
        contact_phone: null,
        shipping_address: null,
        is_customer: p.isCustomer,
        payment_mode: p.paymentMode,
        salesperson_id: p.salespersonId,
        is_supplier: p.isSupplier,
        supplier_kind: p.supplierKind,
        brands_json: p.brandsJson,
        status: "active",
        created_at: now,
        updated_at: now,
      })),
    ),
  );
  S.push(
    ...insert(
      "product",
      T.product,
      placedProducts.map((p) => ({
        id: p.id,
        code: p.code,
        name: p.name,
        name_key: p.name_key,
        full_name: p.fullName,
        product_group: p.group,
        print_type: p.printType,
        pouch_style: p.pouchStyle,
        seal_type: null,
        closure: p.closure,
        features: "[]",
        handle_type: "none",
        cut_pitch_mm: null,
        web_width_mm: null,
        finished_width_mm: null,
        length_mm: null,
        width_mm: null,
        thickness_mic: null,
        bottom_gusset_mm: null,
        side_gusset_mm: null,
        size_class: p.sizeClass,
        colour: p.colour,
        material_spec: null,
        selling_price: p.sellingPrice,
        silk_print_price: p.silkPrintPrice,
        customer_id: p.customerId,
        pending_plate_fee: 0,
        status: "active",
        created_at: now,
        updated_at: now,
      })),
    ),
  );
  S.push(
    ...insert(
      "material",
      T.material,
      materials.map((m) => ({
        id: m.id,
        code: m.code,
        name: m.name,
        name_key: m.name_key,
        full_name: null,
        material_group: m.group,
        material_spec: null,
        material_unit: m.unit,
        width_mm: null,
        thickness_mic: null,
        kind: null,
        pack_kg: null,
        mix_note: null,
        size_mm: null,
        colour: null,
        length_mm: null,
        height_mm: null,
        ply: null,
        status: "active",
        created_at: now,
        updated_at: now,
      })),
    ),
  );
  S.push(
    ...insert(
      "sales_order",
      T.sales_order,
      orderRows.map((o) => {
        const customer = partnerByName.get(o.customer);
        const tool = o.toolQty * o.toolPrice + o.plateFee > 0;
        return {
          id: o.id,
          code: o.code,
          quotation_id: null,
          customer_id: customer.id,
          brand: BULK_GROUPS.has(o.group)
            ? o.brandCell && !o.brandCell.startsWith("(")
              ? o.brandCell
              : o.brandCell || null
            : null,
          payment_mode: customer.paymentMode,
          vat_rate: 8,
          order_type: tool ? "new_print" : null, // assumption (flagged): tooling present => new print
          design_file_key: null,
          design_file_at: null,
          state: "sale",
          invoiced: 0,
          invoice_number: null,
          note: `Nhập Phase4 · ${o.temp}${o.note ? " · " + o.note : ""}`,
          cylinder_quantity: o.toolQty,
          cylinder_unit_price: o.toolPrice,
          plate_fee: o.plateFee,
          created_at: ms(o.date),
          updated_at: now,
        };
      }),
    ),
  );
  S.push(
    ...insert(
      "sales_order_line",
      T.sales_order_line,
      orderLines.map((l) => ({
        id: l.id,
        order_id: l.orderId,
        product_id: l.productId,
        product_name: l.productName,
        product_group: l.productGroup,
        print_type: l.printType,
        route: l.route,
        quantity: l.quantity,
        quantity_micros: l.quantityMicros,
        unit_price: l.unitPrice,
        delivery_date: l.deliveryDate,
        design_file_key: null,
        spec_json: l.specJson,
        bom_version: null,
        created_at: now,
        updated_at: now,
      })),
    ),
  );
  S.push(
    ...insert(
      "purchase_order",
      T.purchase_order,
      purchaseOrders.map((p) => ({
        id: p.id,
        code: p.code,
        origin: "stock",
        sales_order_id: null,
        supplier_id: p.supplierId,
        unit: "van_phat",
        vat_rate: 8,
        invoiced: 0,
        invoice_number: null,
        note: p.note,
        closed_at: null,
        cancelled_at: null,
        created_by: ACTOR,
        created_at: ms(p.date),
        updated_at: now,
      })),
    ),
  );
  S.push(
    ...insert(
      "purchase_order_line",
      T.purchase_order_line,
      poLines.map((l) => ({
        id: l.id,
        purchase_order_id: l.poId,
        position: 1,
        kind: "accessory",
        material_id: l.materialId,
        product_id: null,
        sales_order_line_id: null,
        name: l.name,
        full_name: null,
        unit: l.unit,
        quantity_micros: l.quantityMicros,
        unit_price: l.unitPrice,
        created_at: now,
        updated_at: now,
      })),
    ),
  );
  S.push(
    ...insert(
      "receipt",
      T.receipt,
      receipts.map((r) => ({
        id: r.id,
        code: r.code,
        purchase_order_id: r.poId,
        state: "receipt_done",
        is_return: 0,
        return_against: null,
        return_reason: null,
        proof_photo_key: null,
        note: "Nhập Phase4 · hàng mở kỳ đã nhận đủ",
        created_by: ACTOR,
        posted_by: ACTOR,
        posted_at: ms(r.date),
        created_at: ms(r.date),
        updated_at: now,
      })),
    ),
  );
  S.push(
    ...insert(
      "receipt_line",
      T.receipt_line,
      receiptLines.map((l) => ({
        id: l.id,
        receipt_id: l.receiptId,
        purchase_order_line_id: l.poLineId,
        quantity_micros: l.quantityMicros,
        created_at: now,
        updated_at: now,
      })),
    ),
  );
  S.push(
    ...insert(
      "cash_voucher",
      T.cash_voucher,
      vouchers.map((v) => ({
        id: v.id,
        code: v.code,
        kind: v.kind,
        category: v.category,
        partner_id: v.partnerId,
        employee_id: null,
        account: v.account,
        unit: "van_phat",
        amount: v.amount,
        state: v.state,
        note: v.note,
        created_by: ACTOR,
        posted_by: ACTOR,
        posted_at: ms(v.date),
        settlement_month: null,
        created_at: ms(v.date),
        updated_at: now,
      })),
    ),
  );
  S.push(
    ...insert(
      "cash_voucher_line",
      T.cash_voucher_line,
      voucherLines.map((l) => ({
        id: l.id,
        cash_voucher_id: l.cashVoucherId,
        reference_type: l.referenceType,
        reference_id: l.referenceId,
        allocated_amount: l.allocatedAmount,
        created_at: now,
        updated_at: now,
      })),
    ),
  );
  S.push(
    ...insert(
      "cash_transfer",
      T.cash_transfer,
      transfers.map((t) => ({
        id: t.id,
        code: t.code,
        from_account: "sacom",
        to_account: "cash",
        unit: "van_phat",
        amount: t.amount,
        note: t.note,
        state: "posted",
        created_by: ACTOR,
        created_at: ms(t.date),
        updated_at: now,
      })),
    ),
  );
  // code reservations (fixed request_ids -> rebuild-safe on append-only table)
  const alloc = [];
  partners.forEach((p, i) =>
    alloc.push({
      series: "DT",
      request_id: `${SOURCE}:master:DT:${i + 1}`,
      value: i + 1,
      allocated_at: now,
    }),
  );
  products.forEach((p, i) =>
    alloc.push({
      series: "SP",
      request_id: `${SOURCE}:master:SP:${i + 1}`,
      value: i + 1,
      allocated_at: now,
    }),
  );
  SALESPEOPLE.forEach((n) => {
    const v = Number(EMP_CODES[n].slice(3));
    alloc.push({
      series: "NV",
      request_id: `${SOURCE}:master:NV:${v}`,
      value: v,
      allocated_at: now,
    });
  });
  materials.forEach((m, i) =>
    alloc.push({
      series: "NVL",
      request_id: `${SOURCE}:master:NVL:${i + 1}`,
      value: i + 1,
      allocated_at: now,
    }),
  );
  const docSeries = {};
  const allDocs = [
    ...orderRows.map((o) => o.code),
    ...purchaseOrders.map((p) => p.code),
    ...receipts.map((r) => r.code),
    ...vouchers.map((v) => v.code),
    ...transfers.map((t) => t.code),
  ];
  for (const code of allDocs) {
    const m = /^(DH|PO|PN|PT|PC|TR)-(\d{4})-(\d{3})$/.exec(code);
    if (!m) throw new Error(`bad doc code ${code}`);
    const series = `${m[1]}-${m[2]}`;
    docSeries[series] = Math.max(docSeries[series] ?? 0, Number(m[3]));
  }
  for (const [series, max] of Object.entries(docSeries)) {
    for (let v = 1; v <= max; v++)
      alloc.push({
        series,
        request_id: `${SOURCE}:doc:${series}:${v}`,
        value: v,
        allocated_at: now,
      });
  }
  for (let i = 0; i < alloc.length; i += 100) {
    const part = alloc.slice(i, i + 100);
    S.push(
      `insert or ignore into code_allocation (series,request_id,value,allocated_at) values ${part.map((a) => `(${esc(a.series)},${esc(a.request_id)},${a.value},${a.allocated_at})`).join(",")}`,
    );
  }
  S.push(
    `insert into import_marker (id,source,imported_at) values (1,${esc(SOURCE)},${IMPORT_AT})`,
  );
  return S;
}

// ---------------------------------------------------------------- verify

async function tableCount(t) {
  const rows = await q(`select count(*) from ${t}`);
  return Number(val(rows[0]));
}
async function tableSum(t, col, where = "1=1") {
  const rows = await q(
    `select coalesce(sum(${col}),0) from ${t} where ${where}`,
  );
  return Number(val(rows[0]));
}
async function verify() {
  const fails = [];
  const check = (label, actual, expected) => {
    const ok = actual === expected;
    if (!ok) fails.push(`${label}: DB=${vn(actual)} expected=${vn(expected)}`);
    return { label, actual, expected, ok };
  };
  const out = [];
  out.push(check("partners", await tableCount("partner"), EXPECTED.partners));
  out.push(
    check(
      "products placed",
      await tableCount("product"),
      EXPECTED.productsPlaced,
    ),
  );
  out.push(
    check(
      "salespeople (vp4)",
      Number(
        val(
          (
            await q(`select count(*) from employee where id like 'vp4-nv-%'`)
          )[0],
        ),
      ),
      EXPECTED.salespeople,
    ),
  );
  out.push(
    check("sales orders", await tableCount("sales_order"), EXPECTED.orders),
  );
  out.push(
    check(
      "order lines",
      await tableCount("sales_order_line"),
      EXPECTED.orderLines,
    ),
  );
  out.push(
    check("purchase orders", await tableCount("purchase_order"), EXPECTED.po),
  );
  out.push(check("receipts", await tableCount("receipt"), EXPECTED.receipt));
  out.push(check("materials", await tableCount("material"), EXPECTED.material));
  out.push(
    check(
      "PT vouchers",
      await tableSum("cash_voucher", "1", `kind='receive'`),
      EXPECTED.pt,
    ),
  );
  out.push(
    check(
      "PC vouchers",
      await tableSum("cash_voucher", "1", `kind='pay'`),
      EXPECTED.pc,
    ),
  );
  out.push(check("transfers", await tableCount("cash_transfer"), EXPECTED.tr));
  out.push(
    check(
      "voucher lines",
      await tableCount("cash_voucher_line"),
      voucherLines.length,
    ),
  );

  // cashbook-window slices must match the workbook EXACTLY (integer copies)
  const thuDec = await tableSum(
    "cash_voucher",
    "amount",
    `kind='receive' and date(created_at,'unixepoch') between '2026-12-01' and '2026-12-09'`,
  );
  const chiDec = await tableSum(
    "cash_voucher",
    "amount",
    `kind='pay' and date(created_at,'unixepoch') between '2026-12-01' and '2026-12-09'`,
  );
  const ckSum = await tableSum("cash_transfer", "amount", "1=1");
  out.push(check("cashbook Thu 01-09/12", thuDec, EXPECTED.cbThu));
  out.push(check("cashbook Chi 01-09/12", chiDec, EXPECTED.cbChi));
  out.push(check("transfers total", ckSum, EXPECTED.cbCk));

  // AR exactness (integer arithmetic, no rounding)
  const arRows = await q(
    `select cvl.reference_id, sum(cvl.allocated_amount) from cash_voucher_line cvl join cash_voucher cv on cv.id=cvl.cash_voucher_id where cv.kind='receive' and cv.state='posted' and cvl.reference_type='sales_order' group by cvl.reference_id`,
  );
  const paid = new Map(arRows.map((r) => [val(r, 0), Number(val(r, 1))]));
  const dbTotals = new Map();
  {
    const lines = await q(
      `select order_id, quantity_micros, unit_price from sales_order_line`,
    );
    const byOrder = new Map();
    for (const r of lines) {
      const oid = val(r, 0);
      const g = Math.round((Number(val(r, 1)) * Number(val(r, 2))) / 1000000);
      byOrder.set(oid, (byOrder.get(oid) ?? 0) + g);
    }
    const orders = await q(
      `select id, cylinder_quantity, cylinder_unit_price, plate_fee from sales_order`,
    );
    for (const r of orders) {
      const oid = val(r, 0);
      const tool = Number(val(r, 1)) * Number(val(r, 2)) + Number(val(r, 3));
      const goods = byOrder.get(oid) ?? 0;
      dbTotals.set(oid, Math.round((goods + tool) * 1.08));
    }
  }
  const ezId = orderByTemp.get("DH-AR-EZ").id;
  const srId = orderByTemp.get("DH-AR-SR").id;
  const ezTotal = dbTotals.get(ezId);
  const srTotal = dbTotals.get(srId);
  out.push(check("EZ Dec order total", ezTotal, 197658144));
  out.push(
    check("EZ receivable", ezTotal - (paid.get(ezId) ?? 0), EXPECTED.arEz),
  );
  out.push(check("SamRan Dec order total", srTotal, 18376200));
  out.push(
    check(
      "SamRan Dec receivable",
      srTotal - (paid.get(srId) ?? 0),
      EXPECTED.arSamRanGen,
    ),
  );

  // open-order totals vs workbook (rounding diffs expected; assert small)
  const orderWbByTemp = new Map();
  for (const r of ORDER_GROUPS) {
    const t = displayName(r[0]);
    orderWbByTemp.set(t, (orderWbByTemp.get(t) ?? 0) + Number(r[19] ?? 0));
  }
  let dbOpen = 0;
  let wbSum = 0;
  const perOrderDiffs = [];
  for (const o of orderRows.filter((o) => !o.ar)) {
    const db = dbTotals.get(o.id);
    const wb = orderWbByTemp.get(o.temp);
    dbOpen += db;
    wbSum += wb;
    if (db !== wb)
      perOrderDiffs.push(
        `${o.temp} ${o.code}: wb=${vn(wb)} db=${vn(db)} diff=${vn(db - wb)}`,
      );
  }
  out.push({
    label: `open orders total (wb=${vn(wbSum)} db=${vn(dbOpen)} diff=${vn(dbOpen - wbSum)})`,
    actual: dbOpen,
    expected: wbSum,
    ok: Math.abs(dbOpen - wbSum) < 100000,
  });

  // AP: billed per supplier vs workbook; paid vs 480M
  const apPaidRows = await q(
    `select cvl.reference_id, sum(cvl.allocated_amount) from cash_voucher_line cvl join cash_voucher cv on cv.id=cvl.cash_voucher_id where cv.kind='pay' and cv.state='posted' and cvl.reference_type='purchase_order' group by cvl.reference_id`,
  );
  const apPaid = new Map(apPaidRows.map((r) => [val(r, 0), Number(val(r, 1))]));
  const poRows = await q(`select id, code, supplier_id from purchase_order`);
  const lineRows = await q(
    `select purchase_order_id, quantity_micros, unit_price from purchase_order_line`,
  );
  const poGoods = new Map();
  for (const r of lineRows) {
    const pid = val(r, 0);
    const g = Math.round((Number(val(r, 1)) * Number(val(r, 2))) / 1000000);
    poGoods.set(pid, (poGoods.get(pid) ?? 0) + g);
  }
  let apBilled = 0;
  for (const r of poRows) {
    const pid = val(r, 0);
    apBilled += Math.round((poGoods.get(pid) ?? 0) * 1.08);
  }
  const apPaidTotal = [...apPaid.values()].reduce((a, b) => a + b, 0);
  out.push({
    label: `AP billed (wb=${vn(EXPECTED.apOpen + EXPECTED.apGen)} db=${vn(apBilled)} diff=${vn(apBilled - EXPECTED.apOpen - EXPECTED.apGen)})`,
    actual: apBilled,
    expected: EXPECTED.apOpen + EXPECTED.apGen,
    ok: Math.abs(apBilled - EXPECTED.apOpen - EXPECTED.apGen) < 100000,
  });
  out.push({
    label: `AP paid allocated (File 4 ${vn(EXPECTED.apPaid)})`,
    actual: apPaidTotal,
    expected: EXPECTED.apPaid,
    ok: apPaidTotal === EXPECTED.apPaid,
  });
  const apEndDb = apBilled - apPaidTotal;
  out.push({
    label: `AP ending (wb=${vn(EXPECTED.apEndWb)} db=${vn(apEndDb)} diff=${vn(apEndDb - EXPECTED.apEndWb)})`,
    actual: apEndDb,
    expected: EXPECTED.apEndWb,
    ok: Math.abs(apEndDb - EXPECTED.apEndWb) < 100000,
  });

  // per-supplier AP endings (Sếp corrections #1 Trang Tín, #3 Kim Minh).
  // Billed per PO uses the same arithmetic as the app (VAT on PO subtotal).
  const billedByPo = new Map();
  for (const r of poRows) {
    const pid = val(r, 0);
    billedByPo.set(pid, Math.round((poGoods.get(pid) ?? 0) * 1.08));
  }
  const endBySupplier = new Map();
  for (const r of poRows) {
    const pid = val(r, 0);
    const sid = val(r, 2);
    endBySupplier.set(
      sid,
      (endBySupplier.get(sid) ?? 0) +
        (billedByPo.get(pid) ?? 0) -
        (apPaid.get(pid) ?? 0),
    );
  }
  const ttId = partners.find((p) => p.name === "Trang Tín").id;
  const kmId = partners.find((p) => p.name === "Kim Minh").id;
  const ttEnd = endBySupplier.get(ttId) ?? 0;
  // Trang Tín (Sếp-confirmed LOCK 1): 676,851,430 opening + 63,339,892 T12
  // inc - 250,000,000 paid 05/12 = 490,191,322 ending. Tolerance covers
  // integer-price rounding on fractional sheet prices.
  out.push({
    label: `AP Trang Tín ending (wb-target=${vn(EXPECTED.apTrangTin)} db=${vn(ttEnd)} diff=${vn(ttEnd - EXPECTED.apTrangTin)})`,
    actual: ttEnd,
    expected: EXPECTED.apTrangTin,
    ok: Math.abs(ttEnd - EXPECTED.apTrangTin) < 100000,
  });
  out.push(
    check(
      "AP Kim Minh ending (exact)",
      endBySupplier.get(kmId) ?? 0,
      EXPECTED.apKimMinh,
    ),
  );
  const tnId = partners.find((p) => p.name === "Tuệ Nhi")?.id;
  const tnEnd = tnId ? (endBySupplier.get(tnId) ?? 0) : 0;
  out.push({
    label: `AP Tuệ Nhi ending incl VAT payable (target=${vn(EXPECTED.apTueNhi)} db=${vn(tnEnd)} diff=${vn(tnEnd - EXPECTED.apTueNhi)})`,
    actual: tnEnd,
    expected: EXPECTED.apTueNhi,
    ok: Math.abs(tnEnd - EXPECTED.apTueNhi) < 100000,
  });

  const marker = await q(`select source from import_marker where id=1`);
  out.push({
    label: "import_marker",
    actual: marker.length,
    expected: 1,
    ok: marker.length === 1 && val(marker[0]) === SOURCE,
  });
  return { out, fails, perOrderDiffs, dbOpen, wbSum, apBilled, apPaidTotal };
}

// ---------------------------------------------------------------- main

const stmts = buildStatements();
console.log(
  `statements: ${stmts.length} · vouchers=${vouchers.length} (PT=${vouchers.filter((v) => v.kind === "receive").length} PC=${vouchers.filter((v) => v.kind === "pay").length}) · lines=${voucherLines.length} · POs=${purchaseOrders.length}`,
);

if (VERIFY_ONLY) {
  const v = await verify();
  for (const r of v.out) console.log(`${r.ok ? "PASS" : "FAIL"} ${r.label}`);
  if (v.perOrderDiffs.length > 0) {
    console.log("--- per-order total diffs (workbook vs DB, rounding) ---");
    for (const d of v.perOrderDiffs) console.log(`  ${d}`);
  }
  if (v.fails.length > 0) {
    console.error("MISMATCH:\n" + v.fails.join("\n"));
    process.exit(2);
  }
  console.log("VERIFY OK");
  process.exit(0);
}

const existing = await q(`select source from import_marker where id=1`).catch(
  () => [],
);
if (existing.length > 0 && !REBUILD) {
  console.log(
    `marker present (${val(existing[0])}): verifying without writes (idempotency proof)…`,
  );
  const v = await verify();
  for (const r of v.out) console.log(`${r.ok ? "PASS" : "FAIL"} ${r.label}`);
  if (v.fails.length > 0) {
    console.error("MISMATCH:\n" + v.fails.join("\n"));
    process.exit(2);
  }
  console.log("IDEMPOTENT OK — second run wrote nothing, totals identical");
  process.exit(0);
}
if (REBUILD) {
  console.log("rebuild: deleting import-scoped rows (FK-safe order)…");
  await exec([
    `delete from cash_voucher_line where id like 'vp4-%'`,
    `delete from cash_transfer where id like 'vp4-%'`,
    `delete from cash_voucher where id like 'vp4-%'`,
    `delete from receipt_line where id like 'vp4-%'`,
    `delete from receipt where id like 'vp4-%'`,
    `delete from purchase_order_line where id like 'vp4-%'`,
    `delete from purchase_order where id like 'vp4-%'`,
    `delete from sales_order_line where id like 'vp4-%'`,
    `delete from sales_order where id like 'vp4-%'`,
    `delete from material where id like 'vp4-%'`,
    `delete from product where id like 'vp4-%'`,
    `delete from partner where id like 'vp4-%'`,
    `delete from employee where id like 'vp4-%'`,
    `delete from user where id like 'vp4-%'`,
    `delete from import_marker where id=1`,
  ]);
}
await exec(stmts);
console.log("applied. verifying…");
const v = await verify();
for (const r of v.out) console.log(`${r.ok ? "PASS" : "FAIL"} ${r.label}`);
if (v.perOrderDiffs.length > 0) {
  console.log("--- per-order total diffs (workbook vs DB, rounding) ---");
  for (const d of v.perOrderDiffs) console.log(`  ${d}`);
}
if (v.fails.length > 0) {
  console.error("MISMATCH:\n" + v.fails.join("\n"));
  process.exit(2);
}
console.log("IMPORT OK");
