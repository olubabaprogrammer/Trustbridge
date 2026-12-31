import { useId, type InputHTMLAttributes } from "react";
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
  id: givenId,
  ...props
}: InputProps) {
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
      <input
        {...props}
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={cn(
          controlClasses,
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
    </div>
  );
}
