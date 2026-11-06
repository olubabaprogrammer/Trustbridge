import type { SelectHTMLAttributes } from "react";
import { cn } from "@/lib/cn";
import {
  controlClasses,
  errorClasses,
  hintClasses,
  labelClasses,
} from "@/components/ui/fieldStyles";

type SelectProps = SelectHTMLAttributes<HTMLSelectElement> & {
  label?: string;
  hint?: string;
  error?: string;
};

export function Select({
  label,
  hint,
  error,
  className,
  children,
  ...props
}: SelectProps) {
  return (
    <label className="block">
      {label ? <span className={labelClasses}>{label}</span> : null}
      <select
        aria-invalid={error ? true : undefined}
        className={cn(
          controlClasses,
          error &&
            "border-danger-600 focus:border-danger-600 focus:ring-danger-50",
          className,
        )}
        {...props}
      >
        {children}
      </select>
      {error ? <span className={errorClasses}>{error}</span> : null}
      {!error && hint ? <span className={hintClasses}>{hint}</span> : null}
    </label>
  );
}
