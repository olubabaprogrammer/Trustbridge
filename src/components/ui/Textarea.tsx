import type { TextareaHTMLAttributes } from "react";
import { cn } from "@/lib/cn";
import {
  controlClasses,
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
          controlClasses,
          error &&
            "border-danger-600 focus:border-danger-600 focus:ring-danger-50",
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
          <span aria-hidden="true" className="mr-1 font-bold">
            !
          </span>
          <span>{error}</span>
        </span>
      ) : null}
    </label>
  );
}
