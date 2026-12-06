import { CONTRACT_PAGE_CSS, DELIVERY_PAGE_CSS, PRINT_CSS } from "./print-css.ts";

export type IsolatedPrintKind = "delivery" | "contract" | "default";

export const pageCssForKind = (kind: IsolatedPrintKind): string => {
  if (kind === "delivery") return DELIVERY_PAGE_CSS;
  if (kind === "contract") return CONTRACT_PAGE_CSS;
  return `@page { size: A4 portrait; margin: 10mm 12mm 14mm 12mm; }`;
};

export const buildIsolatedPrintHtml = (bodyHtml: string, kind: IsolatedPrintKind): string => {
  const pageCss = pageCssForKind(kind);
  return `<!DOCTYPE html><html><head><meta charset="utf-8" /><style>${pageCss}\n${PRINT_CSS}</style></head><body>${bodyHtml}</body></html>`;
};

export const printHtmlInIsolatedIframe = (bodyHtml: string, kind: IsolatedPrintKind): void => {
  if (typeof document === "undefined") return;
  const iframe = document.createElement("iframe");
  iframe.setAttribute("aria-hidden", "true");
  iframe.style.position = "fixed";
  iframe.style.right = "0";
  iframe.style.bottom = "0";
  iframe.style.width = "0";
  iframe.style.height = "0";
  iframe.style.border = "0";
  iframe.style.visibility = "hidden";
  document.body.appendChild(iframe);
  const cleanup = (): void => {
    if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
  };
  try {
    const doc = iframe.contentDocument ?? iframe.contentWindow?.document;
    if (!doc || !iframe.contentWindow) {
      cleanup();
      window.print();
      return;
    }
    const win = iframe.contentWindow as Window & { onafterprint?: (() => void) | null };
    let triggered = false;
    const trigger = (): void => {
      if (triggered) return;
      triggered = true;
      try {
        win.focus();
        win.print();
      } finally {
        cleanup();
      }
    };
    if (typeof win.onafterprint !== "undefined") {
      win.onafterprint = cleanup;
    } else {
      win.addEventListener("afterprint", cleanup);
    }
    iframe.addEventListener("load", trigger, { once: true });
    document.body.appendChild(iframe);
    doc.open();
    doc.write(buildIsolatedPrintHtml(bodyHtml, kind));
    doc.close();
    if (doc.readyState === "complete") trigger();
  } catch {
    cleanup();
    window.print();
  }
};
