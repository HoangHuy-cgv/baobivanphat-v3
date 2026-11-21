import { describe, expect, it } from "vitest";

import { ACTION_MATRIX, can, type ActionCode } from "./permissions.ts";
import { canOpenScreen, ROLE_CODES, ROLE_RANK, SCREEN_CODES } from "./roles.ts";

const actions = Object.keys(ACTION_MATRIX) as ActionCode[];

describe("screens by role", () => {
  it("gives a worker one screen and nothing else", () => {
    const open = SCREEN_CODES.filter((screen) => canOpenScreen("worker", screen));
    expect(open).toEqual(["me"]);
  });

  it("gives the warehouse the floor inventory screen and no desktop screen", () => {
    const open = SCREEN_CODES.filter((screen) => canOpenScreen("warehouse", screen));
    expect(open).toEqual(["me", "floor_inventory"]);
  });

  it("gives the technician the floor job screen and no desktop screen", () => {
    const open = SCREEN_CODES.filter((screen) => canOpenScreen("technician", screen));
    expect(open).toEqual(["me", "floor_job"]);
  });

  it("gives sales access to me, catalog, quotations, and sales only", () => {
    const open = SCREEN_CODES.filter((screen) => canOpenScreen("sales", screen));
    expect(open).toEqual(["me", "catalog", "quotations", "sales"]);
  });

  it("orders quotations directly before sales in screen codes", () => {
    const quoteIdx = SCREEN_CODES.indexOf("quotations");
    const salesIdx = SCREEN_CODES.indexOf("sales");
    expect(quoteIdx).toBeGreaterThan(-1);
    expect(salesIdx).toBe(quoteIdx + 1);
  });

  it("lets only the warehouse open the floor inventory screen, so only it records a count", () => {
    for (const role of [
      "director",
      "workshop_manager",
      "accountant",
      "sales",
      "technician",
      "worker",
    ] as const) {
      expect(canOpenScreen(role, "floor_inventory")).toBe(false);
    }
    expect(canOpenScreen("warehouse", "floor_inventory")).toBe(true);
  });

  it("opens the purchase screen to the Director and the accountant only, between sales and inventory", () => {
    const open = ROLE_CODES.filter((role) => canOpenScreen(role, "purchase"));
    expect(open.sort()).toEqual(["accountant", "director"]);
    expect(SCREEN_CODES.indexOf("purchase")).toBe(SCREEN_CODES.indexOf("sales") + 1);
    expect(SCREEN_CODES.indexOf("inventory")).toBe(SCREEN_CODES.indexOf("purchase") + 1);
  });

  it("opens the blowing screen to the Director and the accountant only", () => {
    const open = ROLE_CODES.filter((role) => canOpenScreen(role, "blowing"));
    expect(open).toEqual(["director", "accountant"]);
  });

  it("gives every role the personal screen", () => {
    for (const role of ROLE_CODES) expect(canOpenScreen(role, "me")).toBe(true);
  });

  it("opens the production screen to the accountant who types step output", () => {
    expect(canOpenScreen("accountant", "production")).toBe(true);
    expect(canOpenScreen("sales", "production")).toBe(false);
    expect(canOpenScreen("technician", "production")).toBe(false);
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

  it("lets the accountant report a work step on Desktop production", () => {
    expect(can("accountant", "report_work_step")).toBe("allow");
    expect(can("accountant", "correct_step_report")).toBe("deny");
    expect(can("technician", "report_work_step")).toBe("allow");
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

  it("names posting on the Director and the accountant and enforces workshop_manager sales restrictions", () => {
    expect(can("accountant", "post_receipt")).toBe("allow");
    expect(can("workshop_manager", "post_receipt")).toBe("deny");
    expect(can("director", "post_receipt")).toBe("allow");
    expect(can("director", "submit_money_in_voucher")).toBe("allow");
    expect(can("director", "post_supplier_return")).toBe("allow");
    expect(can("director", "post_print_return")).toBe("allow");
    expect(can("director", "approve_cash_refund")).toBe("allow");
    expect(can("workshop_manager", "submit_money_in_voucher")).toBe("deny");

    expect(can("workshop_manager", "price_or_reject_quotation")).toBe("allow");
    expect(can("workshop_manager", "select_route")).toBe("allow");
    expect(can("workshop_manager", "cancel_draft_work_order")).toBe("allow");
    expect(can("workshop_manager", "create_or_edit_draft")).toBe("deny");
    expect(can("workshop_manager", "update_items_on_confirmed_order")).toBe("deny");
    expect(can("workshop_manager", "cancel_draft_order")).toBe("deny");
    expect(can("workshop_manager", "attach_or_replace_design_file")).toBe("deny");

    expect(can("warehouse", "dispatch_to_silk_shop")).toBe("deny");
    expect(can("warehouse", "draft_print_return")).toBe("deny");
    expect(can("sales", "draft_delivery_note_with_one_photo")).toBe("deny");
    expect(can("sales", "confirm_delivery")).toBe("deny");
    expect(can("accountant", "mark_card_priority")).toBe("deny");
    expect(can("sales", "record_money_in_voucher")).toBe("scoped");
    expect(can("sales", "cancel_draft_voucher")).toBe("scoped");
    expect(can("director", "deactivate_product")).toBe("allow");
    expect(can("accountant", "deactivate_product")).toBe("deny");
  });
});
