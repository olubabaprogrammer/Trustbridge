import type { TextareaHTMLAttributes } from "react";
import { cn } from "@/lib/cn";
import {
  textareaClasses,
  errorClasses,
  hintClasses,
  labelClasses,
} from "@/components/ui/fieldStyles";

type TextareaProps = TextareaHTMLAttributes<HTMLTextAreaElement> & {
  label?: string;
  hint?: string;
  error?: string;
};

export function Textarea({
  label,
  hint,
  error,
  className,
  id,
  rows = 4,
  ...props
}: TextareaProps) {
  const hintId = id ? `${id}-hint` : undefined;
  const errorId = id ? `${id}-error` : undefined;
  const describedBy =
    [hint && hintId ? hintId : null, error && errorId ? errorId : null]
      .filter(Boolean)
      .join(" ") || undefined;

  return (
    <label className="block">
      {label ? <span className={labelClasses}>{label}</span> : null}
      <textarea
        {...props}
        id={id}
        rows={rows}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={cn(
          textareaClasses,
          error && "border-danger-600",
          className,
        )}
      />
      {hint ? (
        <span id={hintId} className={hintClasses}>
          {hint}
        </span>
      ) : null}
      {error ? (
        <span id={errorId} className={errorClasses}>
          <span aria-hidden="true">!</span>
          <span>{error}</span>
        </span>
      ) : null}
    </label>
  );
}
