#!/usr/bin/env node
// Phase 4 — converter: Sếp-approved 6 separated files -> one JSON payload
// for scripts/phase4-6files-import.mjs, plus a reconciliation summary.
// Stdlib-only xlsx reader (shells out to `unzip`); no new npm dependency.
//
// Usage:
//   node scripts/phase4-6files-convert.mjs <dir-with-6-xlsx> <out.json>
//
// Mapping decisions live in docs/proof/phase4-6files/RECONCILIATION.md;
// inferred mappings are flagged there, never silently invented here.

import { execFileSync } from "node:child_process";
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import path from "node:path";

// ---------------------------------------------------------------- xlsx read

function unzipText(zipPath, part) {
  try {
    return execFileSync("unzip", ["-p", zipPath, part], { encoding: "utf8" });
  } catch {
    return null;
  }
}
const unesc = (s) =>
  s
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&quot;", '"')
    .replaceAll("&apos;", "'")
    .replaceAll("&amp;", "&");
function sharedStrings(zipPath) {
  const xml = unzipText(zipPath, "xl/sharedStrings.xml");
  if (!xml) return [];
  return [...xml.matchAll(/<si>([\s\S]*?)<\/si>/g)].map((m) =>
    [...m[1].matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)]
      .map((t) => unesc(t[1]))
      .join(""),
  );
}
function sheetNames(zipPath) {
  const wb = unzipText(zipPath, "xl/workbook.xml") ?? "";
  const rels = unzipText(zipPath, "xl/_rels/workbook.xml.rels") ?? "";
  const relMap = new Map(
    [...rels.matchAll(/<Relationship\b[^>]*\/>/g)].map((m) => {
      const id = /Id="([^"]+)"/.exec(m[0])?.[1];
      const target = /Target="([^"]+)"/.exec(m[0])?.[1];
      return [id, target];
    }),
  );
  return [...wb.matchAll(/<sheet[^>]*name="([^"]+)"[^>]*r:id="([^"]+)"/g)].map(
    (m) => ({
      name: unesc(m[1]),
      part: (() => {
        const t = relMap.get(m[2]) ?? "";
        return t.startsWith("/") ? t.slice(1) : "xl/" + t;
      })(),
    }),
  );
}
const colOf = (ref) => {
  const letters = ref.replace(/[^A-Z]/g, "");
  let n = 0;
  for (const ch of letters) n = n * 26 + (ch.charCodeAt(0) - 64);
  return n - 1;
};
function readSheet(zipPath, part, shared) {
  const xml = unzipText(zipPath, part) ?? "";
  const rows = [];
  for (const rm of xml.matchAll(/<row[^>]*>([\s\S]*?)<\/row>/g)) {
    const row = [];
    for (const cm of rm[1].matchAll(/<c\s+([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const attrs = cm[1];
      const body = cm[2] ?? "";
      const ref = /r="([A-Z]+\d+)"/.exec(attrs)?.[1] ?? "";
      const t = /t="([^"]+)"/.exec(attrs)?.[1] ?? "";
      const vm = /<v>([\s\S]*?)<\/v>/.exec(body)?.[1];
      const im = /<t[^>]*>([\s\S]*?)<\/t>/.exec(body)?.[1];
      let v = null;
      if (t === "s" && vm !== undefined) v = shared[Number(vm)] ?? null;
      else if (t === "inlineStr" && im !== undefined) v = unesc(im);
      else if (t === "str" && vm !== undefined) v = unesc(vm);
      else if (vm !== undefined) {
        const num = Number(vm);
        v = Number.isFinite(num) ? num : unesc(vm);
      }
      row[colOf(ref)] = v;
    }
    rows.push(row);
  }
  return rows;
}
function loadBook(dir, file) {
  const zipPath = path.join(dir, file);
  const shared = sharedStrings(zipPath);
  const sheets = {};
  for (const s of sheetNames(zipPath))
    sheets[s.name] = readSheet(zipPath, s.part, shared);
  return sheets;
}
// data rows below the header row (located by marker cell; blank rows may be
// omitted from sheet XML, so a fixed row number is unreliable)
const dataOf = (rows, marker) => {
  const all = rows ?? [];
  const idx = all.findIndex((r) =>
    r.some((c) => typeof c === "string" && c.includes(marker)),
  );
  if (idx === -1) throw new Error(`header marker not found: ${marker}`);
  return all
    .slice(idx + 1)
    .filter((r) => r.some((c) => c !== null && c !== "" && c !== undefined));
};

// ---------------------------------------------------------------- utils

const str = (v) =>
  (v === null || v === undefined ? "" : String(v).trim()).normalize("NFC");
const fold = (s) =>
  str(s)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replaceAll("đ", "d")
    .replaceAll("Đ", "D")
    .toLowerCase();
const num = (v) =>
  typeof v === "number" ? v : Number(String(v ?? "").replaceAll(",", "")) || 0;
const isoDate = (v) => {
  const s = str(v);
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(s);
  if (m) return `${m[3]}-${m[2]}-${m[1]}`;
  const m2 = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
  return m2 ? s.slice(0, 10) : s;
};
const PAY_MODE = {
  "Công nợ": "credit",
  "Trả trước": "prepaid",
  "Trả sau": "postpaid",
};
const SUPPLIER_KIND = {
  "NCC màng in": "printed_film",
  "NCC vật tư": "material",
  "Cơ sở in lụa": "silk",
};
const GROUP = {
  "Tui NGCS": "tui_ngcs",
  "Tui mang don": "single_film_pouch",
  "Mang cuon ghep": "laminated_roll",
  "Tui mang ghep": "laminated_pouch",
};
const PRINT = {
  "In lua": "silk_screen",
  "In truc": "rotogravure",
  "In san": "silk_screen",
  "Khong truc": "offset",
};
const COLOUR = {
  Den: "black",
  Do: "red",
  Hong: "pink",
  Tim: "purple",
  "Xanh Duong": "blue",
  Vang: "yellow",
  Trang: "white",
};
function sizeColour(sizeText, colourText) {
  const sizeRaw = str(sizeText);
  const size = /^Lon/i.test(sizeRaw)
    ? "large"
    : /^Trung/i.test(sizeRaw)
      ? "medium"
      : /^Nho/i.test(sizeRaw)
        ? "small"
        : null;
  let colour = COLOUR[str(colourText)] ?? null;
  if (!colour && /^Xanh$/i.test(str(colourText)))
    colour = size === "large" ? "sea_blue" : "blue"; // bare Xanh Lớn = Đam mê/sea_blue per Step-2 precedent
  return { size, colour };
}
const MAT_GROUP = (text) => {
  const t = fold(text);
  if (/dung moi|chat dong ran|keo|hoa chat/.test(t)) return "chemical";
  if (/mang/.test(t)) return "film";
  if (/thung|nhan|tem/.test(t)) return "packaging";
  return "accessory";
};
function chiCategory(row) {
  // row: file5 cols 3 (phan loai) + 8 (dien giai)
  const kind = str(row[3]);
  if (kind === "Chi trả công nợ NCC") return "supplier_payment";
  if (kind === "Chi khác") return "other";
  const t = fold(row[8]);
  if (/cuoc|phi van chuyen|van chuyen|boc xep/.test(t)) return "logistics";
  if (
    /phu kien|thiet bi|may|dao|lo|khuon/.test(t) &&
    !/may in|may colu/.test(t)
  )
    return "tools_purchase";
  return "operations";
}

// ---------------------------------------------------------------- main

const dir = process.argv[2];
const outPath = process.argv[3];
if (!dir || !outPath) {
  console.error(
    "usage: node scripts/phase4-6files-convert.mjs <dir> <out.json>",
  );
  process.exit(1);
}
const files = readdirSync(dir)
  .filter((f) => f.endsWith(".xlsx"))
  .sort();
const pick = (prefix) => files.find((f) => f.startsWith(prefix));
const b1 = loadBook(dir, pick("01_"));
const b2 = loadBook(dir, pick("02_"));
const b2mat = loadBook(dir, pick("02B_"));
const b3 = loadBook(dir, pick("03_"));
const b4 = loadBook(dir, pick("04_"));
const b5 = loadBook(dir, pick("05_"));

const flags = [];
const flag = (text) => flags.push(text);

// -- partners (file 1, header row 4)
const partnerRowsRaw = dataOf(b1["1_DOI_TAC_CHUAN"], "Mã đối tác");
const partner = partnerRowsRaw.map((r) => [
  str(r[0]), // ma DT (file)
  str(r[1]), // ten ngan -> partner name
  str(r[3]) === "Có" ? "Có" : "Không",
  str(r[4]) === "Có" ? "Có" : "Không",
  "", // NVKD (file 1 has none; orders carry NV)
  PAY_MODE[str(r[6])] ??
    (() => {
      throw new Error(`payment mode: ${r[6]}`);
    })(),
  str(r[4]) === "Có" ? (SUPPLIER_KIND[str(r[5])] ?? "material") : "",
  str(r[2]), // ten day du -> full_name
]);
const partnerByCode = new Map(
  partnerRowsRaw.map((r, i) => [str(r[0]), partner[i]]),
);
const partnerByFold = new Map(
  partnerRowsRaw.map((r) => [fold(r[1]), str(r[1])]),
);
const resolvePartnerName = (name) => {
  const exact = partnerByCode.get(str(name));
  if (exact) return exact[1];
  return partnerByFold.get(fold(name)) ?? null;
};

// -- products (file 2, header row 4)
const productRowsRaw = dataOf(b2["1_SAN_PHAM_CHUAN"], "Ma SP");
const product = productRowsRaw.map((r) => {
  const { size, colour } = sizeColour(r[7], r[8]);
  let owner = str(r[6]);
  if (fold(owner).replaceAll(/[()]/g, "").trim() === "dung chung")
    owner = "(Dùng chung)";
  else {
    const resolved = resolvePartnerName(owner);
    if (!resolved)
      throw new Error(`product owner not in file1: ${owner} (${r[0]})`);
    owner = resolved;
  }
  return [
    str(r[0]),
    GROUP[str(r[3])] ??
      (() => {
        throw new Error(`product group: ${r[3]}`);
      })(),
    PRINT[str(r[9])] ??
      (() => {
        throw new Error(`print type: ${r[9]}`);
      })(),
    str(r[2]),
    str(r[1]),
    str(r[4]),
    num(r[11]),
    owner,
    size,
    colour,
  ];
});
const productByCode = new Map(product.map((p) => [p[0], p]));

// -- materials master (file 2B, header row 4)
const matRowsRaw = dataOf(b2mat["1_VAT_TU_CHUAN"], "Mã NVL");
const MAT_UNIT = (text) => {
  const t = fold(text);
  if (/meter/.test(t)) return "meter";
  if (/kg/.test(t)) return "kg";
  return "piece";
};
const mat2b = matRowsRaw.map((r) => [
  str(r[0]),
  str(r[1]),
  MAT_GROUP(r[3]),
  MAT_UNIT(r[4]),
  str(r[2]),
]);

// -- employees (file 3 sheet 1, header row 4)
const employee = dataOf(b3["1_NHAN_VIEN"], "Ma NV").map((r) => [
  str(r[0]),
  str(r[1]),
  str(r[2]),
  str(r[3]),
]);

// -- orders (file 3 sheet 2, header row 4): San pham lines become order lines;
// Phi truc/khuon lines aggregate into the order head (cylinder / plate fee).
const orderRaw = dataOf(b3["2_DON_HANG_DANG_MO"], "Mã đơn");
const heads = new Map();
for (const r of orderRaw) {
  const code = str(r[0]);
  if (!heads.has(code)) {
    heads.set(code, {
      code,
      date: isoDate(r[1]),
      customer: resolvePartnerName(r[3]),
      nv: str(r[4]),
      brand: str(r[15]),
      deposit: num(r[14]),
      toolQty: 0,
      toolPrice: 0,
      plateFee: 0,
      lines: [],
    });
    if (!heads.get(code).customer)
      throw new Error(`order customer not in file1: ${r[3]} (${code})`);
  }
  const h = heads.get(code);
  if (str(r[7]) === "Phi truc in") {
    h.toolQty += num(r[9]);
    h.toolPrice = Math.round(num(r[10]));
    h.inclVat = (h.inclVat ?? 0) + num(r[13]);
  } else if (str(r[7]) === "Phi khuon in") {
    h.plateFee += Math.round(num(r[9]) * num(r[10]));
    h.inclVat = (h.inclVat ?? 0) + num(r[13]);
  } else if (str(r[7]) === "San pham") {
    const p = productByCode.get(str(r[6]));
    if (!p)
      throw new Error(`order line product not in file2: ${r[6]} (${code})`);
    h.lines.push(r);
    h.inclVat = (h.inclVat ?? 0) + num(r[13]);
  } else {
    throw new Error(`unknown order line type: ${r[7]} (${code})`);
  }
}
const order = [];
for (const h of heads.values()) {
  let firstLine = true;
  for (const r of h.lines) {
    const p = productByCode.get(str(r[6]));
    order.push([
      h.code,
      "",
      h.date,
      h.customer,
      h.nv,
      p[1],
      p[2],
      h.brand,
      p[3],
      p[4],
      str(r[8]),
      num(r[9]),
      "",
      "",
      num(r[10]),
      "",
      h.toolQty,
      h.toolPrice,
      h.plateFee,
      firstLine ? (h.inclVat ?? 0) : 0,
      "",
      "",
      h.deposit,
      str(r[18]),
    ]);
    firstLine = false;
  }
}

// -- AR (file 4 sheet 1, header row 4): opening + T12 movement per customer.
// Old-format rows: [customer, phan loai, date, dien giai, dvt, qty, price, thanh tien, vat, tong, da thu, ghi chu]
const arRowsRaw = dataOf(b4["1_CONG_NO_PHAI_THU_KH"], "Mã DT");
const arAgg = arRowsRaw.map((r) => ({
  code: str(r[0]),
  name: resolvePartnerName(r[0]) ?? str(r[1]),
  opening: num(r[6]),
  incT12: num(r[7]),
  paidT12: num(r[8]),
  ending: num(r[9]),
}));

// -- AP (file 4 sheet 2, header row 4): one PO per row (opening or T12 gen).
// [supplier, ", dau ky"/"phat sinh" marker, date, description, unit, qty, price, thanh tien, vat, tong, da chi, ghi chu]
const apRowsRaw = dataOf(b4["2_CONG_NO_PHAI_TRA_NCC"], "Mã DT");
const ap = [];
const apAgg = [];
for (const r of apRowsRaw) {
  const supplier = resolvePartnerName(r[0]);
  if (!supplier) throw new Error(`AP supplier not in file1: ${r[0]}`);
  const desc = str(r[3]).slice(0, 120);
  const opening = num(r[4]),
    inc = num(r[5]),
    paid = num(r[6]),
    ending = num(r[7]);
  apAgg.push({
    code: str(r[0]),
    name: supplier,
    opening,
    incT12: inc,
    paidT12: paid,
    ending,
  });
  if (opening > 0)
    ap.push([
      supplier,
      "Mở đầu kỳ 01/12",
      "2026-11-30",
      desc,
      "Cái",
      1,
      0,
      0,
      0,
      opening,
      0,
      "Gộp đầu kỳ File 4 (ngày gốc không có trong file)",
    ]);
  if (inc > 0)
    ap.push([
      supplier,
      "Phát sinh T12",
      "2026-12-05",
      desc,
      "Cái",
      1,
      0,
      0,
      0,
      inc,
      0,
      "Gộp phát sinh T12 File 4 (ngày gốc không có trong file)",
    ]);
}

// -- cashbook (file 5, header row 4): old cols + decision cols 5..8
// [date, note, ck, thu, chi, kind( order|adv|other|pay ), partnerName, orderTemp, category, maChungTu]
const cashRowsRaw = dataOf(b5["1_THU_CHI_T12_CHUAN"], "Mã chứng từ");
const cash = cashRowsRaw.map((r) => {
  const loai = str(r[2]);
  const maDT = str(r[5]);
  const partnerName = maDT && maDT !== "—" ? resolvePartnerName(maDT) : null;
  const link = str(r[7]);
  const amount = num(r[9]);
  const note = `${str(r[0])} · ${str(r[8])}`;
  if (loai === "Chuyển quỹ")
    return [
      isoDate(r[1]),
      note,
      amount,
      0,
      0,
      "transfer",
      "",
      "",
      "",
      str(r[0]),
    ];
  if (loai === "Thu") {
    if (link && link.startsWith("DH-"))
      return [
        isoDate(r[1]),
        note,
        0,
        amount,
        0,
        "order",
        partnerName ?? "",
        link,
        "customer_receipt",
        str(r[0]),
      ];
    if (partnerName)
      return [
        isoDate(r[1]),
        note,
        0,
        amount,
        0,
        "adv",
        partnerName,
        "",
        "customer_receipt",
        str(r[0]),
      ];
    return [
      isoDate(r[1]),
      note,
      0,
      amount,
      0,
      "other",
      "",
      "",
      "other",
      str(r[0]),
    ];
  }
  // Chi
  const cat = chiCategory(r);
  return [
    isoDate(r[1]),
    note,
    0,
    0,
    amount,
    "pay",
    partnerName ?? "",
    "",
    cat,
    str(r[0]),
  ];
});

// -- totals
const sum = (rows, idx) => rows.reduce((s, r) => s + num(r[idx]), 0);
const totals = {
  partners: partner.length,
  products: product.length,
  materials2b: mat2b.length,
  employeesFile3: employee.length,
  orders: heads.size,
  orderLines: order.length,
  orderGoodsExVat: sum(
    orderRaw.filter((r) => str(r[7]) === "San pham"),
    11,
  ),
  orderVat: sum(
    orderRaw.filter((r) => str(r[7]) === "San pham"),
    12,
  ),
  orderInclVat: sum(
    orderRaw.filter((r) => str(r[7]) === "San pham"),
    13,
  ),
  depositsByOrder: [...heads.values()].reduce((s, h) => s + h.deposit, 0),
  arOpening: arAgg.reduce((s, x) => s + x.opening, 0),
  arIncT12: arAgg.reduce((s, x) => s + x.incT12, 0),
  arPaidT12: arAgg.reduce((s, x) => s + x.paidT12, 0),
  arEnding: arAgg.reduce((s, x) => s + x.ending, 0),
  apOpening: apAgg.reduce((s, x) => s + x.opening, 0),
  apIncT12: apAgg.reduce((s, x) => s + x.incT12, 0),
  apPaidT12: apAgg.reduce((s, x) => s + x.paidT12, 0),
  apEnding: apAgg.reduce((s, x) => s + x.ending, 0),
  cashThu: cash
    .filter((r) => r[5] !== "transfer")
    .reduce((s, r) => s + num(r[3]), 0),
  cashChi: cash
    .filter((r) => r[5] !== "transfer")
    .reduce((s, r) => s + num(r[4]), 0),
  cashTransfer: cash
    .filter((r) => r[5] === "transfer")
    .reduce((s, r) => s + num(r[2]), 0),
  cashRows: cash.length,
};
for (const [label, a, b, c] of [
  ["AR identity opening+inc-paid=ending", arAgg, "opening", "ending"],
  ["AP identity opening+inc-paid=ending", apAgg, "opening", "ending"],
]) {
  for (const x of a) {
    const calc = x.opening + x.incT12 - x.paidT12;
    if (calc !== x[c])
      flag(`${label} broken for ${x.name}: ${calc} != ${x[c]}`);
  }
}

const payload = {
  partner,
  product,
  mat2b,
  employee,
  order,
  arAgg,
  ap,
  apAgg,
  cash,
  totals,
  flags,
};
writeFileSync(outPath, JSON.stringify(payload, null, 1));
console.log(JSON.stringify({ totals, flags: flags.length }, null, 1));
for (const f of flags) console.log("FLAG:", f);
