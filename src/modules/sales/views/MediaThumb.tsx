import { useId, useState } from "react";

import { labelFor } from "../../../labels/index.ts";
import {
  apiFetch,
  LoadingHint,
  readJson,
  tryReadJson,
} from "../../platform/public.ts";

export function isStoredDesignFile(key: string | null): key is string {
  return key !== null && key.startsWith("design-file-");
}

export function designFileUrl(key: string): string {
  return key.startsWith("design-file-")
    ? `/api/sales/designs/${key}`
    : `/${key.replace(/^\//, "")}`;
}

export function isDesignPdf(key: string | null): boolean {
  return key !== null && key.toLowerCase().endsWith(".pdf");
}

export async function uploadDesignFile(file: File): Promise<string> {
  if (typeof navigator !== "undefined" && navigator.onLine === false)
    throw new Error("offline");
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    let response: Response;
    try {
      response = await apiFetch("/api/sales/uploads/design-file", {
        method: "POST",
        headers: { "content-type": file.type },
        body: await file.arrayBuffer(),
      });
    } catch {
      if (attempt === 3) throw new Error("offline");
      continue;
    }
    if (!response.ok) {
      const body = await tryReadJson<{ error?: string }>(response);
      throw new Error(body?.error ?? "photo_upload_failed");
    }
    return (await readJson<{ key: string }>(response)).key;
  }
  throw new Error("offline");
}

export function uploadErrorMessage(code: string): string {
  if (code === "offline") return labelFor("error", "offline");
  if (code === "design_file_too_large" || code === "invalid_design_file") {
    return labelFor("error", code);
  }
  return labelFor("error", "photo_upload_failed");
}

export function useDesignUpload(onKey: (key: string) => void) {
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    setUploading(true);
    setUploadError(null);
    try {
      onKey(await uploadDesignFile(file));
    } catch (error) {
      setUploadError(
        error instanceof Error
          ? uploadErrorMessage(error.message)
          : labelFor("error", "photo_upload_failed"),
      );
    } finally {
      setUploading(false);
    }
  };

  return { uploading, uploadError, handleFile };
}

export function MediaThumb({
  printType,
  designFileKey,
  editable,
  onDesignChange,
}: {
  printType: string;
  designFileKey: string | null;
  editable?: boolean;
  onDesignChange?: (key: string) => void;
}) {
  const [loadError, setLoadError] = useState(false);
  const fileInputId = useId();
  const { uploading, uploadError, handleFile } = useDesignUpload((key) =>
    onDesignChange?.(key),
  );

  if (printType === "no_print") {
    return (
      <div className="order-thumb quote-media-thumb">
        <span className="sales-hint">{labelFor("print_type", "no_print")}</span>
      </div>
    );
  }

  const imageSrc = designFileKey ? designFileUrl(designFileKey) : null;
  const isPdf = isDesignPdf(designFileKey);

  const pouchSvg = (
    <svg
      viewBox="0 0 80 110"
      width="56"
      height="76"
      className="quote-pouch-svg"
      aria-hidden="true"
    >
      <path
        d="M 16,16 L 64,16 L 70,98 L 10,98 Z"
        fill="#2d2822"
        stroke="#e07a3f"
        strokeWidth="2"
      />
      <path
        d="M 16,16 Q 40,12 64,16"
        stroke="#e07a3f"
        strokeWidth="1.5"
        fill="none"
      />
      <line
        x1="18"
        y1="24"
        x2="62"
        y2="24"
        stroke="#a3a3a3"
        strokeDasharray="2,2"
        strokeWidth="1"
      />
      <rect
        x="20"
        y="38"
        width="40"
        height="34"
        rx="3"
        fill="#38322a"
        stroke="#ffffff24"
      />
      <circle cx="40" cy="54" r="10" fill="#ec1c24" opacity="0.9" />
      <text
        x="40"
        y="58"
        fontSize="7"
        fontWeight="bold"
        textAnchor="middle"
        fill="#ffffff"
      >
        VP
      </text>
      <path
        d="M 10,98 Q 40,106 70,98"
        stroke="#e07a3f"
        strokeWidth="2"
        fill="#24201c"
      />
    </svg>
  );

  const preview = !designFileKey ? null : isPdf ? (
    <a
      className="sales-inline-link"
      href={imageSrc ?? undefined}
      target="_blank"
      rel="noreferrer"
    >
      Mở file
    </a>
  ) : !loadError && imageSrc ? (
    <img
      src={imageSrc}
      alt="Ảnh thiết kế"
      className="quote-media-preview-img"
      onError={() => setLoadError(true)}
    />
  ) : (
    pouchSvg
  );

  const uploadBox = !editable ? null : (
    <div className="quote-media-upload">
      <input
        type="file"
        id={fileInputId}
        className="quote-media-file-input"
        accept="image/png,image/jpeg,image/webp,application/pdf"
        aria-label="Tải file thiết kế"
        data-testid="design-file-upload"
        disabled={uploading}
        onChange={(event) => {
          setLoadError(false);
          void handleFile(event.target.files?.[0]);
          event.target.value = "";
        }}
      />
      <label
        htmlFor={fileInputId}
        className="quote-media-pick"
        aria-disabled={uploading ? true : undefined}
      >
        {labelFor("action", "choose_photo")}
      </label>
      {uploading ? <LoadingHint /> : null}
      {uploadError === null ? null : (
        <span className="strip strip--danger" role="alert">
          {uploadError}
        </span>
      )}
    </div>
  );

  if (editable) {
    return (
      <div className="order-thumb quote-media-thumb quote-media-thumb--editable">
        {designFileKey ? (
          <div className="quote-media-center quote-media-center--has-image">
            {preview}
            <input
              type="text"
              aria-label="Tệp thiết kế xin giá"
              data-testid="quote-design-input"
              className="quote-media-input quote-media-input--has-image"
              value={designFileKey}
              onChange={(event) => {
                setLoadError(false);
                onDesignChange?.(event.target.value);
              }}
            />
            {uploadBox}
          </div>
        ) : (
          <div className="quote-media-center">
            <span className="quote-media-icon" aria-hidden>
              📷
            </span>
            <input
              type="text"
              aria-label="Tệp thiết kế xin giá"
              data-testid="quote-design-input"
              className="quote-media-input"
              placeholder="+ Thêm hình"
              value=""
              onChange={(event) => {
                setLoadError(false);
                onDesignChange?.(event.target.value);
              }}
            />
            {uploadBox}
          </div>
        )}
        {designFileKey ? (
          <button
            type="button"
            className="quote-media-clear"
            title="Xóa hình"
            aria-label="Xóa hình"
            onClick={() => onDesignChange?.("")}
          >
            ×
          </button>
        ) : null}
      </div>
    );
  }

  return (
    <div className="order-thumb quote-media-thumb">
      {designFileKey ? (
        <div className="quote-media-center">
          {preview}
          <span className="sales-hint">{designFileKey.split("/").pop()}</span>
        </div>
      ) : (
        <span className="sales-hint">Hình chụp / mẫu</span>
      )}
    </div>
  );
}
