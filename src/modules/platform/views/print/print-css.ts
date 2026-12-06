export const PRINT_CSS = `
.print-page { width: 210mm; padding: 12mm 12mm 12mm 12mm; box-sizing: border-box; position: relative; margin: 0 auto; page-break-after: always; break-after: page; background: #fff; }
.print-page:last-child { page-break-after: avoid; break-after: avoid; }
.print-page-a5 { width: 100%; padding: 0; box-sizing: border-box; position: relative; margin: 0 auto; page-break-after: avoid; break-after: avoid; background: #fff; }
.print-sheet { max-width: 190mm; margin: 0 auto; padding: 4mm 0; position: relative; font-family: "Be Vietnam Pro", "Segoe UI", Arial, sans-serif; font-size: 12px; color: #000; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
.print-sheet.print-page { max-width: none; padding: 12mm 12mm 12mm 12mm; }
.print-sheet.print-page-a5 { max-width: none; padding: 0; }
.print-watermark { position: absolute; top: 50%; left: 50%; width: 130mm; max-width: 65vw; opacity: 0.045; pointer-events: none; z-index: 0; transform: translate(-50%, -50%); -webkit-print-color-adjust: exact; print-color-adjust: exact; }
.print-watermark img { width: 100%; height: auto; display: block; }
.print-sheet > :not(.print-watermark) { position: relative; z-index: 1; }
.print-letterhead { width: 100%; border-collapse: collapse; border: none; }
.print-letterhead td { border: none; vertical-align: bottom; padding: 0; }
.print-company-name { font-size: 14px; font-weight: 700; color: #0b66c3; text-transform: uppercase; margin-bottom: 3px; }
.print-company-info { font-size: 11px; color: #333; line-height: 1.4; }
.print-logo { width: 120px; height: auto; display: block; margin-left: auto; }
.print-title { text-align: center; margin: 10px 0 8px; }
.print-title h1 { font-size: 22px; margin: 0 0 4px; }
.print-title .meta { font-size: 12px; }
.print-customer { margin: 8px 0; }
.print-customer table, .print-party table { width: 100%; border-collapse: collapse; }
.print-customer td, .print-party td { border: none; padding: 2px 4px; vertical-align: top; }
.print-customer .lbl { width: 90px; font-weight: 600; white-space: nowrap; }
.print-party { margin: 8px 0; page-break-inside: avoid; }
.print-party .lbl { width: 110px; white-space: nowrap; }
.print-party-name { font-weight: 700; margin-bottom: 2px; }
.print-intro { font-style: italic; margin: 8px 0; }
.print-legal-ref { margin: 6px 0; padding-left: 4px; line-height: 1.5; }
.print-contract-date { text-align: center; font-style: italic; margin: 6px 0 8px; }
.print-article { margin-top: 10px; }
.print-article-title { font-weight: 700; margin-bottom: 4px; }
.print-clause { margin: 3px 0; line-height: 1.45; text-align: justify; }
.print-table { width: 100%; border-collapse: collapse; margin-top: 6px; }
.print-table th, .print-table td { border: 1px solid #000; padding: 4px 8px; font-size: 12px; }
.print-table thead th { text-align: center; font-weight: 700; }
.print-stt { text-align: center; width: 5%; }
.print-dvt { text-align: center; }
.print-right { text-align: right; }
.print-spec { margin: 1px 0; }
.print-total-row td { font-size: 13px; }
.print-total-red { color: #c00; }
.print-words { margin: 6px 0; font-style: italic; }
.print-notes, .print-payment { margin-top: 10px; page-break-inside: avoid; }
.print-notes-title { font-weight: 700; margin-bottom: 4px; }
.print-notes-list { margin: 4px 0; padding-left: 20px; }
.print-notes-list li { margin: 2px 0; line-height: 1.45; text-align: justify; }
.print-footer { display: flex; justify-content: space-between; margin-top: 14px; page-break-inside: avoid; }
.print-signer { width: 240px; text-align: center; }
.print-signer .role { font-weight: 700; font-size: 12px; text-transform: uppercase; }
.print-signer .sub { font-size: 11px; color: #333; margin-top: 3px; }
.print-img-page { page-break-before: always; break-before: page; text-align: center; padding-top: 8mm; background: #fff; position: relative; z-index: 1; }
.print-img-doc { font-size: 11px; color: #555; margin-bottom: 6px; }
.print-img-name { font-size: 18px; font-weight: 700; margin: 0 0 6px; }
.print-img-actions { text-align: center; margin-bottom: 8px; }
.print-rotate-btn { background: #f1f5f9; border: 1px solid #cbd5e1; border-radius: 6px; padding: 4px 12px; font-size: 12px; font-weight: 600; color: #334155; cursor: pointer; display: inline-flex; align-items: center; gap: 5px; font-family: inherit; transition: all 0.15s ease; }
.print-rotate-btn:hover { background: #e2e8f0; color: #0f172a; }
.print-img-frame { min-height: 180mm; display: flex; align-items: center; justify-content: center; color: #888; position: relative; }
.print-img-frame img { max-width: 100%; max-height: 180mm; object-fit: contain; }
.print-img-frame.is-rotated { min-height: 230mm; position: relative; }
.print-img-frame.is-rotated img { position: absolute; top: 50%; left: 50%; transform: translate(-50%, -50%) rotate(90deg); max-width: 230mm; max-height: 180mm; width: auto; height: auto; object-fit: contain; }

.delivery-doc { font-family: 'Be Vietnam Pro', sans-serif; font-size: 10px; line-height: 1.35; color: #111; background: #fff; -webkit-print-color-adjust: exact; print-color-adjust: exact; position: relative; }
.delivery-doc .print-watermark { position: fixed; top: 50%; left: 50%; width: 240px; max-width: none; opacity: 0.045; transform: translate(-50%, -50%); }
.delivery-doc .doc-title-box { text-align: center; margin: 4px 0 6px 0; }
.delivery-doc .doc-title { font-size: 16px; font-weight: 800; color: #111; letter-spacing: 0.3px; text-transform: uppercase; }
.delivery-doc .doc-meta { font-size: 9.5px; color: #555; margin-top: 1.5px; }
.delivery-doc .info-box { width: 100%; border: none; border-radius: 0; padding: 4px 0; margin-bottom: 6px; }
.delivery-doc .info-table { width: 100%; border-collapse: collapse; }
.delivery-doc .info-table td { padding: 1.5px 4px; font-size: 9.5px; vertical-align: top; border: none; }
.delivery-doc .info-table .lbl { width: 105px; color: #666; font-weight: 500; }
.delivery-doc .info-table .val { color: #111; font-weight: 600; }
.delivery-doc .items-table { width: 100%; border-collapse: collapse; margin-bottom: 6px; border: 1px solid #333; }
.delivery-doc .items-table th { background-color: #f0f4f8; color: #111; font-weight: 700; font-size: 9.5px; text-align: center; padding: 3.5px 4px; border: 1px solid #333; text-transform: uppercase; }
.delivery-doc .items-table td { padding: 3.5px 5px; border: 1px solid #444; font-size: 9px; vertical-align: middle; }
.delivery-doc .col-c { text-align: center; }
.delivery-doc .col-r { text-align: right; font-variant-numeric: tabular-nums; }
.delivery-doc .item-title { font-weight: 700; color: #111; }
.delivery-doc .sign-container { width: 100%; margin-top: 8px; page-break-inside: avoid; break-inside: avoid; }
.delivery-doc .sign-table { width: 100%; border-collapse: collapse; border: none; text-align: center; }
.delivery-doc .sign-table td { border: none; vertical-align: top; padding: 0 4px; }
.delivery-doc .sign-header { font-weight: 700; font-size: 9.5px; text-transform: uppercase; color: #111; }
.delivery-doc .sign-hint { font-size: 8px; color: #777; margin-top: 1px; font-style: italic; }
.delivery-doc .sign-space { height: 48px; }

.contract-doc { font-family: 'Be Vietnam Pro', sans-serif; font-size: 11px; line-height: 1.4; color: #111; background: #fff; -webkit-print-color-adjust: exact; print-color-adjust: exact; position: relative; }
.contract-doc .print-watermark { position: fixed; top: 50%; left: 50%; width: 320px; max-width: none; opacity: 0.045; transform: translate(-50%, -50%); }
.contract-doc .doc-title-box { text-align: center; margin: 6px 0 10px 0; }
.contract-doc .doc-title { font-size: 19px; font-weight: 800; color: #111; letter-spacing: 0.3px; text-transform: uppercase; }
.contract-doc .doc-meta { font-size: 10.5px; color: #555; margin-top: 2px; }
.contract-doc .parties-table { width: 100%; border-collapse: collapse; margin-bottom: 8px; }
.contract-doc .party-box { width: 50%; vertical-align: top; padding: 4px 0; border: none; }
.contract-doc .party-title { font-weight: 800; font-size: 10.5px; color: #111; text-transform: uppercase; margin-bottom: 4px; }
.contract-doc .party-line { font-size: 10px; margin-bottom: 2px; line-height: 1.35; }
.contract-doc .party-line b { color: #444; }
.contract-doc .items-table { width: 100%; border-collapse: collapse; margin-bottom: 8px; border: 1px solid #333; }
.contract-doc .items-table th { background-color: #f0f4f8; color: #111; font-weight: 700; font-size: 10.5px; text-align: center; padding: 5px 4px; border: 1px solid #333; text-transform: uppercase; }
.contract-doc .items-table td { padding: 4.5px 6px; border: 1px solid #444; font-size: 10px; vertical-align: middle; }
.contract-doc .col-c { text-align: center; }
.contract-doc .col-r { text-align: right; font-variant-numeric: tabular-nums; }
.contract-doc .item-title { font-weight: 700; color: #111; font-size: 10.5px; }
.contract-doc .item-desc { color: #444; font-size: 9.5px; line-height: 1.35; margin-top: 1.5px; }
.contract-doc .summary-tr td { font-weight: 600; padding: 4.5px 8px; }
.contract-doc .grand-total-tr td { border-top: 1.5px solid #111 !important; }
.contract-doc .grand-total-lbl { font-size: 11px; font-weight: 800; color: #111; text-transform: uppercase; }
.contract-doc .grand-total { color: #111 !important; font-size: 12.5px !important; font-weight: 800 !important; }
.contract-doc .words-line { margin-bottom: 8px; padding: 4px 8px; font-style: italic; border-left: 3px solid #111; font-size: 10px; }
.contract-doc .terms-box { padding: 2px 0; border: none; margin-top: 6px; page-break-inside: avoid; break-inside: avoid; }
.contract-doc .terms-title { font-weight: 700; font-size: 10.5px; color: #111; text-transform: uppercase; margin-bottom: 4px; }
.contract-doc .terms-box ul { list-style: none; padding-left: 0; }
.contract-doc .terms-box li { position: relative; padding-left: 12px; margin-bottom: 2.5px; font-size: 10px; color: #333; line-height: 1.35; }
.contract-doc .sign-container { width: 100%; margin-top: 15px; page-break-inside: avoid; break-inside: avoid; }
.contract-doc .sign-table { width: 100%; border-collapse: collapse; border: none; text-align: center; }
.contract-doc .sign-table td { border: none; vertical-align: top; padding: 0 12px; }
.contract-doc .sign-header { font-weight: 700; font-size: 10.5px; text-transform: uppercase; color: #111; }
.contract-doc .sign-hint { font-size: 9px; color: #777; margin-top: 2px; font-style: italic; }
.contract-doc .sign-space { height: 65px; }
.contract-doc .customer-info-box { width: 100%; border: none; border-radius: 0; padding: 4px 0; margin-bottom: 10px; }
.contract-doc .customer-table { width: 100%; border-collapse: collapse; }
.contract-doc .customer-table td { padding: 2.5px 4px; font-size: 10.5px; vertical-align: top; }
.contract-doc .customer-table .lbl { width: 120px; color: #666; font-weight: 500; }
.contract-doc .customer-table .val { color: #111; font-weight: 600; }
.contract-doc .page-appendix { page-break-before: always; break-before: page; padding-top: 4px; padding-bottom: 12mm; background: #fff; position: relative; z-index: 1; }
.contract-doc .appendix-head { text-align: center; border-bottom: 2px solid #111; padding-bottom: 4px; margin-bottom: 8px; }
.contract-doc .appendix-head h3 { font-size: 15px; font-weight: 800; color: #111; text-transform: uppercase; letter-spacing: 0.3px; }
.contract-doc .appendix-head p { font-size: 10px; color: #666; margin-top: 2px; }
.contract-doc .design-preview-container { display: flex; align-items: center; justify-content: center; width: 100%; margin: 4px auto; overflow: hidden; }
.contract-doc .design-preview-container img { max-width: 100%; max-height: 235mm; object-fit: contain; display: block; margin: 0 auto; }

@media print {
  html, body { margin: 0; padding: 0; background: #fff; }
  .print-sheet { max-width: none; margin: 0; padding: 0; }
  .print-sheet.print-page { margin: 0 auto; padding: 12mm 12mm 12mm 12mm; }
  .print-sheet.print-page-a5 { margin: 0 auto; padding: 0; }
  .print-watermark { position: fixed; top: 50%; left: 50%; transform: translate(-50%, -50%); width: 100mm; max-width: 50vw; opacity: 0.045; pointer-events: none; z-index: 0; }
  .delivery-doc .print-watermark, .contract-doc .print-watermark { position: fixed; top: 50%; left: 50%; transform: translate(-50%, -50%); width: 100mm; max-width: 50vw; opacity: 0.045; pointer-events: none; z-index: 0; }
  .page-appendix { background: #fff; position: relative; z-index: 1; }
  .print-img-page { background: #fff; position: relative; z-index: 1; padding-top: 12mm; }
  .print-img-actions { display: none !important; }
}
`;

export const DELIVERY_PAGE_CSS = `@page { size: A5 landscape; margin: 6mm 10mm 8mm 10mm; }`;
export const CONTRACT_PAGE_CSS = `@page { size: A4 portrait; margin: 10mm 12mm 14mm 12mm; }`;
