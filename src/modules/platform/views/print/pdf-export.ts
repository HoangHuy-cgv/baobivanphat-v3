import { apiFetch } from "../read-json.ts";
import { BANK, COMPANY } from "./print-model.ts";

export type PdfOrientation = "A4-portrait" | "A5-landscape";

export type PdfAlign = "left" | "center" | "right";

export type PdfDocModel = {
  filename: string;
  orientation: PdfOrientation;
  title: string;
  meta: string;
  intro?: string | undefined;
  infoRows: { label: string; value: string }[];
  head: string[];
  widths: number[];
  aligns: PdfAlign[];
  rows: string[][];
  totals: { label: string; value: string; strong?: boolean }[];
  words: string;
  sections: { heading: string; bullets: string[] }[];
  signRoles: string[];
  signHint: string;
  appendix?: { title: string; caption: string; imageUrl: string } | undefined;
};

export type PdfSheetFilenameKind =
  | "quotation"
  | "order"
  | "contract"
  | "production"
  | "payment_request"
  | "delivery"
  | "settlement"
  | "purchase";

const FILENAME_SLUG: Record<PdfSheetFilenameKind, string> = {
  quotation: "bao-gia",
  order: "don-dat-hang",
  contract: "hop-dong-mua-ban",
  production: "lenh-san-xuat",
  payment_request: "thong-bao-thanh-toan",
  delivery: "phieu-xuat-kho",
  settlement: "bien-ban-doi-soat-cong-no",
  purchase: "don-mua-hang",
};

export const pdfFilenameFor = (kind: PdfSheetFilenameKind, code: string): string => {
  const safe = code.replace(/[^A-Za-z0-9-]+/g, "-").replace(/-+/g, "-");
  return `${safe}-${FILENAME_SLUG[kind]}.pdf`;
};

export const companyLetterheadLines = (): string[] => [
  COMPANY.fullName,
  `MST: ${COMPANY.taxId} \u2022 Hotline: ${COMPANY.hotline} \u2022 Website: ${COMPANY.web}`,
  `Nh\u00e0 m\u00e1y: ${COMPANY.address}`,
];

export const bankBulletLines = (): string[] => [
  `T\u00e0i kho\u1ea3n th\u1ee5 h\u01b0\u1edfng: ${BANK.account} \u2013 ${BANK.bank} ${BANK.branch}`,
  `T\u00ean ng\u01b0\u1eddi th\u1ee5 h\u01b0\u1edfng: ${BANK.owner}.`,
];

type PdfLib = typeof import("pdf-lib");

type LoadedFont = {
  regular: import("pdf-lib").PDFFont;
  bold: import("pdf-lib").PDFFont;
};

let fontCache: Promise<{ regularBytes: ArrayBuffer; boldBytes: ArrayBuffer }> | null = null;

const loadFontBytes = (): Promise<{ regularBytes: ArrayBuffer; boldBytes: ArrayBuffer }> => {
  if (!fontCache) {
    fontCache = (async () => {
      const [regular, bold] = await Promise.all([
        apiFetch("/fonts/be-vietnam-pro-400.ttf"),
        apiFetch("/fonts/be-vietnam-pro-700.ttf"),
      ]);
      if (!regular.ok || !bold.ok) throw new Error("pdf_font_unavailable");
      return {
        regularBytes: await regular.arrayBuffer(),
        boldBytes: await bold.arrayBuffer(),
      };
    })();
  }
  return fontCache;
};

const rasterizeSvgToPng = async (svgUrl: string, widthPx: number): Promise<ArrayBuffer | null> => {
  try {
    const response = await apiFetch(svgUrl);
    if (!response.ok) return null;
    const svgText = await response.text();
    const blob = new Blob([svgText], { type: "image/svg+xml;charset=utf-8" });
    const objectUrl = URL.createObjectURL(blob);
    try {
      const image = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error("logo_decode_failed"));
        el.src = objectUrl;
      });
      const scale = widthPx / (image.naturalWidth || widthPx);
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round((image.naturalWidth || widthPx) * scale));
      canvas.height = Math.max(1, Math.round((image.naturalHeight || widthPx) * scale));
      const ctx = canvas.getContext("2d");
      if (!ctx) return null;
      ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
      const pngBlob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob((result) => resolve(result), "image/png"),
      );
      if (!pngBlob) return null;
      return await pngBlob.arrayBuffer();
    } finally {
      URL.revokeObjectURL(objectUrl);
    }
  } catch {
    return null;
  }
};

const fetchAppendixImage = async (
  url: string,
): Promise<{ bytes: ArrayBuffer; kind: "png" | "jpg" } | null> => {
  try {
    const response = await apiFetch(url);
    if (!response.ok) return null;
    const contentType = response.headers.get("content-type") ?? "";
    const bytes = await response.arrayBuffer();
    if (bytes.byteLength < 16) return null;
    const view = new Uint8Array(bytes);
    if (view[0] === 0x89 && view[1] === 0x50) return { bytes, kind: "png" };
    if (view[0] === 0xff && view[1] === 0xd8) return { bytes, kind: "jpg" };
    if (contentType.includes("png")) return { bytes, kind: "png" };
    if (contentType.includes("jpeg") || contentType.includes("jpg"))
      return { bytes, kind: "jpg" };
    return null;
  } catch {
    return null;
  }
};

const wrapLines = (
  font: import("pdf-lib").PDFFont,
  text: string,
  size: number,
  maxWidth: number,
): string[] => {
  const out: string[] = [];
  for (const paragraph of text.split("\n")) {
    const words = paragraph.split(/(\s+)/).filter((part) => part.length > 0);
    let line = "";
    for (const word of words) {
      const trial = line.length === 0 ? word : `${line}${word}`;
      if (font.widthOfTextAtSize(trial, size) <= maxWidth || line.length === 0) {
        line = trial;
        continue;
      }
      out.push(line.trimEnd());
      line = word.trimStart();
    }
    out.push(line.trimEnd());
  }
  return out.filter((line, index) => line.length > 0 || index === out.length - 1);
};

type Cursor = {
  lib: PdfLib;
  doc: import("pdf-lib").PDFDocument;
  fonts: LoadedFont;
  page: import("pdf-lib").PDFPage;
  y: number;
  marginX: number;
  bottom: number;
  width: number;
  height: number;
};

const newPage = (cursor: Cursor): void => {
  cursor.page = cursor.doc.addPage([cursor.width, cursor.height]);
  cursor.y = cursor.height - (cursor.height > 600 ? 36 : 28);
};

const ensureSpace = (cursor: Cursor, needed: number): void => {
  if (cursor.y - needed < cursor.bottom) {
    newPage(cursor);
  }
};

const drawTextBlock = (
  cursor: Cursor,
  lines: { text: string; size: number; bold?: boolean; align?: PdfAlign; gap?: number }[],
): void => {
  for (const line of lines) {
    const font = line.bold ? cursor.fonts.bold : cursor.fonts.regular;
    const size = line.size;
    const wrapped = wrapLines(font, line.text, size, cursor.width - cursor.marginX * 2);
    for (const piece of wrapped) {
      ensureSpace(cursor, size + 4);
      const textWidth = font.widthOfTextAtSize(piece, size);
      const x =
        line.align === "center"
          ? cursor.marginX + (cursor.width - cursor.marginX * 2 - textWidth) / 2
          : line.align === "right"
            ? cursor.width - cursor.marginX - textWidth
            : cursor.marginX;
      cursor.page.drawText(piece, { x, y: cursor.y - size, size, font });
      cursor.y -= size + (line.gap ?? 3);
    }
  }
};

const drawTable = (cursor: Cursor, model: PdfDocModel, baseSize: number): void => {
  const { lib } = cursor;
  const tableWidth = cursor.width - cursor.marginX * 2;
  const colWidths = model.widths.map((fraction) => fraction * tableWidth);
  const headerSize = baseSize;
  const cellPad = 4;

  const drawRow = (cells: string[], isHeader: boolean): void => {
    const size = isHeader ? headerSize : baseSize;
    const cellLines = cells.map((cell, index) =>
      wrapLines(
        isHeader ? cursor.fonts.bold : cursor.fonts.regular,
        cell,
        size,
        Math.max(20, (colWidths[index] ?? 0) - cellPad * 2),
      ),
    );
    const rowHeight =
      Math.max(...cellLines.map((lines) => lines.length), 1) * (size + 3) + cellPad * 2;
    ensureSpace(cursor, rowHeight);
    if (isHeader) {
      cursor.page.drawRectangle({
        x: cursor.marginX,
        y: cursor.y - rowHeight,
        width: tableWidth,
        height: rowHeight,
        color: lib.rgb(0.94, 0.94, 0.94),
      });
    }
    let x = cursor.marginX;
    cells.forEach((_, index) => {
      const colWidth = colWidths[index] ?? 0;
      const align = model.aligns[index] ?? "left";
      const lines = cellLines[index] ?? [""];
      const activeFont = isHeader ? cursor.fonts.bold : cursor.fonts.regular;
      lines.forEach((line, lineIndex) => {
        const textWidth = activeFont.widthOfTextAtSize(line, size);
        const innerX =
          align === "center"
            ? x + (colWidth - textWidth) / 2
            : align === "right"
              ? x + colWidth - cellPad - textWidth
              : x + cellPad;
        cursor.page.drawText(line, {
          x: innerX,
          y: cursor.y - cellPad - size - lineIndex * (size + 3),
          size,
          font: activeFont,
        });
      });
      cursor.page.drawRectangle({
        x,
        y: cursor.y - rowHeight,
        width: colWidth,
        height: rowHeight,
        borderColor: lib.rgb(0.55, 0.55, 0.55),
        borderWidth: 0.5,
      });
      x += colWidth;
    });
    cursor.y -= rowHeight;
  };

  drawRow(model.head, true);
  for (const row of model.rows) drawRow(row, false);
};

export const renderPdfModel = async (
  model: PdfDocModel,
  options?: {
    logoPngBytes?: ArrayBuffer | null;
    appendixImage?: { bytes: ArrayBuffer; kind: "png" | "jpg" } | null;
    fontBytes?: { regularBytes: ArrayBuffer; boldBytes: ArrayBuffer };
  },
): Promise<Uint8Array> => {
  const [lib, fontkitModule] = await Promise.all([
    import("pdf-lib"),
    import("@pdf-lib/fontkit"),
  ]);
  const fontkit = fontkitModule.default ?? fontkitModule;
  const doc = await lib.PDFDocument.create();
  doc.registerFontkit(fontkit as never);
  const { regularBytes, boldBytes } = options?.fontBytes ?? (await loadFontBytes());
  const fonts: LoadedFont = {
    regular: await doc.embedFont(regularBytes.slice(0), { subset: true }),
    bold: await doc.embedFont(boldBytes.slice(0), { subset: true }),
  };
  doc.setTitle(model.title);

  const landscape = model.orientation === "A5-landscape";
  const width = 595.28;
  const height = landscape ? 419.53 : 841.89;
  const marginX = landscape ? 32 : 40;
  const bottom = landscape ? 28 : 40;
  const cursor: Cursor = {
    lib,
    doc,
    fonts,
    page: doc.addPage([width, height]),
    y: landscape ? height - 28 : height - 36,
    marginX,
    bottom,
    width,
    height,
  };
  const baseSize = landscape ? 8.5 : 9.5;
  const cyan = lib.rgb(0.04, 0.4, 0.76);

  if (options?.logoPngBytes) {
    try {
      const logo = await doc.embedPng(options.logoPngBytes.slice(0));
      const logoWidth = 76;
      const logoHeight = logoWidth * (logo.height / logo.width);
      cursor.page.drawImage(logo, {
        x: width - marginX - logoWidth,
        y: cursor.y - logoHeight,
        width: logoWidth,
        height: logoHeight,
      });
    } catch {
      void 0;
    }
  }
  drawTextBlock(cursor, [
    { text: companyLetterheadLines()[0] ?? "", size: 11, bold: true },
    { text: companyLetterheadLines()[1] ?? "", size: 8.5 },
    { text: companyLetterheadLines()[2] ?? "", size: 8.5, gap: 1 },
  ]);
  const ruleY = cursor.y - 2;
  cursor.page.drawLine({
    start: { x: marginX, y: ruleY },
    end: { x: width - marginX, y: ruleY },
    thickness: 1.5,
    color: cyan,
  });
  cursor.y = ruleY - 10;

  drawTextBlock(cursor, [
    { text: model.title, size: landscape ? 14 : 16, bold: true, align: "center", gap: 2 },
    { text: model.meta, size: 9.5, align: "center", gap: 6 },
  ]);

  if (model.intro) {
    drawTextBlock(cursor, [{ text: model.intro, size: baseSize, gap: 5 }]);
  }

  for (const row of model.infoRows) {
    const label = `${row.label} `;
    const labelWidth = cursor.fonts.bold.widthOfTextAtSize(label, baseSize);
    const valueWidth = cursor.width - marginX * 2 - labelWidth;
    const valueLines = wrapLines(cursor.fonts.regular, row.value, baseSize, valueWidth);
    valueLines.forEach((valueLine, index) => {
      ensureSpace(cursor, baseSize + 3);
      if (index === 0) {
        cursor.page.drawText(label, {
          x: marginX,
          y: cursor.y - baseSize,
          size: baseSize,
          font: cursor.fonts.bold,
        });
      }
      cursor.page.drawText(valueLine, {
        x: marginX + (index === 0 ? labelWidth : 0),
        y: cursor.y - baseSize,
        size: baseSize,
        font: cursor.fonts.regular,
      });
      cursor.y -= baseSize + 3;
    });
  }
  if (model.infoRows.length > 0) cursor.y -= 4;

  if (model.rows.length > 0) {
    drawTable(cursor, model, baseSize);
    cursor.y -= 2;
  }

  for (const total of model.totals) {
    ensureSpace(cursor, baseSize + 4);
    const valueFont = total.strong ? cursor.fonts.bold : cursor.fonts.regular;
    const labelFont = total.strong ? cursor.fonts.bold : cursor.fonts.regular;
    cursor.page.drawText(total.label, {
      x: marginX,
      y: cursor.y - baseSize,
      size: baseSize,
      font: labelFont,
    });
    const valueWidth = valueFont.widthOfTextAtSize(total.value, baseSize);
    cursor.page.drawText(total.value, {
      x: width - marginX - valueWidth,
      y: cursor.y - baseSize,
      size: baseSize,
      font: valueFont,
      color: total.strong ? lib.rgb(0.75, 0.05, 0.05) : lib.rgb(0, 0, 0),
    });
    cursor.y -= baseSize + 4;
  }
  if (model.totals.length > 0) cursor.y -= 2;

  if (model.words) {
    drawTextBlock(cursor, [{ text: model.words, size: baseSize, gap: 5 }]);
  }

  for (const section of model.sections) {
    drawTextBlock(cursor, [{ text: section.heading, size: baseSize, bold: true, gap: 2 }]);
    for (const bullet of section.bullets) {
      const wrapped = wrapLines(cursor.fonts.regular, `\u2022 ${bullet}`, baseSize, cursor.width - marginX * 2 - 10);
      for (const line of wrapped) {
        ensureSpace(cursor, baseSize + 3);
        cursor.page.drawText(line, {
          x: marginX + 10,
          y: cursor.y - baseSize,
          size: baseSize,
          font: cursor.fonts.regular,
        });
        cursor.y -= baseSize + 3;
      }
    }
    cursor.y -= 4;
  }

  if (model.signRoles.length > 0) {
    ensureSpace(cursor, 70);
    const colWidth = (width - marginX * 2) / model.signRoles.length;
    model.signRoles.forEach((role, index) => {
      const roleLines = role.split("\n");
      roleLines.forEach((roleLine, lineIndex) => {
        const roleWidth = cursor.fonts.bold.widthOfTextAtSize(roleLine, baseSize);
        cursor.page.drawText(roleLine, {
          x: marginX + index * colWidth + (colWidth - roleWidth) / 2,
          y: cursor.y - baseSize - lineIndex * (baseSize + 2),
          size: baseSize,
          font: cursor.fonts.bold,
        });
      });
      const hintWidth = cursor.fonts.regular.widthOfTextAtSize(model.signHint, 8);
      cursor.page.drawText(model.signHint, {
        x: marginX + index * colWidth + (colWidth - hintWidth) / 2,
        y: cursor.y - baseSize - roleLines.length * (baseSize + 2) - 4,
        size: 8,
        font: cursor.fonts.regular,
      });
    });
    cursor.y -= 70;
  }

  if (model.appendix && options?.appendixImage) {
    const { bytes, kind } = options.appendixImage;
    try {
      const image =
        kind === "png" ? await doc.embedPng(bytes.slice(0)) : await doc.embedJpg(bytes.slice(0));
      newPage(cursor);
      drawTextBlock(cursor, [
        { text: model.appendix.title, size: 12, bold: true, align: "center", gap: 2 },
        { text: model.appendix.caption, size: 9.5, align: "center", gap: 6 },
      ]);
      const maxWidth = width - marginX * 2;
      const maxHeight = cursor.y - bottom;
      const scale = Math.min(maxWidth / image.width, maxHeight / image.height, 1);
      const drawWidth = image.width * scale;
      const drawHeight = image.height * scale;
      cursor.page.drawImage(image, {
        x: marginX + (maxWidth - drawWidth) / 2,
        y: cursor.y - drawHeight,
        width: drawWidth,
        height: drawHeight,
      });
    } catch {
      void 0;
    }
  }

  const pages = doc.getPages();
  const footer = "V\u1ea1n Ph\u00e1t \u2022 baobivanphat.com";
  pages.forEach((page, index) => {
    const label = pages.length > 1 ? `${footer} \u2022 Trang ${index + 1}/${pages.length}` : footer;
    const size = 7.5;
    const textWidth = fonts.regular.widthOfTextAtSize(label, size);
    page.drawText(label, {
      x: (width - textWidth) / 2,
      y: bottom - 14,
      size,
      font: fonts.regular,
      color: lib.rgb(0.45, 0.45, 0.45),
    });
  });

  return doc.save();
};

let lastObjectUrl: string | null = null;
let pageHideWired = false;

export const exportPdfModel = async (model: PdfDocModel): Promise<void> => {
  if (typeof document === "undefined") return;
  const [logoPngBytes, appendixImage] = await Promise.all([
    rasterizeSvgToPng("/brand/logo-vanphat-mark.svg", 240),
    model.appendix ? fetchAppendixImage(model.appendix.imageUrl) : Promise.resolve(null),
  ]);
  const bytes = await renderPdfModel(model, { logoPngBytes, appendixImage });
  const blob = new Blob([bytes.buffer as ArrayBuffer], { type: "application/pdf" });
  if (lastObjectUrl) URL.revokeObjectURL(lastObjectUrl);
  const url = URL.createObjectURL(blob);
  lastObjectUrl = url;
  if (!pageHideWired) {
    pageHideWired = true;
    window.addEventListener("pagehide", () => {
      if (lastObjectUrl) URL.revokeObjectURL(lastObjectUrl);
      lastObjectUrl = null;
    });
  }
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = model.filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
};
