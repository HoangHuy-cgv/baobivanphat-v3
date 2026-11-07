import { describe, expect, it } from "vitest";

import { ACTION_MATRIX, can, type ActionCode } from "./permissions.ts";
import { canOpenScreen, ROLE_CODES, ROLE_RANK, SCREEN_CODES } from "./roles.ts";

const actions = Object.keys(ACTION_MATRIX) as ActionCode[];

describe("screens by role", () => {
  it("gives a worker one screen and nothing else", () => {
    const open = SCREEN_CODES.filter((screen) => canOpenScreen("worker", screen));
    expect(open).toEqual(["me"]);
  });

  it("gives the warehouse the inventory screen and no desktop screen", () => {
    const open = SCREEN_CODES.filter((screen) => canOpenScreen("warehouse", screen));
    expect(open).toEqual(["me", "inventory"]);
  });

  it("gives the technician the production screen and no desktop screen", () => {
    const open = SCREEN_CODES.filter((screen) => canOpenScreen("technician", screen));
    expect(open).toEqual(["me", "production"]);
  });

  it("gives every role the personal screen", () => {
    for (const role of ROLE_CODES) expect(canOpenScreen(role, "me")).toBe(true);
  });
});

describe("actions by role", () => {
  it("denies every action to a worker", () => {
    const allowed = actions.filter((action) => can("worker", action) !== "deny");
    expect(allowed).toEqual([]);
  });

  it("keeps sales out of the shop floor and the warehouse paperwork", () => {
    expect(can("sales", "draft_receipt")).toBe("deny");
    expect(can("sales", "draft_supplier_return")).toBe("deny");
    expect(can("sales", "dispatch_to_silk_shop")).toBe("deny");
    expect(can("sales", "draft_print_return")).toBe("deny");
    expect(can("sales", "claim_card")).toBe("deny");
    expect(can("sales", "pause_or_resume_card")).toBe("deny");
    expect(can("sales", "report_work_step")).toBe("deny");
    expect(can("warehouse", "draft_receipt")).toBe("allow");
    expect(can("technician", "claim_card")).toBe("allow");
  });

  it("lets the accountant draft a warehouse document when the phone is lost", () => {
    expect(can("accountant", "draft_receipt")).toBe("allow");
    expect(can("accountant", "dispatch_to_silk_shop")).toBe("allow");
    expect(can("accountant", "claim_card")).toBe("deny");
  });

  it("lets the Director and the accountant approve a payment voucher and nobody else", () => {
    expect(can("director", "approve_payment_voucher")).toBe("allow");
    expect(can("accountant", "approve_payment_voucher")).toBe("allow");
    for (const role of ["workshop_manager", "sales", "warehouse", "technician", "worker"] as const) {
      expect(can(role, "approve_payment_voucher")).toBe("deny");
    }
  });

  it("puts the three phone roles on the last rung", () => {
    const lowest = Math.max(...ROLE_CODES.map((role) => ROLE_RANK[role]));
    for (const role of ["warehouse", "technician", "worker"] as const) {
      expect(ROLE_RANK[role]).toBe(lowest);
    }
  });

  it("never lets rank grant a doing action while granting the Director office backup authority", () => {
    expect(can("director", "draft_receipt")).toBe("allow");
    expect(can("director", "record_money_in_voucher")).toBe("allow");
    expect(can("workshop_manager", "draft_receipt")).toBe("deny");
    expect(can("director", "claim_card")).toBe("deny");
    expect(can("director", "pause_or_resume_card")).toBe("deny");
    expect(can("workshop_manager", "dispatch_to_silk_shop")).toBe("deny");
    expect(can("workshop_manager", "record_money_in_voucher")).toBe("deny");
  });

  it("names posting on the Director and the accountant", () => {
    expect(can("accountant", "post_receipt")).toBe("allow");
    expect(can("workshop_manager", "post_receipt")).toBe("deny");
    expect(can("director", "post_receipt")).toBe("allow");
    expect(can("director", "submit_money_in_voucher")).toBe("allow");
    expect(can("director", "post_supplier_return")).toBe("allow");
    expect(can("director", "post_print_return")).toBe("allow");
    expect(can("director", "approve_cash_refund")).toBe("allow");
    expect(can("workshop_manager", "submit_money_in_voucher")).toBe("deny");
  });
});
