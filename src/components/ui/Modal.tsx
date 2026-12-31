"use client";

import { useId, useLayoutEffect, useRef, type ReactNode } from "react";

type ModalProps = {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
};

// showModal() provides the focus trap, Escape handling, an inert page behind
// the dialog, and focus restoration on close.
export function Modal({ isOpen, onClose, title, children }: ModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  // Layout effect: close() must run while the dialog is still in the DOM, or
  // focus does not return to the control that opened it.
  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!isOpen || !dialog) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    dialog.showModal();

    return () => {
      document.body.style.overflow = previousOverflow;
      dialog.close();
    };
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      className="m-auto max-h-[90svh] w-[calc(100%-2rem)] max-w-md overflow-y-auto rounded-[28px] border border-line bg-surface text-ink-900 backdrop:bg-[rgba(2,10,22,0.6)]"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClose={(event) => {
        // The browser can force a close; keep React state in step with it.
        if (!event.currentTarget.open) onClose();
      }}
      onMouseDown={(event) => {
        // The dialog has no padding, so only the backdrop targets it directly.
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="p-5 sm:p-7">
        <div className="mb-5 flex items-start justify-between gap-4">
          <h2
            id={titleId}
            className="text-balance text-2xl font-normal leading-7 tracking-[-0.03em] text-ink-900"
          >
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="-mr-2 -mt-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-ink-700 transition-colors hover:bg-surface-card hover:text-ink-900 focus-visible:outline-2 focus-visible:outline-brand-600"
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 16 16"
              className="h-4 w-4"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
            >
              <path d="M3 3l10 10M13 3L3 13" />
            </svg>
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
