import type { FilmSaleState } from "./film-sale.ts";

export const FILM_PURCHASE_SELLERS = ["blowing_machine", "tue_nhi"] as const;
export type FilmPurchaseSeller = (typeof FILM_PURCHASE_SELLERS)[number];

export type FilmPurchaseFromSale = {
  seller: "blowing_machine";
  partnerId: null;
  filmSaleId: string;
  materialId: string;
  quantityMicros: number;
  unitPrice: number;
  note: string | null;
};

export type FilmPurchaseDirect = {
  seller: "tue_nhi";
  partnerId: string;
  filmSaleId: null;
  materialId: string;
  quantityMicros: number;
  unitPrice: number;
  note: string | null;
};

export type FilmPurchaseCreate = FilmPurchaseFromSale | FilmPurchaseDirect;

export type TueNhiFilmSaleCreate = {
  partnerId: string;
  materialId: string;
  quantityMicros: number;
  unitPrice: number;
  note: string | null;
};

export type FilmTradeView = {
  id: string;
  kind: "purchase" | "tue_nhi_sale";
  code: string;
  seller: FilmPurchaseSeller;
  partnerId: string | null;
  partnerName: string | null;
  filmSaleId: string | null;
  materialId: string;
  materialName: string;
  quantity: number;
  unitPrice: number;
  subtotal: number;
  vatRate: number;
  vat: number;
  total: number;
  state: FilmSaleState;
  note: string | null;
  createdAt: string;
  month: string;
};
