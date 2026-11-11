import { useLayoutEffect, useRef, useState } from "react";

const FIT_SAFETY_BUFFER = 2;
const ROW_BASE = 49;
const ROW_CONTENT = 21;
const MIN_ROWS = 8;
const MAX_ROWS = 30;
const THEAD_FALLBACK = 37;
const FALLBACK = { pageSize: 19, padY: 14 };

export function computeFit(availH: number, theadH: number): { pageSize: number; padY: number } {
  const avail = availH - theadH - FIT_SAFETY_BUFFER;
  if (avail <= 0) return { pageSize: MIN_ROWS, padY: 0 };
  const pageSize = Math.min(MAX_ROWS, Math.max(MIN_ROWS, Math.floor(avail / ROW_BASE)));
  return { pageSize, padY: Math.max(0, (avail / pageSize - ROW_CONTENT - 1) / 2) };
}

export type FitRow = { content: number; detail: boolean };

/**
 * A detail row holds a nested table. It consumes height but is never a
 * paginable row, so its height is reserved before the content rows are fitted.
 */
export function fitRows(
  availH: number,
  theadH: number,
  rows: readonly FitRow[],
  previousPageSize?: number,
): { pageSize: number; padY: number } {
  const avail = availH - theadH - FIT_SAFETY_BUFFER;
  if (avail <= 0) return { pageSize: MIN_ROWS, padY: 0 };
  const reserved = rows.filter((row) => row.detail).reduce((sum, row) => sum + row.content, 0);
  const usable = Math.max(0, avail - reserved);
  const contents = rows
    .filter((row) => !row.detail && row.content > 0 && row.content < 80)
    .map((row) => row.content);
  const estimate = computeFit(availH, theadH).pageSize;
  let fitted = 0;
  let used = 0;
  for (const content of contents) {
    if (fitted > 0 && used + content > usable) break;
    fitted += 1;
    used += content;
  }
  let pageSize = previousPageSize ?? estimate;
  if (contents.length === 0) pageSize = estimate;
  else if (fitted < contents.length) pageSize = Math.max(1, fitted);
  const slots = Math.max(pageSize, 1);
  const contentForPad =
    contents.length === 0
      ? ROW_CONTENT * slots
      : contents.length < slots
        ? (used / contents.length) * slots
        : used;
  return {
    pageSize,
    padY: Math.max(0, (usable - contentForPad) / (2 * slots)),
  };
}

export function useFitPagination(active: boolean, watch = "") {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const [fit, setFit] = useState(FALLBACK);

  useLayoutEffect(() => {
    const el = wrapRef.current;
    if (!active || !el) return;
    let raf = 0;
    const fitOnce = () => {
      const table = el.querySelector("table");
      const theadH = table?.tHead?.getBoundingClientRect().height || THEAD_FALLBACK;
      const body = table?.tBodies[0];
      const rows: FitRow[] = body
        ? [...body.rows].map((row) => {
            const cell = row.querySelector("td");
            const livePad = cell ? Number.parseFloat(getComputedStyle(cell).paddingTop) || 0 : 0;
            return {
              content: row.getBoundingClientRect().height - 2 * livePad,
              detail: row.querySelector("table") !== null,
            };
          })
        : [];
      const next = fitRows(el.clientHeight, theadH, rows, fit.pageSize);
      setFit((prev) =>
        prev.pageSize === next.pageSize && Math.abs(prev.padY - next.padY) < 0.1 ? prev : next,
      );
    };
    fitOnce();
    const schedule = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(fitOnce);
    };
    const ro = new ResizeObserver(schedule);
    ro.observe(el);
    const table = el.querySelector("table");
    if (table) ro.observe(table);
    window.addEventListener("resize", schedule);
    if (document.fonts?.ready) void document.fonts.ready.then(schedule);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", schedule);
      cancelAnimationFrame(raf);
    };
  }, [active, watch, fit.pageSize, fit.padY]);

  return { wrapRef, pageSize: fit.pageSize, padY: fit.padY };
}
