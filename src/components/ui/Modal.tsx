"use client";

import { useEffect, type ReactNode } from "react";
import { Card } from "./Card";
import { Button } from "./Button";

type ModalProps = {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
};

export function Modal({ isOpen, onClose, title, children }: ModalProps) {
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        onClose();
      }
    }
    if (isOpen) {
      document.body.style.overflow = "hidden";
      window.addEventListener("keydown", handleKeyDown);
    }
    return () => {
      document.body.style.overflow = "unset";
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
      <div
        className="fixed inset-0"
        aria-hidden="true"
        onClick={onClose}
      />
      <Card
        tone="dark"
        className="relative z-10 w-full max-w-lg shadow-2xl max-h-[90vh] overflow-y-auto border border-line bg-surface-card"
        role="dialog"
        aria-modal="true"
      >
        <div className="flex items-center justify-between pb-3 border-b border-line mb-4">
          <h2 className="text-base font-mono font-semibold text-white tracking-tight">{title}</h2>
          <Button
            variant="ghost"
            size="sm"
            onClick={onClose}
            className="text-ink-500 hover:text-white px-2 py-1"
            aria-label="Close dialog"
          >
            ✕
          </Button>
        </div>
        <div>{children}</div>
      </Card>
    </div>
  );
}
