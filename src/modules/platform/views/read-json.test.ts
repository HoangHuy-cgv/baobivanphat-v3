import { describe, expect, it, vi } from "vitest";

import { DecodeError, obj, text } from "../model/decode.ts";
import { apiFetch, ResponseError, readJson, tryReadJson } from "./read-json.ts";

const decodeCode = obj<{ code: string }>({ code: text });

describe("apiFetch", () => {
  it("sends credentials: include by default and encodes json payloads", async () => {
    const mockFetch = vi.fn(async () => new Response("{}", { status: 200 }));
    vi.stubGlobal("fetch", mockFetch);
    try {
      await apiFetch("/api/test", { method: "POST", json: { ok: true } });
      expect(mockFetch).toHaveBeenCalledWith("/api/test", {
        credentials: "include",
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ok: true }),
      });
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

describe("readJson", () => {
  it("returns the decoded payload for a 2xx json response", async () => {
    const response = new Response(JSON.stringify({ code: "DH-2611-001" }), { status: 200 });
    await expect(readJson(response, decodeCode)).resolves.toEqual({ code: "DH-2611-001" });
  });

  it("refuses a failed request instead of returning an empty value", async () => {
    const response = new Response(JSON.stringify({ code: "x" }), { status: 500 });
    await expect(readJson(response, decodeCode)).rejects.toThrow(ResponseError);
    await expect(readJson(response.clone(), decodeCode)).rejects.toThrow("status 500");
  });

  it("refuses a body that does not match the declared shape", async () => {
    const response = new Response(JSON.stringify({ code: 7 }), { status: 200 });
    await expect(readJson(response, decodeCode)).rejects.toThrow(DecodeError);
  });
});

describe("tryReadJson", () => {
  it("decodes 4xx error json payloads and returns null for non-json bodies", async () => {
    const errRes = new Response(JSON.stringify({ code: "forbidden" }), { status: 403 });
    await expect(tryReadJson(errRes, decodeCode)).resolves.toEqual({ code: "forbidden" });
    const textRes = new Response("not-json", { status: 500 });
    await expect(tryReadJson(textRes, decodeCode)).resolves.toBeNull();
  });
});
