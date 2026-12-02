export const FILM_SALE_BUYERS = ["van_phat", "tue_nhi"] as const;
export type FilmBuyer = (typeof FILM_SALE_BUYERS)[number];

export const FILM_SALE_STATES = ["posted", "cancel"] as const;
export type FilmSaleState = (typeof FILM_SALE_STATES)[number];

export const FILM_SALE_VAT_RATE = 8;
const MICROS = 1_000_000;

export type FilmSaleParty =
  | { buyer: "van_phat"; partnerId: string | null }
  | { buyer: "tue_nhi"; partnerId: string };

export type FilmSaleCreate = FilmSaleParty & {
  materialId: string;
  quantityMicros: number;
  unitPrice: number;
  note: string | null;
};

export type FilmSaleView = {
  id: string;
  code: string;
  buyer: FilmBuyer;
  seller: FilmBuyer;
  partnerId: string | null;
  customerId: string | null;
  partnerName: string | null;
  customerName: string | null;
  materialId: string;
  materialName: string;
  quantity: number;
  unitPrice: number;
  subtotal: number;
  vatRate: typeof FILM_SALE_VAT_RATE;
  vat: number;
  total: number;
  state: FilmSaleState;
  note: string | null;
  createdAt: string;
  month: string;
};

export function filmSaleTotals(
  quantityMicros: number,
  unitPrice: number,
): { subtotal: number; vatAmount: number; total: number } {
  const subtotal = Math.round((quantityMicros * unitPrice) / MICROS);
  const vatAmount = Math.round((subtotal * FILM_SALE_VAT_RATE) / 100);
  return { subtotal, vatAmount, total: subtotal + vatAmount };
}
