import { listOf, obj, oneOf, text } from "../../platform/public.ts";

import type { ActionCode } from "../model/permissions.ts";
import { ACTION_CODES } from "../model/permissions.ts";
import type { Role, ScreenCode } from "../model/roles.ts";
import { ROLE_CODES, SCREEN_CODES } from "../model/roles.ts";

export type Me = {
  employee: { short_name: string; role: Role; roleLabel: string };
  screens: ScreenCode[];
  actions: ActionCode[];
};

export const decodeMe = obj<Me>({
  employee: obj({ short_name: text, role: oneOf(ROLE_CODES), roleLabel: text }),
  screens: listOf(oneOf(SCREEN_CODES)),
  actions: listOf(oneOf(ACTION_CODES)),
});
