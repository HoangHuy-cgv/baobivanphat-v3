import { useState } from "react";

import { labelFor } from "../../../labels/index.ts";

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

  if (printType === "no_print") {
    return (
      <div className="order-thumb quote-media-thumb">
        <span className="sales-hint">{labelFor("print_type", "no_print")}</span>
      </div>
    );
  }

  const imageSrc = designFileKey ? `/${designFileKey.replace(/^\//, "")}` : null;

  const pouchSvg = (
    <svg viewBox="0 0 80 110" width="56" height="76" className="quote-pouch-svg" aria-hidden="true">
      <path d="M 16,16 L 64,16 L 70,98 L 10,98 Z" fill="#2d2822" stroke="#e07a3f" strokeWidth="2" />
      <path d="M 16,16 Q 40,12 64,16" stroke="#e07a3f" strokeWidth="1.5" fill="none" />
      <line x1="18" y1="24" x2="62" y2="24" stroke="#a3a3a3" strokeDasharray="2,2" strokeWidth="1" />
      <rect x="20" y="38" width="40" height="34" rx="3" fill="#38322a" stroke="#ffffff24" />
      <circle cx="40" cy="54" r="10" fill="#ec1c24" opacity="0.9" />
      <text x="40" y="58" fontSize="7" fontWeight="bold" textAnchor="middle" fill="#ffffff">VP</text>
      <path d="M 10,98 Q 40,106 70,98" stroke="#e07a3f" strokeWidth="2" fill="#24201c" />
    </svg>
  );

  if (editable) {
    return (
      <div className="order-thumb quote-media-thumb quote-media-thumb--editable">
        {designFileKey ? (
          <div className="quote-media-center quote-media-center--has-image">
            {!loadError && imageSrc ? (
              <img
                src={imageSrc}
                alt="Ảnh thiết kế"
                className="quote-media-preview-img"
                onError={() => setLoadError(true)}
              />
            ) : (
              pouchSvg
            )}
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
        !loadError && imageSrc ? (
          <img
            src={imageSrc}
            alt="Ảnh thiết kế"
            className="quote-media-preview-img"
            onError={() => setLoadError(true)}
          />
        ) : (
          <div className="quote-media-center">
            {pouchSvg}
            <span className="sales-hint">{designFileKey.split("/").pop()}</span>
          </div>
        )
      ) : (
        <span className="sales-hint">Hình chụp / mẫu</span>
      )}
    </div>
  );
}
