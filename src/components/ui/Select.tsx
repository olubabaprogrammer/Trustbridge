import { useId, type SelectHTMLAttributes } from "react";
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
  id: givenId,
  children,
  ...props
}: SelectProps) {
  const ownId = useId();
  const id = givenId ?? ownId;
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const describedBy =
    [hint ? hintId : null, error ? errorId : null]
      .filter(Boolean)
      .join(" ") || undefined;

  return (
    <div>
      {label ? (
        <label htmlFor={id} className={labelClasses}>
          {label}
        </label>
      ) : null}
      <span className="relative block">
        <select
          {...props}
          id={id}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={cn(
            controlClasses,
            "appearance-none truncate pr-11!",
            className,
          )}
        >
          {children}
        </select>
        <svg
          aria-hidden="true"
          viewBox="0 0 16 16"
          className="pointer-events-none absolute right-4 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-700"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M3.5 6l4.5 4.5L12.5 6" />
        </svg>
      </span>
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
    </div>
  );
}
