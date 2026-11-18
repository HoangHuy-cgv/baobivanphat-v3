import type { Env } from "../../platform/public.ts";
import { SupplyError } from "../../supply/public.ts";
import { allowed, json, withSession } from "./session.ts";
import { photoUrl } from "./views.ts";

export const PHOTO_LIMIT_BYTES = 5 * 1024 * 1024;

const PHOTO_TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

const KEY_PATTERN = /^return-photo-[0-9a-f-]{36}\.(jpg|png|webp)$/;

function sniff(bytes: Uint8Array): string | null {
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return "image/png";
  const riff = String.fromCharCode(...bytes.slice(0, 4));
  const webp = String.fromCharCode(...bytes.slice(8, 12));
  if (riff === "RIFF" && webp === "WEBP") return "image/webp";
  return null;
}

export function uploadReturnPhoto(env: Env, request: Request): Promise<Response> {
  return withSession(env, request, { screen: false }, async (session) => {
    if (!allowed(session, "draft_supplier_return")) return json({ error: "no_permission" }, 403);
    const declared = Number(request.headers.get("content-length") ?? "0");
    if (declared > PHOTO_LIMIT_BYTES) throw new SupplyError("photo_too_large", "a return photo is at most 5 MiB");
    const bytes = new Uint8Array(await request.arrayBuffer());
    if (bytes.byteLength > PHOTO_LIMIT_BYTES) throw new SupplyError("photo_too_large", "a return photo is at most 5 MiB");
    const type = (request.headers.get("content-type") ?? "").split(";")[0]?.trim().toLowerCase() ?? "";
    const extension = PHOTO_TYPES[type];
    if (extension === undefined || bytes.byteLength === 0 || sniff(bytes) !== type) {
      throw new SupplyError("invalid_photo", "a return photo is a JPEG, PNG, or WebP image");
    }
    const key = `return-photo-${crypto.randomUUID()}.${extension}`;
    await env.MEDIA.put(key, bytes, {
      httpMetadata: { contentType: type },
      customMetadata: { uploadedBy: session.employeeId },
    });
    return json({ key, url: photoUrl(key) }, 201);
  });
}

export async function assertPhotoStored(env: Env, key: string): Promise<void> {
  if (!KEY_PATTERN.test(key) || (await env.MEDIA.head(key)) === null) {
    throw new SupplyError("missing_proof_photo", `${key} is no uploaded return photo`);
  }
}

export function readReturnPhoto(env: Env, request: Request, key: string): Promise<Response> {
  return withSession(env, request, { screen: false }, async (session) => {
    if (!allowed(session, "draft_supplier_return")) return json({ error: "no_permission" }, 403);
    if (!KEY_PATTERN.test(key)) return json({ error: "missing_proof_photo" }, 404);
    const object = await env.MEDIA.get(key);
    if (object === null) return json({ error: "missing_proof_photo" }, 404);
    return new Response(object.body, {
      status: 200,
      headers: {
        "content-type": object.httpMetadata?.contentType ?? "application/octet-stream",
        "cache-control": "private, max-age=3600",
      },
    });
  });
}
