import { readFileSync } from "node:fs";
import path from "node:path";

import { PDFDocument } from "pdf-lib";
import { describe, expect, it } from "vitest";

import { renderPdfModel, type PdfDocModel } from "./pdf-export.ts";

const fontsDir = path.resolve(import.meta.dirname, "../../../../../public/fonts");

const fontBytes = (): { regularBytes: ArrayBuffer; boldBytes: ArrayBuffer } => ({
  regularBytes: readFileSync(path.join(fontsDir, "be-vietnam-pro-400.ttf")).buffer as ArrayBuffer,
  boldBytes: readFileSync(path.join(fontsDir, "be-vietnam-pro-700.ttf")).buffer as ArrayBuffer,
});

const VIETNAMESE_MODEL: PdfDocModel = {
  filename: "BG-2612-001-bao-gia.pdf",
  orientation: "A4-portrait",
  title: "BẢNG BÁO GIÁ",
  meta: "Mã báo giá: BG-2612-001   |   Ngày báo giá: 06/12/2026",
  intro: "Công ty TNHH SXTM Bao Bì Vạn Phát trân trọng gửi đến Quý khách hàng bảng báo giá bao bì như sau: ẮẰ ẲẴ Ặ Ă Â Đ Ê Ô Ơ Ư",
  infoRows: [
    { label: "Kính gửi:", value: "Khách Hàng Kiểm Thử — ễ ệ ộ ữ ữ" },
    { label: "Mã số thuế:", value: "0312345678    |    Điện thoại: 0901234567" },
  ],
  head: ["STT", "Nội Dung & Quy Cách Sản Xuất", "ĐVT", "Số Lượng", "Giá Chưa VAT", "Thành Tiền Chưa VAT"],
  widths: [0.05, 0.42, 0.08, 0.14, 0.14, 0.17],
  aligns: ["center", "left", "center", "right", "right", "right"],
  rows: [
    ["1", "Túi màng ghép kiểm thử\n220 × 150 • Trục in ống đồng 3 màu", "cái", "2.000", "13.500", "27.000.000"],
    ["2", "Trục in ống đồng 3 màu", "trục", "3", "2.000.000", "6.000.000"],
  ],
  totals: [
    { label: "Tổng Chưa VAT", value: "33.000.000" },
    { label: "VAT 8%", value: "2.640.000" },
    { label: "Tổng Cộng Thanh Toán", value: "35.640.000", strong: true },
  ],
  words: "Bằng chữ: Ba mươi lăm triệu sáu trăm bốn mươi nghìn đồng.",
  sections: [
    { heading: "Ghi chú & Điều khoản thực hiện:", bullets: ["Dung sai sản xuất giao vượt tối đa +20% theo quy chuẩn ngành bao bì màng ghép phức hợp."] },
  ],
  signRoles: ["", "CÔNG TY BAO BÌ VẠN PHÁT\nGiám Đốc"],
  signHint: "(Ký, ghi rõ họ tên)",
  appendix: undefined,
};

describe("renderPdfModel", () => {
  it("emits a loadable vector PDF with the embedded Vietnamese font", async () => {
    const bytes = await renderPdfModel(VIETNAMESE_MODEL, { fontBytes: fontBytes() });
    expect(bytes.length).toBeGreaterThan(2048);
    expect(Buffer.from(bytes.subarray(0, 5)).toString("latin1")).toBe("%PDF-");
    const loaded = await PDFDocument.load(bytes);
    expect(loaded.getPageCount()).toBeGreaterThanOrEqual(1);
    expect(loaded.getTitle()).toBe("BẢNG BÁO GIÁ");
  });

  it("lays the delivery slip out on A5 landscape", async () => {
    const bytes = await renderPdfModel(
      { ...VIETNAMESE_MODEL, orientation: "A5-landscape", totals: [], words: "" },
      { fontBytes: fontBytes() },
    );
    const loaded = await PDFDocument.load(bytes);
    const page = loaded.getPage(0);
    expect(page.getWidth()).toBeGreaterThan(page.getHeight());
  });
});
