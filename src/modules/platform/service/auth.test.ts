import { describe, expect, it } from "vitest";

import { sessionCookieAttributes } from "./auth.ts";

describe("sessionCookieAttributes", () => {
  it("pins httpOnly and lax sameSite with secure on https", () => {
    expect(
      sessionCookieAttributes({ BETTER_AUTH_URL: "https://app.example" }),
    ).toEqual({
      httpOnly: true,
      sameSite: "lax",
      secure: true,
    });
  });

  it("drops secure on http so local dev and E2E still work", () => {
    expect(
      sessionCookieAttributes({ BETTER_AUTH_URL: "http://localhost:8787" }),
    ).toEqual({
      httpOnly: true,
      sameSite: "lax",
      secure: false,
    });
  });
});
