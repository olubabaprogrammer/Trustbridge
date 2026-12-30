"use client";

import { useId, useLayoutEffect, useRef, type ReactNode } from "react";
import { Button } from "./Button";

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
      className="m-auto max-h-[90svh] w-[calc(100%-2rem)] max-w-md overflow-y-auto rounded-[28px] border border-line bg-surface text-ink-900 backdrop:bg-[rgba(2,10,22,0.92)] backdrop:backdrop-blur-[18px]"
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
        <div className="mb-4 flex items-start justify-between gap-4 border-b border-line pb-4">
          <h2
            id={titleId}
            className="text-lg font-medium tracking-[-0.03em] text-ink-900"
          >
            {title}
          </h2>
          <Button
            variant="ghost"
            size="sm"
            onClick={onClose}
            aria-label="Close dialog"
          >
            ✕
          </Button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
