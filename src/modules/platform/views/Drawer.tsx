import { useCallback, useId, useRef, type ReactNode } from "react";

import { labelFor } from "../../../labels/index.ts";

export function Drawer({
  isOpen,
  title,
  status,
  onClose,
  children,
}: {
  isOpen: boolean;
  title: string;
  status?: ReactNode;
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
        {children}
      </div>
    </div>
  );
}
