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

export function useFitPagination(active: boolean, watch = "") {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const [fit, setFit] = useState(FALLBACK);

  useLayoutEffect(() => {
    const el = wrapRef.current;
    if (!active || !el) return;
    let raf = 0;
    const fitOnce = () => {
      const thead = el.querySelector("thead");
      const theadH = thead?.getBoundingClientRect().height || THEAD_FALLBACK;
      const avail = el.clientHeight - theadH - FIT_SAFETY_BUFFER;
      if (avail <= 0) return;
      const estimate = computeFit(el.clientHeight, theadH).pageSize;
      const contents = [...el.querySelectorAll("tbody tr")].map((row) => {
        const cell = row.querySelector("td");
        const livePad = cell ? Number.parseFloat(getComputedStyle(cell).paddingTop) || 0 : 0;
        return row.getBoundingClientRect().height - 2 * livePad;
      }).filter((content) => content > 0 && content < 80);
      const sum = contents.reduce((total, content) => total + content, 0);
      let fitted = 0;
      let used = 0;
      for (const content of contents) {
        if (fitted > 0 && used + content > avail) break;
        used += content;
        fitted += 1;
      }
      setFit((prev) => {
        let pageSize = prev.pageSize;
        if (contents.length === 0) pageSize = estimate;
        else if (fitted < contents.length) pageSize = Math.max(1, fitted);
        const slots = Math.max(pageSize, 1);
        const contentForPad =
          contents.length === 0
            ? ROW_CONTENT * slots
            : contents.length < slots
              ? (sum / contents.length) * slots
              : used;
        const padY = Math.max(0, (avail - contentForPad) / (2 * slots));
        return prev.pageSize === pageSize && Math.abs(prev.padY - padY) < 0.1
          ? prev
          : { pageSize, padY };
      });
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
