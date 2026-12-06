import { describe, expect, it } from "vitest";

import {
  buildIsolatedPrintHtml,
  pageCssForKind,
} from "./print-service.ts";

describe("pageCssForKind", () => {
  it("uses landscape A5 for delivery slips and portrait A4 otherwise", () => {
    expect(pageCssForKind("delivery")).toContain("landscape");
    expect(pageCssForKind("contract")).toContain("portrait");
    expect(pageCssForKind("default")).toContain("portrait");
  });
});

describe("buildIsolatedPrintHtml", () => {
  it("embeds the sheet body inside a standalone printable document", () => {
    const html = buildIsolatedPrintHtml("<div>HỢP ĐỒNG MUA BÁN</div>", "contract");
    expect(html).toContain("<div>HỢP ĐỒNG MUA BÁN</div>");
    expect(html).toContain("@page");
    expect(html).toContain("portrait");
  });

  it("keeps the delivery landscape rule in the isolated output", () => {
    const html = buildIsolatedPrintHtml("<div>PHIẾU XUẤT KHO</div>", "delivery");
    expect(html).toContain("PHIẾU XUẤT KHO");
    expect(html).toContain("landscape");
  });
});
