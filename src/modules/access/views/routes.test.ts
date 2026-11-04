import { describe, expect, it, vi } from "vitest";

import { shellLoader, signOutAction } from "./ShellLayout.tsx";
import { inventoryAction, inventoryLoader } from "./InventoryPage.tsx";
import { changePasswordAction } from "./ChangePasswordPage.tsx";
import { signInAction } from "./SignInPage.tsx";

const me = {
  employee: { short_name: "Kho", role: "warehouse", roleLabel: "Thủ kho" },
  screens: ["inventory"],
  actions: ["draft_receipt"],
};

function stubFetch(handler: (request: Request) => Response) {
  const calls: Request[] = [];
  vi.stubGlobal("fetch", async (input: RequestInfo | URL, init?: RequestInit) => {
    const request = new Request(new URL(String(input), "http://localhost:5173").href, init);
    calls.push(request);
    return handler(request);
  });
  return calls;
}

describe("route data functions", () => {
  it("sends an unauthorized home load to sign-in", async () => {
    stubFetch(() => new Response(JSON.stringify({ error: "unauthorized" }), { status: 401 }));
    const thrown = await shellLoader().catch((error: unknown) => error);
    expect(thrown).toBeInstanceOf(Response);
    expect((thrown as Response).headers.get("location")).toBe("/sign-in");
    vi.unstubAllGlobals();
  });

  it("returns the employee payload for an authorized home load", async () => {
    stubFetch(() => new Response(JSON.stringify(me), { status: 200 }));
    await expect(shellLoader()).resolves.toEqual(me);
    vi.unstubAllGlobals();
  });

  it("sends a first sign-in to change-password", async () => {
    stubFetch(
      () => new Response(JSON.stringify({ error: "must_change_password" }), { status: 409 }),
    );
    const thrown = await shellLoader().catch((error: unknown) => error);
    expect(thrown).toBeInstanceOf(Response);
    expect((thrown as Response).headers.get("location")).toBe("/change-password");
    vi.unstubAllGlobals();
  });

  it("posts the password change and redirects home on 200", async () => {
    const calls = stubFetch(() => new Response(JSON.stringify({ status: true }), { status: 200 }));
    const form = new FormData();
    form.set("currentPassword", "VanPhat!2026");
    form.set("newPassword", "VanPhat!2026-doi");
    form.set("confirmPassword", "VanPhat!2026-doi");
    const result = await changePasswordAction({
      request: new Request("http://localhost:5173/change-password", { method: "POST", body: form }),
      params: {},
      context: {},
    } as never);
    expect(result).toBeInstanceOf(Response);
    expect((result as Response).headers.get("location")).toBe("/");
    expect(calls[0]?.url).toBe("http://localhost:5173/api/auth/change-password");
    expect(await calls[0]?.clone().json()).toEqual({
      currentPassword: "VanPhat!2026",
      newPassword: "VanPhat!2026-doi",
      revokeOtherSessions: false,
    });
    vi.unstubAllGlobals();
  });

  it("refuses a mismatched confirmation without calling the password route", async () => {
    const calls = stubFetch(() => new Response("{}", { status: 200 }));
    const form = new FormData();
    form.set("currentPassword", "VanPhat!2026");
    form.set("newPassword", "VanPhat!2026-doi");
    form.set("confirmPassword", "khac");
    await expect(
      changePasswordAction({
        request: new Request("http://localhost:5173/change-password", { method: "POST", body: form }),
        params: {},
        context: {},
      } as never),
    ).resolves.toEqual({ error: "password_mismatch" });
    expect(calls).toHaveLength(0);
    vi.unstubAllGlobals();
  });

  it("posts the form as JSON and redirects home on 200", async () => {
    const calls = stubFetch(() => new Response("{}", { status: 200 }));
    const form = new FormData();
    form.set("phoneNumber", "0901000001");
    form.set("password", "VanPhat!2026");
    const result = await signInAction({
      request: new Request("http://localhost:5173/sign-in", { method: "POST", body: form }),
      params: {},
      context: {},
    } as never);
    expect(result).toBeInstanceOf(Response);
    expect((result as Response).headers.get("location")).toBe("/");
    expect(calls[0]?.url).toBe("http://localhost:5173/api/auth/sign-in/phone-number");
    expect(await calls[0]?.clone().json()).toEqual({
      phoneNumber: "0901000001",
      password: "VanPhat!2026",
    });
    vi.unstubAllGlobals();
  });

  it("maps a locked sign-in to the account_locked label key", async () => {
    stubFetch(() => new Response(JSON.stringify({ error: "account_locked" }), { status: 423 }));
    const form = new FormData();
    form.set("phoneNumber", "0901000001");
    form.set("password", "x");
    const result = await signInAction({
      request: new Request("http://localhost:5173/sign-in", { method: "POST", body: form }),
      params: {},
      context: {},
    } as never);
    expect(result).toEqual({ error: "account_locked" });
    vi.unstubAllGlobals();
  });

  it("reports the HTTP status the matrix check returned", async () => {
    stubFetch(() => new Response(JSON.stringify({ error: "no_permission", action: "post_receipt" }), { status: 403 }));
    await expect(inventoryAction()).resolves.toEqual({ status: 403 });
    vi.unstubAllGlobals();
  });

  it("opens the inventory screen for a role that holds it", async () => {
    stubFetch(() => new Response(JSON.stringify(me), { status: 200 }));
    await expect(inventoryLoader()).resolves.toEqual({ screen: "ok" });
    vi.unstubAllGlobals();
  });

  it("refuses the inventory screen for a role without it and reads nothing else", async () => {
    const calls = stubFetch(
      () => new Response(JSON.stringify({ ...me, screens: ["catalog"] }), { status: 200 }),
    );
    await expect(inventoryLoader()).resolves.toEqual({ screen: "refused" });
    expect(calls).toHaveLength(1);
    vi.unstubAllGlobals();
  });

  it("sends an anonymous matrix check to sign-in", async () => {
    stubFetch(() => new Response(JSON.stringify({ error: "unauthorized" }), { status: 401 }));
    const thrown = await (inventoryAction() as Promise<unknown>).catch((error: unknown) => error);
    expect(thrown).toBeInstanceOf(Response);
    expect((thrown as Response).headers.get("location")).toBe("/sign-in");
    vi.unstubAllGlobals();
  });

  it("signs out through the API then returns to sign-in", async () => {
    const calls = stubFetch(() => new Response(JSON.stringify({ success: true }), { status: 200 }));
    const result = await signOutAction();
    expect(result).toBeInstanceOf(Response);
    expect((result as Response).headers.get("location")).toBe("/sign-in");
    expect(calls[0]?.url).toBe("http://localhost:5173/api/auth/sign-out");
    expect(calls[0]?.method).toBe("POST");
    vi.unstubAllGlobals();
  });
});
