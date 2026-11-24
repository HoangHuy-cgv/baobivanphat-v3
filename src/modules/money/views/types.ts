import type { MoneyBoard, MoneyRole, TransferView } from "../../cash/public.ts";

export type PartyOption = {
  id: string;
  code: string;
  name: string;
  stands: readonly ("customer" | "supplier")[];
};

export type PersonOption = { id: string; name: string };

export type MoneyBoardBody = MoneyBoard & { transfers: TransferView[] };

export type PartyWire = {
  id: string;
  code: string;
  name: string;
  customer: { paymentMode: string; salespersonId: string | null } | null;
  supplier: { paymentMode: string; kind: string } | null;
};

export function toPartyOptions(partners: readonly PartyWire[]): PartyOption[] {
  return partners.map((partner) => {
    const stands: ("customer" | "supplier")[] = [];
    if (partner.customer !== null) stands.push("customer");
    if (partner.supplier !== null) stands.push("supplier");
    return { id: partner.id, code: partner.code, name: partner.name, stands };
  });
}

export type MoneyDesk =
  | { screen: "refused" }
  | {
      screen: "open";
      role: MoneyRole;
      board: MoneyBoard;
      transfers: readonly TransferView[];
      parties: readonly PartyOption[];
      people: readonly PersonOption[];
    };
