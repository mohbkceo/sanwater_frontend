import { useLayoutEffect, useRef } from "react";

export default function AdminDialog({ label, labelledBy, onClose, className, children, focusFirstField = false }) {
  const dialog = useRef(null);
  useLayoutEffect(() => {
    const element = dialog.current;
    const trigger = document.activeElement;
    element.showModal?.();
    // showModal() focuses the first focusable element (often Close); forms
    // should start in their first field instead.
    if (focusFirstField) element.querySelector('.sw-dialog-body :is(input:not([type="hidden"]):not([type="checkbox"]), select, textarea)')?.focus();
    return () => {
      if (element.open) element.close?.();
      if (trigger instanceof HTMLElement && trigger.isConnected) trigger.focus({ preventScroll: true });
    };
  }, [focusFirstField]);

  return (
    <dialog
      ref={dialog}
      aria-label={label}
      aria-labelledby={labelledBy}
      className={`border-0 bg-white text-slate-900 backdrop:bg-slate-950/40 ${className}`}
      onCancel={(event) => { event.preventDefault(); onClose(); }}
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          const rect = event.currentTarget.getBoundingClientRect();
          if (event.clientX < rect.left || event.clientX > rect.right ||
              event.clientY < rect.top || event.clientY > rect.bottom) onClose();
        }
      }}
    >
      {children}
    </dialog>
  );
}
