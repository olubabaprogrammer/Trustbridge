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
  rows = 4,
  ...props
}: TextareaProps) {
  return (
    <label className="block">
      {label ? <span className={labelClasses}>{label}</span> : null}
      <textarea
        aria-invalid={error ? true : undefined}
        rows={rows}
        className={cn(
          controlClasses,
          error &&
            "border-danger-600 focus:border-danger-600 focus:ring-danger-50",
          className,
        )}
        {...props}
      />
      {error ? <span className={errorClasses}>{error}</span> : null}
      {!error && hint ? <span className={hintClasses}>{hint}</span> : null}
    </label>
  );
}
