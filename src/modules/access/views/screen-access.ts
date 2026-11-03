import { redirect } from "react-router";

import type { ScreenCode } from "../model/roles.ts";
import type { Me } from "./ShellLayout.tsx";

export async function screenIsOpen(screen: ScreenCode): Promise<boolean> {
  const response = await fetch("/api/access/me", { credentials: "include" });
  if (response.status === 401) throw redirect("/sign-in");
  if (response.status === 409) throw redirect("/change-password");
  if (!response.ok) throw new Response(null, { status: response.status });
  const me = (await response.json()) as Me;
  return me.screens.includes(screen);
}
