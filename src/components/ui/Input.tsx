import type { InputHTMLAttributes } from "react";
import { cn } from "@/lib/cn";
import {
  controlClasses,
  errorClasses,
  hintClasses,
  labelClasses,
} from "@/components/ui/fieldStyles";

type InputProps = InputHTMLAttributes<HTMLInputElement> & {
  label?: string;
  hint?: string;
  error?: string;
};

export function Input({
  label,
  hint,
  error,
  className,
  ...props
}: InputProps) {
  return (
    <label className="block">
      {label ? <span className={labelClasses}>{label}</span> : null}
      <input
        aria-invalid={error ? true : undefined}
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
