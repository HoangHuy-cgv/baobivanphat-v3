const TABLE_MONEY = new Intl.NumberFormat("vi-VN");

export function formatTableMoney(
  amount: number | null | undefined,
): string | null {
  if (
    amount === null ||
    amount === undefined ||
    !Number.isFinite(amount) ||
    amount === 0
  ) {
    return null;
  }
  return TABLE_MONEY.format(amount);
}

export function formatGroupedInput(raw: string, allowDecimal: boolean): string {
  if (raw === "") return "";
  if (!allowDecimal) {
    const digits = raw.replace(/\D/g, "");
    if (digits === "") return "";
    return Number(digits).toLocaleString("vi-VN");
  }
  const hasTrailingDot = raw.endsWith(".");
  const [intPart = "", decPart] = raw.split(".");
  const cleanInt = intPart.replace(/\D/g, "");
  const formattedInt =
    cleanInt === "" ? "" : Number(cleanInt).toLocaleString("vi-VN");
  if (decPart !== undefined) {
    return `${formattedInt || "0"},${decPart.replace(/\D/g, "")}`;
  }
  return hasTrailingDot ? `${formattedInt || "0"},` : formattedInt;
}

export function parseGroupedInput(
  input: string,
  allowDecimal: boolean,
): string {
  if (input === "") return "";
  if (!allowDecimal) {
    return input.replace(/\D/g, "");
  }
  if (input.includes(",")) {
    const [intPart = "", ...rest] = input.split(",");
    const cleanInt = intPart.replace(/\D/g, "");
    const cleanDec = rest.join("").replace(/\D/g, "");
    return cleanDec === "" && input.endsWith(",")
      ? `${cleanInt}.`
      : `${cleanInt}.${cleanDec}`;
  }
  const dotParts = input.split(".");
  if (dotParts.length === 2 && dotParts[1]!.length <= 1) {
    const cleanInt = dotParts[0]!.replace(/\D/g, "");
    const cleanDec = dotParts[1]!.replace(/\D/g, "");
    return cleanDec === "" && input.endsWith(".")
      ? `${cleanInt}.`
      : `${cleanInt}.${cleanDec}`;
  }
  return input.replace(/\D/g, "");
}
