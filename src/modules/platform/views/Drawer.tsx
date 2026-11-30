import { useCallback, useId, useRef, type ReactNode } from "react";

import { labelFor } from "../../../labels/index.ts";

export function Drawer({
  isOpen,
  title,
  status,
  onPrint,
  onClose,
  children,
}: {
  isOpen: boolean;
  title: string;
  status?: ReactNode;
  onPrint?: () => void;
  onClose: () => void;
  children: ReactNode;
}) {
  const titleId = useId();
  const close = useRef(onClose);
  close.current = onClose;
  const openPanel = useCallback((node: HTMLDivElement | null) => {
    if (node === null) return;
    node.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !event.defaultPrevented) close.current();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  if (!isOpen) return null;

  return (
    <div className="drawer-backdrop" onClick={onClose}>
      <div
        className="drawer-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        ref={openPanel}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="drawer-header">
          <div className="drawer-header__titles">
            <h3 className="drawer-header__title" id={titleId}>
              {title}
            </h3>
            {status}
          </div>
          <div className="drawer-header__actions">
            {onPrint ? (
              <button
                type="button"
                className="drawer-header__print sales-print"
                onClick={onPrint}
                aria-label="In"
                title="In (Ctrl+P)"
              >
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <polyline points="6 9 6 2 18 2 18 9" />
                  <path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" />
                  <rect x="6" y="14" width="12" height="8" />
                </svg>
              </button>
            ) : null}
            <button
              type="button"
              className="drawer-header__close"
              onClick={onClose}
              aria-label={labelFor("action", "close")}
              title={`${labelFor("action", "close")} (Esc)`}
            >
              <svg
                width="16"
                height="16"
                viewBox="0 0 16 16"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="M4 4l8 8M12 4L4 12"
                  stroke="currentColor"
                  strokeWidth={2}
                  strokeLinecap="round"
                />
              </svg>
            </button>
          </div>
        </div>
        {children}
      </div>
    </div>
  );
}

export function DrawerFooter({
  onCancel,
  submitLabel,
  submitTestId,
}: {
  onCancel?: () => void;
  submitLabel: string;
  submitTestId: string;
}) {
  return (
    <div className="drawer-footer">
      {onCancel ? (
        <button type="button" className="button button--ghost" onClick={onCancel}>
          {labelFor("action", "cancel")}
        </button>
      ) : null}
      <button
        className="button button--primary"
        type="submit"
        aria-label={submitLabel}
        title={submitLabel}
        data-testid={submitTestId}
      >
        {submitLabel}
      </button>
    </div>
  );
}
