import { Fragment } from "react";

import { labelFor } from "../../../labels/index.ts";
import { InlineField } from "../../platform/public.ts";
import type { OrderType } from "../model/order.ts";
import {
  designFileUrl,
  isDesignPdf,
  isStoredDesignFile,
} from "./MediaThumb.tsx";
import type { MoneyLine } from "./frame.ts";

type OrderPaySheetProps = {
  isNoPrint: boolean;
  designFileKey: string;
  orderType: OrderType | "";
  uploadingDesign: boolean;
  uploadDesignError: string | null;
  pending: boolean;
  previewLines: MoneyLine[];
  onDesignInput: (key: string) => void;
  onDesignUpload: (file: File | undefined) => void;
};

export function OrderPaySheet({
  isNoPrint,
  designFileKey,
  orderType,
  uploadingDesign,
  uploadDesignError,
  pending,
  previewLines,
  onDesignInput,
  onDesignUpload,
}: OrderPaySheetProps) {
  return (
    <div className="order-pay-sheet">
      {!isNoPrint ? (
        <div className="order-design-box">
          <div className="order-thumb" aria-label="Tệp thiết kế">
            {designFileKey ? (
              <span>{designFileKey}</span>
            ) : (
              <span className="sales-hint">
                {orderType === "reprint"
                  ? "Tái bản: tự lấy tệp đơn trước"
                  : labelFor("field", "design_file_empty")}
              </span>
            )}
          </div>
          <InlineField>
            <input
              type="text"
              className="inline-field__input"
              aria-label="Tệp thiết kế"
              data-testid="sales-design-input"
              placeholder="Khóa tệp thiết kế (vd: mau-a.png)"
              value={designFileKey}
              onChange={(event) => onDesignInput(event.target.value)}
            />
          </InlineField>
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp,application/pdf"
            aria-label="Tải file thiết kế"
            data-testid="sales-design-upload"
            disabled={uploadingDesign || pending}
            onChange={(event) => {
              void onDesignUpload(event.target.files?.[0]);
              event.target.value = "";
            }}
          />
          {uploadDesignError === null ? null : (
            <span className="strip strip--danger" role="alert">
              {uploadDesignError}
            </span>
          )}
          {isStoredDesignFile(designFileKey) ? (
            isDesignPdf(designFileKey) ? (
              <a
                className="sales-inline-link"
                href={designFileUrl(designFileKey)}
                target="_blank"
                rel="noreferrer"
              >
                Mở file
              </a>
            ) : (
              <img
                src={designFileUrl(designFileKey)}
                alt="Ảnh thiết kế"
                className="quote-media-preview-img"
              />
            )
          ) : null}
        </div>
      ) : (
        <div />
      )}

      <div className="order-pay">
        {previewLines.map((line) => (
          <Fragment key={line.label}>
            <span
              className={
                line.strong
                  ? "order-pay__label order-pay__total"
                  : "order-pay__label"
              }
            >
              {line.label}
            </span>
            <span className={line.strong ? "num order-pay__total" : "num"}>
              {line.value}
            </span>
            {line.underline ? <div className="order-pay__rule" /> : null}
          </Fragment>
        ))}
      </div>
    </div>
  );
}
