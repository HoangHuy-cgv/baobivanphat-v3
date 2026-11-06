import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

import { describe, expect, it } from "vitest";

import {
  codeReservations,
  mapEmployees,
  mapMaterials,
  mapPartners,
  mapPrintTools,
  mapProducts,
} from "./lib/import-master-map.mjs";
import { importStatements, pendingEmployees, verifyCarried } from "./lib/import-target.mjs";

const root = path.resolve(import.meta.dirname, "..");

function migratedDatabase() {
  const db = new DatabaseSync(":memory:");
  for (const name of readdirSync(path.join(root, "drizzle"))
    .filter((file) => file.endsWith(".sql"))
    .sort()) {
    const sql = readFileSync(path.join(root, "drizzle", name), "utf8");
    for (const statement of sql.split("--> statement-breakpoint")) {
      const trimmed = statement.trim();
      if (trimmed !== "") db.exec(trimmed);
    }
  }
  return db;
}

function envFor(db) {
  return {
    DB: {
      prepare(sql) {
        const statement = db.prepare(sql);
        return {
          bind(...params) {
            return {
              async first() {
                return statement.get(...params) ?? null;
              },
              async run() {
                const info = statement.run(...params);
                return { success: true, meta: { last_row_id: 0, changes: Number(info.changes) } };
              },
              async all() {
                return { results: statement.all(...params) };
              },
            };
          },
        };
      },
    },
  };
}

const emptyPlan = (reservations) => ({
  employees: { carry: [], stop: [] },
  partners: { carry: [], stop: [] },
  materials: { carry: [], stop: [] },
  products: { carry: [], stop: [] },
  printTools: { carry: [], stop: [] },
  reservations,
});

const partnerRow = {
  id: 1,
  code: "DT-00001",
  full_name: "CÔNG TY A",
  short_name: "Công Ty A",
  is_customer: 1,
  is_supplier: 0,
  tax_code: "3703187371",
};

describe("partner carry", () => {
  it("carries one record per party with its DT code", () => {
    const { carry, stop } = mapPartners([partnerRow]);
    expect(stop).toEqual([]);
    expect(carry[0]).toMatchObject({
      code: "DT-00001",
      name: "Công Ty A",
      fullName: "CÔNG TY A",
      isCustomer: true,
      customerPaymentMode: "prepaid",
      supplierKind: null,
    });
  });

  it("keeps the second silk shop and the duplicate cylinder supplier as inactive rows", () => {
    const { carry, stop } = mapPartners([
      { ...partnerRow, code: "DT-00328", short_name: "ANH TÙNG", is_customer: 0, is_supplier: 1 },
      { ...partnerRow, code: "DT-00334", short_name: "MỘC ẤN", is_customer: 0, is_supplier: 1 },
      { ...partnerRow, code: "DT-00336", short_name: "ĐÔNG VÂN MIỀN NAM", is_customer: 0, is_supplier: 1 },
    ]);
    expect(stop).toEqual([]);
    expect(carry.map((row) => [row.code, row.status])).toEqual([
      ["DT-00328", "active"],
      ["DT-00334", "inactive"],
      ["DT-00336", "inactive"],
    ]);
    expect(carry[0]).toMatchObject({ supplierKind: "silk", supplierPaymentMode: "postpaid" });
  });
});

describe("product carry", () => {
  const base = {
    id: 1,
    main_group: "tui_mang_ghep",
    standard_price_vnd: null,
    has_spout: 0,
    has_handle: 0,
    has_tag: 0,
    length_mm: null,
    width_mm: null,
    thickness_mic: null,
    bottom_gusset_mm: 0,
    side_gusset_mm: 0,
  };

  it("carries a row with no spec fields and keeps the v1 codes", () => {
    const { carry } = mapProducts([{ ...base, code: "SP-00023", short_name: "PP Trong 32x45", main_group: "tui_mang_don" }]);
    expect(carry[0]).toMatchObject({
      code: "SP-00023",
      productGroup: "single_film_pouch",
      printType: "silk_screen",
      pouchStyle: null,
      lengthMm: null,
      thicknessMic: null,
      sellingPrice: null,
    });
  });

  it("stores thickness in micrometres and a zero gusset as no value", () => {
    const { carry } = mapProducts([
      {
        ...base,
        code: "SP-00016",
        short_name: "HD Hột Xoài 20x30",
        main_group: "tui_mang_don",
        pouch_style: "die_cut",
        length_mm: 30,
        width_mm: 20,
        thickness_mic: 210,
        has_spout: 0,
      },
    ]);
    expect(carry[0]).toMatchObject({
      pouchStyle: "die_cut_handle",
      lengthMm: 30,
      widthMm: 20,
      thicknessMic: 210,
      bottomGussetMm: null,
      closure: null,
    });
  });

  it("takes the approved colour and size for a tui_ngcs row", () => {
    const { carry } = mapProducts([
      { ...base, code: "SP-00008", short_name: "NGCS Hồng Trung", main_group: "tui_ngcs", pouch_style: "standup_doypack", has_spout: 1 },
    ]);
    expect(carry[0]).toMatchObject({
      productGroup: "tui_ngcs",
      printType: "silk_screen",
      pouchStyle: "stand_up_pouch",
      closure: "spout",
      colour: "pink",
      sizeClass: "medium",
    });
  });

  it("carries the new colours, keeps one product per pair, and drops the row the operator dropped", () => {
    const { carry, stop } = mapProducts([
      { ...base, code: "SP-00005", short_name: "NGCS Xanh Dương Lớn", main_group: "tui_ngcs", pouch_style: "standup_doypack" },
      { ...base, code: "SP-00007", short_name: "NGCS XD Hoa Hồng Lớn", main_group: "tui_ngcs", pouch_style: "standup_doypack" },
      { ...base, code: "SP-00013", short_name: "NGCS Trắng Nhỏ", main_group: "tui_ngcs", pouch_style: "standup_doypack" },
      { ...base, code: "SP-00014", short_name: "NGCS Không In Lớn", main_group: "tui_ngcs", pouch_style: "standup_doypack" },
      { ...base, code: "SP-00022", short_name: "HD Xếp Hông 30x20x30", main_group: "tui_mang_don", pouch_style: "side_gusset" },
    ]);
    expect(carry.map((row) => [row.code, row.colour, row.sizeClass])).toEqual([
      ["SP-00005", "blue", "large"],
      ["SP-00013", "white", "small"],
      ["SP-00014", "silver", "large"],
    ]);
    expect(stop.map((row) => row.code)).toEqual(["SP-00007", "SP-00022"]);
  });
});

describe("print tool carry", () => {
  const base = { mau_in: "TÚI A", vi_tri: "VẠN PHÁT" };

  it("stops a set with no engraving code", () => {
    const { carry, stop } = mapPrintTools([{ ...base, code: "TRUC-00070", ma_truc: null }]);
    expect(carry).toEqual([]);
    expect(stop[0]).toMatchObject({ code: "TRUC-00070" });
  });

  it("uppercases the code and leaves the customer blank", () => {
    const { carry } = mapPrintTools([{ ...base, code: "TRUC-00001", ma_truc: "g4010806" }]);
    expect(carry[0]).toMatchObject({ code: "G4010806", product: "TÚI A", location: "vanphat", partnerId: null });
  });

  it("stops an unknown location and a duplicate code", () => {
    const { stop } = mapPrintTools([
      { ...base, code: "TRUC-00002", ma_truc: "G4010805", vi_tri: "HÀ NỘI" },
      { ...base, code: "TRUC-00003", ma_truc: "G4010806" },
      { ...base, code: "TRUC-00004", ma_truc: "G4010806" },
    ]);
    expect(stop).toHaveLength(2);
  });
});

describe("employee carry", () => {
  const row = (code, role) => ({
    id: 1,
    code,
    full_name: "Người A",
    short_name: "A",
    phone: "0909000000",
    role,
    use_app: 0,
    active: 1,
  });

  it("stops the excluded codes and maps worker to technician", () => {
    const { carry, stop } = mapEmployees([row("NV-00012", "worker"), row("NV-00013", "worker")]);
    expect(stop.map((entry) => entry.code)).toEqual(["NV-00012"]);
    expect(carry[0]).toMatchObject({ code: "NV-00013", role: "technician", status: "active" });
  });

  it("keeps NV-00035 as warehouse with no app use", () => {
    const { carry } = mapEmployees([row("NV-00035", "worker")]);
    expect(carry[0]).toMatchObject({ role: "warehouse", useApp: 0, phone: "0909000000" });
  });
});

describe("employees already present", () => {
  it("leaves an existing employee and its user untouched and reports it", () => {
    const db = migratedDatabase();
    const employees = mapEmployees([
      { id: 1, code: "NV-00001", full_name: "A", short_name: "A", phone: "0909000000", role: "accountant", use_app: 1, active: 1 },
      { id: 2, code: "NV-00002", full_name: "B", short_name: "B", phone: "0909000001", role: "sales", use_app: 1, active: 1 },
    ]);
    const target = { all: (sql) => db.prepare(sql).all() };
    expect(pendingEmployees(target, employees)).toMatchObject({ present: 0 });

    db.exec("insert into user (id, name, email, email_verified, created_at, updated_at, phone_number) values ('u1','A','a@x.invalid',0,0,0,'0909000000')");
    db.exec("insert into employee (id, code, name, short_name, phone, role, use_app, must_change_password, user_id, status, created_at) values ('e1','NV-00001','A','A','0909000000','accountant',1,1,'u1','active',0)");

    const pending = pendingEmployees(target, employees);
    expect(pending.present).toBe(1);
    expect(pending.carry.map((row) => row.code)).toEqual(["NV-00002"]);
    db.close();
  });
});

describe("code series", () => {  it("reserves to the highest code the export holds", () => {
    expect(codeReservations({
      partners: [{ code: "DT-00007" }, { code: "DT-00338" }],
      materials: [{ code: "NVL-00078" }],
      products: [{ code: "SP-00079" }],
      employees: [{ code: "NV-00035" }],
    })).toEqual([
      { series: "DT", value: 338 },
      { series: "NVL", value: 78 },
      { series: "SP", value: 79 },
      { series: "NV", value: 35 },
    ]);
  });
});

describe("apply twice", () => {
  it("inserts nothing the second time and hands out the next code", async () => {
    const { allocateCode } = await import("../src/modules/platform/public.ts");
    const db = migratedDatabase();
    const env = envFor(db);
    const plan = emptyPlan([{ series: "DT", value: 338 }]);

    db.exec(importStatements(plan, "hash", 1).join(";\n"));
    const count = () => ({
      partner: db.prepare("select count(*) n from partner").get().n,
      code_allocation: db.prepare("select count(*) n from code_allocation").get().n,
      import_marker: db.prepare("select count(*) n from import_marker").get().n,
    });
    const before = count();
    db.exec(importStatements(plan, "hash", 2).join(";\n"));
    const after = count();
    expect(after).toEqual(before);
    expect(after).toEqual({ partner: 0, code_allocation: 338, import_marker: 1 });

    const allocated = await allocateCode(env, {
      request: { kind: "master", prefix: "DT" },
      requestId: "create-after-import",
    });
    expect(allocated.code).toBe("DT-00339");
    db.close();
  });

  it("writes one row of every master, leaves optional columns null, and reports a missing carried code", () => {
    const db = migratedDatabase();
    const plan = {
      employees: mapEmployees([
        {
          id: 1,
          code: "NV-00001",
          full_name: "Trần Thị Bé Giang",
          short_name: "GiangTran",
          phone: "0705834809",
          role: "accountant",
          use_app: 1,
          active: 1,
        },
      ]),
      partners: mapPartners([
        {
          id: 1,
          code: "DT-00001",
          full_name: "CÔNG TY A",
          short_name: "Công Ty A",
          is_customer: 1,
          is_supplier: 0,
          tax_code: null,
        },
      ]),
      materials: mapMaterials([{ id: 1, code: "NVL-00001", short_name: "PET K560", full_name: "PET K560" }]),
      products: mapProducts([
        {
          id: 1,
          code: "SP-00001",
          short_name: "NGCS Đỏ Lớn",
          main_group: "tui_ngcs",
          pouch_style: "standup_doypack",
          has_spout: 1,
          has_handle: 0,
          has_tag: 0,
          thickness_mic: null,
          standard_price_vnd: null,
        },
      ]),
      printTools: mapPrintTools([{ code: "TRUC-00001", ma_truc: "G4010806", mau_in: "TÚI A", vi_tri: "VẠN PHÁT" }]),
      reservations: [{ series: "DT", value: 1 }],
    };

    db.exec(importStatements(plan, "hash", 1).join(";\n"));
    const count = () => ({
      user: db.prepare("select count(*) n from user").get().n,
      employee: db.prepare("select count(*) n from employee").get().n,
      partner: db.prepare("select count(*) n from partner").get().n,
      material: db.prepare("select count(*) n from material").get().n,
      product: db.prepare("select count(*) n from product").get().n,
      print_tool: db.prepare("select count(*) n from print_tool").get().n,
    });
    const first = count();
    expect(first).toEqual({ user: 1, employee: 1, partner: 1, material: 1, product: 1, print_tool: 1 });

    const employee = db.prepare("select email, station from employee").get();
    expect(employee).toEqual({ email: null, station: null });
    const user = db.prepare("select image, phone_number_verified from user").get();
    expect(user).toEqual({ image: null, phone_number_verified: null });

    db.exec(importStatements(plan, "hash", 2).join(";\n"));
    expect(count()).toEqual(first);

    const target = { all: (sql) => db.prepare(sql).all() };
    expect(verifyCarried(target, plan)).toEqual([
      { table: "partner", carried: 1, present: 1 },
      { table: "material", carried: 1, present: 1 },
      { table: "employee", carried: 1, present: 1 },
      { table: "product", carried: 1, present: 1 },
      { table: "print_tool", carried: 1, present: 1 },
    ]);

    db.exec("delete from partner");
    expect(verifyCarried(target, plan)[0]).toEqual({ table: "partner", carried: 1, present: 0 });
    db.close();
  });
});
