import { useEffect, type ReactNode } from "react";

export function Drawer({
  isOpen,
  title,
  onClose,
  children,
}: {
  isOpen: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isOpen) {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div className="drawer-backdrop" onClick={onClose}>
      <div
        className="drawer-panel"
        role="dialog"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="drawer-header">
          <div className="drawer-header__titles">
            <h3 className="drawer-header__title">{title}</h3>
          </div>
          <button
            type="button"
            className="drawer-header__close"
            onClick={onClose}
            aria-label="Đóng"
            title="Đóng (Esc)"
          >
            ×
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
