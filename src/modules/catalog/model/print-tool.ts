export const PRINT_TOOL_LOCATIONS = [
  "vanphat",
  "trang_tin",
  "kien_tam",
  "tue_nhi",
  "at_customer",
] as const;

export type PrintToolLocation = (typeof PRINT_TOOL_LOCATIONS)[number];

export const PRINT_TOOL_STOCK_DOCUMENTS = ["receipt", "delivery", "stock_ledger_entry"] as const;

export type PrintToolStockDocument = (typeof PRINT_TOOL_STOCK_DOCUMENTS)[number];

export type PrintToolInput = {
  partnerId: string;
  quantity: number;
  unitPrice: number;
  location: PrintToolLocation;
};

export type PrintToolRow = PrintToolInput & {
  id: string;
  code: string;
  paid: boolean;
};

export type FieldChange = {
  field: string;
  before: string | null;
  after: string | null;
};

export type PrintToolErrorCode =
  | "invalid_print_tool_location"
  | "invalid_print_tool_customer"
  | "invalid_print_tool_quantity"
  | "invalid_print_tool_price"
  | "print_tool_is_cylinder"
  | "print_tool_not_stock";

export class PrintToolError extends Error {
  readonly code: PrintToolErrorCode;

  constructor(code: PrintToolErrorCode, message: string) {
    super(message);
    this.name = "PrintToolError";
    this.code = code;
  }
}

function isLocation(value: string): value is PrintToolLocation {
  return (PRINT_TOOL_LOCATIONS as readonly string[]).includes(value);
}

function carriesPlate(record: Record<string, unknown>): boolean {
  if ("plate" in record) return true;
  return record.kind === "plate" || record.type === "plate" || record.tool === "plate";
}

function wholeNumber(value: unknown, minimum: number): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= minimum;
}

export function parsePrintToolInput(raw: unknown): PrintToolInput {
  if (raw === null || typeof raw !== "object" || Array.isArray(raw)) {
    throw new PrintToolError("invalid_print_tool_customer", "a print tool is an object");
  }
  const record = raw as Record<string, unknown>;
  if (carriesPlate(record)) {
    throw new PrintToolError("print_tool_is_cylinder", "a print tool is a cylinder");
  }
  const location = record.location;
  if (typeof location !== "string" || !isLocation(location)) {
    throw new PrintToolError(
      "invalid_print_tool_location",
      "a print tool location is one of the five codes",
    );
  }
  const partnerId = typeof record.partnerId === "string" ? record.partnerId.trim() : "";
  if (partnerId === "") {
    throw new PrintToolError("invalid_print_tool_customer", "a print tool needs a customer");
  }
  if (!wholeNumber(record.quantity, 1)) {
    throw new PrintToolError(
      "invalid_print_tool_quantity",
      "a print tool quantity is a whole number of at least 1",
    );
  }
  if (!wholeNumber(record.unitPrice, 1)) {
    throw new PrintToolError(
      "invalid_print_tool_price",
      "a print tool unit price is a positive amount ex-VAT",
    );
  }
  return {
    partnerId,
    quantity: record.quantity,
    unitPrice: record.unitPrice,
    location,
  };
}

export function printToolChanges(before: PrintToolInput, after: PrintToolInput): FieldChange[] {
  const changes: FieldChange[] = [];
  const push = (field: string, from: string | number, to: string | number) => {
    const left = String(from);
    const right = String(to);
    if (left !== right) changes.push({ field, before: left, after: right });
  };
  push("partner_id", before.partnerId, after.partnerId);
  push("quantity", before.quantity, after.quantity);
  push("unit_price", before.unitPrice, after.unitPrice);
  push("location", before.location, after.location);
  return changes;
}

export function refusePrintToolStockDocument(raw: unknown): never {
  const document =
    raw !== null && typeof raw === "object" ? (raw as Record<string, unknown>).document : null;
  const named =
    typeof document === "string" &&
    (PRINT_TOOL_STOCK_DOCUMENTS as readonly string[]).includes(document)
      ? document
      : "stock document";
  throw new PrintToolError("print_tool_not_stock", `a print tool writes no ${named}`);
}
