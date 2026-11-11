import { redirect } from "react-router";

import { readJson } from "../../platform/public.ts";

import type { ScreenCode } from "../model/roles.ts";
import { decodeMe, type Me } from "./me.ts";

export async function readScreenMe(screen: ScreenCode): Promise<Me | null> {
  const response = await fetch("/api/access/me", { credentials: "include" });
  if (response.status === 401) throw redirect("/sign-in");
  if (response.status === 409) throw redirect("/change-password");
  if (!response.ok) throw new Response(null, { status: response.status });
  const me = await readJson(response, decodeMe);
  return me.screens.includes(screen) ? me : null;
}

export async function screenIsOpen(screen: ScreenCode): Promise<boolean> {
  return (await readScreenMe(screen)) !== null;
}
