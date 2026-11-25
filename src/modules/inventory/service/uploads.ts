import type { Env } from "../../platform/public.ts";
import { isDeliveryPhotoKey } from "../../sales/public.ts";
import { SupplyError } from "../../supply/public.ts";
import { allowed, json, withSession } from "./session.ts";

const PHOTO_LIMIT_BYTES = 5 * 1024 * 1024;

const PHOTO_TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

function photoUrl(key: string): string {
  return `/api/inventory/photos/${encodeURIComponent(key)}`;
}

function sniff(bytes: Uint8Array): string | null {
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return "image/png";
  const riff = String.fromCharCode(...bytes.slice(0, 4));
  const webp = String.fromCharCode(...bytes.slice(8, 12));
  if (riff === "RIFF" && webp === "WEBP") return "image/webp";
  return null;
}

export function uploadDeliveryPhoto(env: Env, request: Request): Promise<Response> {
  return withSession(env, request, { screen: false }, async (session) => {
    if (!allowed(session, "draft_delivery_note_with_one_photo")) {
      return json({ error: "no_permission" }, 403);
    }
    const declared = Number(request.headers.get("content-length") ?? "0");
    if (declared > PHOTO_LIMIT_BYTES) {
      throw new SupplyError("photo_too_large", "a delivery photo is at most 5 MiB");
    }
    const bytes = new Uint8Array(await request.arrayBuffer());
    if (bytes.byteLength > PHOTO_LIMIT_BYTES) {
      throw new SupplyError("photo_too_large", "a delivery photo is at most 5 MiB");
    }
    const type = (request.headers.get("content-type") ?? "").split(";")[0]?.trim().toLowerCase() ?? "";
    const extension = PHOTO_TYPES[type];
    if (extension === undefined || bytes.byteLength === 0 || sniff(bytes) !== type) {
      throw new SupplyError("invalid_photo", "a delivery photo is a JPEG, PNG, or WebP image");
    }
    const key = `delivery-photo-${crypto.randomUUID()}.${extension}`;
    await env.MEDIA.put(key, bytes, {
      httpMetadata: { contentType: type },
      customMetadata: { uploadedBy: session.employeeId },
    });
    return json({ key, url: photoUrl(key) }, 201);
  });
}

export function readDeliveryPhoto(env: Env, request: Request, key: string): Promise<Response> {
  return withSession(env, request, { screen: false }, async (session) => {
    if (!allowed(session, "draft_delivery_note_with_one_photo")) {
      return json({ error: "no_permission" }, 403);
    }
    if (!isDeliveryPhotoKey(key)) return json({ error: "missing_proof_photo" }, 404);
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
