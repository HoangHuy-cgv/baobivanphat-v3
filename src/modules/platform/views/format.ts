const TABLE_MONEY = new Intl.NumberFormat("vi-VN");

export function formatTableMoney(amount: number | null | undefined): string | null {
  if (amount === null || amount === undefined || !Number.isFinite(amount) || amount === 0) {
    return null;
  }
  return TABLE_MONEY.format(amount);
}
