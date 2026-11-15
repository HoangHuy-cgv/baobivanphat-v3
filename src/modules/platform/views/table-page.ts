import { useState } from "react";

import "../public.css";
import { getPageItems } from "./Pagination.tsx";
import { useFitPagination } from "./fit-page.ts";

export function matchesQuery(query: string, values: (string | null | undefined)[]): boolean {
  const q = query.trim().toLowerCase();
  if (q === "") return true;
  return values.some((value) => value?.toLowerCase().includes(q) ?? false);
}

export function useTablePage(rowCount: number, query: string) {
  const [page, setPage] = useState(1);
  const { wrapRef, pageSize, padY } = useFitPagination(true, `${query}:${rowCount}`);
  const pageCount = Math.max(1, Math.ceil(rowCount / pageSize));
  const safePage = Math.min(page, pageCount);
  const start = (safePage - 1) * pageSize;
  return {
    wrapRef,
    padY,
    pageSize,
    safePage,
    pageCount,
    start,
    setPage,
    pageItems: getPageItems(safePage, pageCount),
  };
}
