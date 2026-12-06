import type { OrderView } from "../model/order.ts";
import type { QuotationView } from "../model/quotation.ts";
import {
  bankBulletLines,
  capitalizeWords,
  CONTRACT_TERMS,
  CONTRACT_TERMS_READY_MADE,
  exportPdfModel,
  fmtVND,
  formatDocumentDate,
  pdfFilenameFor,
  VAT_RATE_PERCENT,
  type GoodsLine,
  type PdfDocModel,
} from "../../platform/public.ts";
import { designFileUrl } from "./MediaThumb.tsx";
import {
  bookedTotals,
  quotationPrintModel,
  settledTotals,
  type SalesPrintDoc,
} from "./order-print.tsx";
import { GROUP_UNIT } from "./labels.ts";

const SIGN_HINT = "(K\u00fd, ghi r\u00f5 h\u1ecd t\u00ean)";

const lineCell = (line: GoodsLine): string =>
  line.specs.length > 0 ? `${line.name}\n${line.specs.join("\n")}` : line.name;

const goodsHead = [
  "STT",
  "N\u1ed9i Dung & Quy C\u00e1ch S\u1ea3n Xu\u1ea5t",
  "\u0110VT",
  "S\u1ed1 L\u01b0\u1ee3ng\n(D\u1ef1 Ki\u1ebfn)",
  "Gi\u00e1\nCh\u01b0a VAT",
  "Th\u00e0nh Ti\u1ec1n\nCh\u01b0a VAT",
];

const GOODS_WIDTHS = [0.05, 0.42, 0.08, 0.14, 0.14, 0.17];
const GOODS_ALIGNS = ["center", "left", "center", "right", "right", "right"] as const;

const moneyRows = (lines: GoodsLine[]): string[][] =>
  lines.map((line, index) => [
    String(index + 1),
    lineCell(line),
    line.unit,
    fmtVND(line.qty),
    fmtVND(line.price),
    fmtVND(line.amount ?? Math.round(line.qty * line.price)),
  ]);

const moneyTotals = (
  subtotal: number,
  vat: number,
  grand: number,
  grandLabel: string,
): PdfDocModel["totals"] => [
  { label: "T\u1ed5ng Ch\u01b0a VAT", value: fmtVND(subtotal) },
  { label: `VAT ${VAT_RATE_PERCENT}%`, value: fmtVND(vat) },
  { label: grandLabel, value: fmtVND(grand), strong: true },
];

const wordsLine = (grand: number): string =>
  `B\u1eb1ng ch\u1eef: ${capitalizeWords(grand)} \u0111\u1ed3ng.`;

const appendixFor = (
  title: string,
  caption: string,
  designFileKey: string | null,
): PdfDocModel["appendix"] =>
  designFileKey
    ? { title, caption, imageUrl: designFileUrl(designFileKey) }
    : undefined;

export const quotationPdfModel = (quote: QuotationView): PdfDocModel => {
  const built = quotationPrintModel(quote);
  const subtotal = built.goods + built.tool;
  const vat = built.grand - built.goods - built.tool;
  return {
    filename: pdfFilenameFor("quotation", quote.code),
    orientation: "A4-portrait",
    title: "B\u1ea2NG B\u00c1O GI\u00c1",
    meta: `M\u00e3 b\u00e1o gi\u00e1: ${quote.code}   |   Ng\u00e0y b\u00e1o gi\u00e1: ${formatDocumentDate(quote.createdAt)}`,
    intro:
      "C\u00f4ng ty TNHH SXTM Bao B\u00ec V\u1ea1n Ph\u00e1t tr\u00e2n tr\u1ecdng g\u1eedi \u0111\u1ebfn Qu\u00fd kh\u00e1ch h\u00e0ng b\u1ea3ng b\u00e1o gi\u00e1 bao b\u00ec nh\u01b0 sau:",
    infoRows: [{ label: "K\u00ednh g\u1eedi:", value: quote.customer.name }],
    head: goodsHead,
    widths: [...GOODS_WIDTHS],
    aligns: [...GOODS_ALIGNS],
    rows: moneyRows(built.lines),
    totals: moneyTotals(subtotal, vat, built.grand, "T\u1ed5ng C\u1ed9ng Thanh To\u00e1n"),
    words: wordsLine(built.grand),
    sections: [
      ...(quote.toolAmount > 0 && quote.printType === "rotogravure"
        ? [
            {
              heading: "",
              bullets: [
                "D\u00f9ng bao nhi\u00eau m\u00e0u, t\u00ednh b\u1ea5y nhi\u00eau c\u00e2y tr\u1ee5c.",
              ],
            },
          ]
        : []),
      { heading: "Ghi ch\u00fa & \u0110i\u1ec1u kho\u1ea3n th\u1ef1c hi\u1ec7n:", bullets: [...built.notes] },
      {
        heading: "Ti\u1ebfn \u0111\u1ed9 & Th\u00f4ng tin thanh to\u00e1n:",
        bullets: [
          ...built.payments.map((payment) => `${payment.label}: ${payment.detail}`),
          ...bankBulletLines(),
        ],
      },
    ],
    signRoles: ["", "C\u00d4NG TY BAO B\u00cc V\u1ea0N PH\u00c1T\nGi\u00e1m \u0110\u1ed1c"],
    signHint: SIGN_HINT,
    appendix: appendixFor(
      "PH\u1ee4 L\u1ee4C: H\u00ccNH \u1ea2NH THI\u1ebeT K\u1ebe DUY\u1ec6T M\u1eaaU",
      `(\u0110\u00ednh k\u00e8m theo b\u00e1o gi\u00e1 s\u1ed1: ${quote.code} \u2014 Ng\u00e0y: ${formatDocumentDate(quote.createdAt)})`,
      quote.designFileKey,
    ),
  };
};

const customerRows = (
  order: OrderView,
): { label: string; value: string }[] => [
  { label: "Kh\u00e1ch h\u00e0ng:", value: order.customer.name },
  {
    label: "M\u00e3 s\u1ed1 thu\u1ebf:",
    value: `${order.customer.taxCode ?? "\u2014"}    |    \u0110i\u1ec7n tho\u1ea1i: ${order.customer.contactPhone ?? "\u2014"}`,
  },
  { label: "\u0110\u1ecba ch\u1ec9 nh\u1eadn h\u00e0ng:", value: order.customer.shippingAddress ?? "\u2014" },
];

const isReadyMade = (order: OrderView): boolean =>
  order.productGroup === "tui_ngcs" || order.productGroup === "single_film_pouch";

const orderTermsBullets = (order: OrderView): string[] => {
  const readyMade = isReadyMade(order);
  return [
    readyMade
      ? "\u0110\u1ee3t 1 (\u0110\u1eb7t c\u1ecdc): 50% ti\u1ec1n h\u00e0ng ngay khi duy\u1ec7t m\u1eabu \u0111\u1ec3 ti\u1ebfn h\u00e0nh s\u1ea3n xu\u1ea5t (in l\u1ee5a)."
      : "\u0110\u1ee3t 1 (\u0110\u1eb7t c\u1ecdc): 50% ti\u1ec1n h\u00e0ng + 100% ti\u1ec1n tr\u1ee5c in ngay khi x\u00e1c nh\u1eadn \u0111\u01a1n \u0111\u1eb7t h\u00e0ng v\u00e0 duy\u1ec7t file thi\u1ebft k\u1ebf.",
    "\u0110\u1ee3t 2 (T\u1ea5t to\u00e1n): 50% ti\u1ec1n h\u00e0ng c\u00f2n l\u1ea1i tr\u01b0\u1edbc khi \u0111\u00f3ng v\u00f2i (\u0111\u1ed1i v\u1edbi t\u00fai c\u00f3 v\u00f2i) ho\u1eb7c tr\u01b0\u1edbc khi giao h\u00e0ng xu\u1ea5t kho.",
    ...bankBulletLines(),
    readyMade
      ? "Dung sai s\u1ea3n xu\u1ea5t: \u0110\u01a1n h\u00e0ng kh\u00f4ng \u00e1p d\u1ee5ng dung sai; s\u1ed1 l\u01b0\u1ee3ng th\u1ef1c xu\u1ea5t = s\u1ed1 l\u01b0\u1ee3ng \u0111\u1eb7t h\u00e0ng."
      : "Dung sai s\u1ea3n xu\u1ea5t: Giao v\u01b0\u1ee3t t\u1ed1i \u0111a +20% theo quy chu\u1ea9n ng\u00e0nh bao b\u00ec m\u00e0ng gh\u00e9p ph\u1ee9c h\u1ee3p; t\u00ednh ti\u1ec1n theo s\u1ed1 l\u01b0\u1ee3ng th\u1ef1c xu\u1ea5t (th\u1ef1c giao \u2013 th\u1ef1c thu).",
    readyMade
      ? "Th\u1eddi gian giao h\u00e0ng: 06 \u2013 08 ng\u00e0y l\u00e0m vi\u1ec7c k\u1ec3 t\u1eeb ng\u00e0y duy\u1ec7t m\u1eabu (tr\u1eeb T7, Ch\u1ee7 nh\u1eadt, ng\u00e0y l\u1ec5)."
      : "Th\u1eddi gian giao h\u00e0ng: 17 \u2013 22 ng\u00e0y l\u00e0m vi\u1ec7c k\u1ec3 t\u1eeb ng\u00e0y ho\u00e0n t\u1ea5t tr\u1ee5c in v\u00e0 k\u00fd duy\u1ec7t m\u1eabu (tr\u1eeb Ch\u1ee7 nh\u1eadt, ng\u00e0y l\u1ec5).",
    "B\u1ea3n quy\u1ec1n th\u01b0\u01a1ng hi\u1ec7u: Kh\u00e1ch h\u00e0ng cam k\u1ebft ch\u1ecbu tr\u00e1ch nhi\u1ec7m 100% v\u1ec1 t\u00ednh h\u1ee3p ph\u00e1p c\u1ee7a nh\u00e3n hi\u1ec7u v\u00e0 n\u1ed9i dung in \u1ea5n.",
  ];
};

const contractHead = [
  "STT",
  "T\u00ean h\u00e0ng & Quy c\u00e1ch k\u1ef9 thu\u1eadt",
  "\u0110VT",
  "S\u1ed1 l\u01b0\u1ee3ng",
  "\u0110\u01a1n gi\u00e1 (VN\u0110)",
  "Th\u00e0nh ti\u1ec1n (VN\u0110)",
];
const CONTRACT_WIDTHS = [0.04, 0.46, 0.08, 0.12, 0.14, 0.16];

export const orderSheetPdfModel = (
  doc: Exclude<SalesPrintDoc, "quotation">,
  order: OrderView,
): PdfDocModel => {
  const date = formatDocumentDate(order.createdAt);
  if (doc === "delivery") {
    return {
      filename: pdfFilenameFor("delivery", order.code),
      orientation: "A5-landscape",
      title: "PHI\u1ebeU XU\u1ea4T KHO",
      meta: `S\u1ed1 phi\u1ebfu: ${order.code}   \u2022   Ng\u00e0y xu\u1ea5t: ${date}   \u2022   Theo \u0111\u01a1n h\u00e0ng: ${order.code}`,
      infoRows: [
        { label: "Kh\u00e1ch h\u00e0ng:", value: order.customer.name.toUpperCase() },
        {
          label: "Kho xu\u1ea5t h\u00e0ng:",
          value: "Kho B\u00ecnh Ch\u00e1nh \u2014 336 \u0110o\u00e0n Nguy\u1ec5n Tu\u1ea5n, X\u00e3 H\u01b0ng Long, H. B\u00ecnh Ch\u00e1nh, TP.HCM",
        },
      ],
      head: [
        "STT",
        "T\u00ean h\u00e0ng h\u00f3a & Quy c\u00e1ch bao b\u00ec",
        "\u0110VT",
        "S\u1ed1 l\u01b0\u1ee3ng y\u00eau c\u1ea7u",
        "Th\u1ef1c xu\u1ea5t",
        "Ghi ch\u00fa",
      ],
      widths: [0.05, 0.45, 0.1, 0.14, 0.14, 0.12],
      aligns: ["center", "left", "center", "right", "right", "center"],
      rows: order.lines.map((line, index) => {
        const qty = line.ledger.settled > 0 ? line.ledger.settled : line.quantity;
        return [
          String(index + 1),
          line.productName,
          GROUP_UNIT[line.productGroup],
          fmtVND(line.quantity),
          fmtVND(qty),
          "\u0110\u1ee7 chu\u1ea9n",
        ];
      }),
      totals: [],
      words: "",
      sections: [],
      signRoles: [
        "NG\u01af\u1edcI L\u1eacP BI\u1ec2U",
        "TH\u1ee6 KHO XU\u1ea4T",
        "NG\u01af\u1edcI GIAO H\u00c0NG",
        "KH\u00c1CH H\u00c0NG NH\u1eacN",
      ],
      signHint: SIGN_HINT,
      appendix: undefined,
    };
  }
  if (doc === "production") {
    const booked = bookedTotals(order);
    return {
      filename: pdfFilenameFor("production", order.code),
      orientation: "A4-portrait",
      title: "L\u1ec6NH S\u1ea2N XU\u1ea4T",
      meta: `M\u00e3 \u0111\u01a1n h\u00e0ng: ${order.code}   |   Ng\u00e0y l\u1eadp: ${date}`,
      infoRows: [],
      head: goodsHead,
      widths: [...GOODS_WIDTHS],
      aligns: [...GOODS_ALIGNS],
      rows: moneyRows(booked.lines),
      totals: moneyTotals(booked.subtotal, booked.vat, booked.grand, "T\u1ed5ng C\u1ed9ng Thanh To\u00e1n"),
      words: wordsLine(booked.grand),
      sections: [
        {
          heading: "C\u00f4ng \u0111o\u1ea1n x\u01b0\u1edfng:",
          bullets: ["[ ] Gh\u00e9p     [ ] Chia cu\u1ed9n     [ ] C\u1eaft     [ ] Ph\u1ee5 ki\u1ec7n"],
        },
        ...(order.note
          ? [{ heading: "Ghi ch\u00fa s\u1ea3n xu\u1ea5t:", bullets: [order.note] }]
          : []),
      ],
      signRoles: ["QU\u1ea2N L\u00dd X\u01af\u1edeNG", "TR\u01af\u1edeNG CA / TH\u1ee2 V\u1eacN H\u00c0NH"],
      signHint: SIGN_HINT,
      appendix: undefined,
    };
  }
  if (doc === "payment_request" || doc === "settlement") {
    const settledAgain = settledTotals(order);
    const payment = doc === "payment_request";
    return {
      filename: pdfFilenameFor(doc, order.code),
      orientation: "A4-portrait",
      title: payment ? "TH\u00d4NG B\u00c1O THANH TO\u00c1N" : "BI\u00caN B\u1ea2N \u0110\u1ed0I SO\u00c1T C\u00d4NG N\u1ee2",
      meta: `M\u00e3 \u0111\u01a1n h\u00e0ng: ${order.code}   |   Ng\u00e0y l\u1eadp: ${date}`,
      infoRows: [
        { label: "B\u00ean mua:", value: order.customer.name },
        { label: "M\u00e3 \u0111\u01a1n h\u00e0ng:", value: order.code },
      ],
      head: goodsHead,
      widths: [...GOODS_WIDTHS],
      aligns: [...GOODS_ALIGNS],
      rows: moneyRows(settledAgain.lines),
      totals: payment
        ? [
            { label: "Gi\u00e1 tr\u1ecb h\u00e0ng th\u1ef1c t\u1ebf", value: fmtVND(settledAgain.subtotal) },
            { label: `Thu\u1ebf VAT ${VAT_RATE_PERCENT}%`, value: fmtVND(settledAgain.vat) },
            { label: "T\u1ed5ng c\u1ed9ng thanh to\u00e1n", value: fmtVND(settledAgain.grand), strong: true },
          ]
        : moneyTotals(settledAgain.subtotal, settledAgain.vat, settledAgain.grand, "T\u1ed5ng C\u1ed9ng Thanh To\u00e1n"),
      words: wordsLine(settledAgain.grand),
      sections: [
        {
          heading: "",
          bullets: payment
            ? [
                `\u0110\u00e3 thu: ${fmtVND(order.orderPaid)} \u0111`,
                `C\u00f2n ph\u1ea3i thu: ${fmtVND(order.orderReceivable)} \u0111`,
              ]
            : [
                `T\u1ed5ng ti\u1ec1n: ${fmtVND(settledAgain.grand)} \u0111 (\u0111\u00e3 g\u1ed3m VAT)`,
                `\u0110\u00e3 thu: ${fmtVND(order.orderPaid)} \u0111`,
                `C\u00f2n ph\u1ea3i thu: ${fmtVND(order.orderReceivable)} \u0111`,
              ],
        },
        ...(payment
          ? [
              {
                heading: "Th\u00f4ng tin chuy\u1ec3n kho\u1ea3n:",
                bullets: bankBulletLines(),
              },
            ]
          : []),
      ],
      signRoles: payment
        ? ["\u0110\u1ea0I DI\u1ec6N KH\u00c1CH H\u00c0NG", "K\u1ebe TO\u00c1N THANH TO\u00c1N"]
        : ["\u0110\u1ea0I DI\u1ec6N B\u00caN MUA", "\u0110\u1ea0I DI\u1ec6N B\u00caN B\u00c1N"],
      signHint: SIGN_HINT,
      appendix: undefined,
    };
  }
  if (doc === "contract") {
    const booked = bookedTotals(order);
    const readyMade = isReadyMade(order);
    const terms = readyMade ? CONTRACT_TERMS_READY_MADE : CONTRACT_TERMS;
    return {
      filename: pdfFilenameFor("contract", order.code),
      orientation: "A4-portrait",
      title: "H\u1ee2P \u0110\u1ed2NG MUA B\u00c1N",
      meta: `S\u1ed1 h\u1ee3p \u0111\u1ed3ng: H\u0110-${order.code}   \u2022   Ng\u00e0y l\u1eadp: ${date}`,
      infoRows: [
        {
          label: "B\u00ean A (b\u00e1n):",
          value: `C\u00d4NG TY TNHH TM SX BAO B\u00cc V\u1ea0N PH\u00c1T | MST: 0314587660 | Hotline: 0941.201.949 | TK: 060158384267 \u2013 Sacombank CN B\u00ecnh Ch\u00e1nh | \u0110\u1ea1i di\u1ec7n: DO\u00c3N TH\u1eca T\u01af\u1edcNG LAM \u2013 Gi\u00e1m \u0110\u1ed1c`,
        },
        {
          label: "B\u00ean B (mua):",
          value: `${order.customer.name.toUpperCase()} | MST: ${order.customer.taxCode ?? "\u2014"} | \u0110T: ${order.customer.contactPhone ?? "\u2014"} | \u0110\u1ecba ch\u1ec9: ${order.customer.shippingAddress ?? "\u2014"}`,
        },
      ],
      head: contractHead,
      widths: [...CONTRACT_WIDTHS],
      aligns: ["center", "left", "center", "right", "right", "right"],
      rows: moneyRows(booked.lines),
      totals: moneyTotals(booked.subtotal, booked.vat, booked.grand, "T\u1ed4NG GI\u00c1 TR\u1eca H\u1ee2P \u0110\u1ed2NG"),
      words: wordsLine(booked.grand),
      sections: [{ heading: "\u0110i\u1ec1u kho\u1ea3n th\u1ef1c hi\u1ec7n h\u1ee3p \u0111\u1ed3ng:", bullets: [...terms] }],
      signRoles: ["\u0110\u1ea0I DI\u1ec6N B\u00caN B (KH\u00c1CH H\u00c0NG)", "\u0110\u1ea0I DI\u1ec6N B\u00caN A (V\u1ea0N PH\u00c1T)"],
      signHint: SIGN_HINT,
      appendix: appendixFor(
        "PH\u1ee4 L\u1ee4C: H\u00ccNH \u1ea2NH THI\u1ebeT K\u1ebe DUY\u1ec6T M\u1eaaU",
        `(\u0110\u00ednh k\u00e8m theo h\u1ee3p \u0111\u1ed3ng s\u1ed1: H\u0110-${order.code} \u2014 Ng\u00e0y: ${date})`,
        order.designFileKey,
      ),
    };
  }
  const booked = bookedTotals(order);
  return {
    filename: pdfFilenameFor("order", order.code),
    orientation: "A4-portrait",
    title: "\u0110\u01a0N \u0110\u1eb6T H\u00c0NG",
    meta: `S\u1ed1: ${order.code}   \u2022   Ng\u00e0y \u0111\u1eb7t: ${date}`,
    infoRows: customerRows(order),
    head: contractHead,
    widths: [...CONTRACT_WIDTHS],
    aligns: ["center", "left", "center", "right", "right", "right"],
    rows: moneyRows(booked.lines),
    totals: moneyTotals(booked.subtotal, booked.vat, booked.grand, "T\u1ed4NG C\u1ed8NG THANH TO\u00c1N"),
    words: wordsLine(booked.grand),
    sections: [
      { heading: "Ti\u1ebfn \u0111\u1ed9 thanh to\u00e1n & \u0110i\u1ec1u kho\u1ea3n th\u1ef1c hi\u1ec7n:", bullets: orderTermsBullets(order) },
    ],
    signRoles: ["\u0110\u1ea0I DI\u1ec6N KH\u00c1CH H\u00c0NG", "\u0110\u1ea0I DI\u1ec6N V\u1ea0N PH\u00c1T"],
    signHint: SIGN_HINT,
    appendix: appendixFor(
      "PH\u1ee4 L\u1ee4C: H\u00ccNH \u1ea2NH THI\u1ebeT K\u1ebe DUY\u1ec6T M\u1eaaU",
      `(\u0110\u00ednh k\u00e8m theo \u0111\u01a1n \u0111\u1eb7t h\u00e0ng s\u1ed1: ${order.code} \u2014 Ng\u00e0y: ${date})`,
      order.designFileKey,
    ),
  };
};

export const downloadQuotationPdf = (quote: QuotationView): Promise<void> =>
  exportPdfModel(quotationPdfModel(quote));

export const downloadOrderSheetPdf = (doc: SalesPrintDoc, order: OrderView): Promise<void> => {
  if (doc === "quotation") return Promise.resolve();
  return exportPdfModel(orderSheetPdfModel(doc, order));
};
