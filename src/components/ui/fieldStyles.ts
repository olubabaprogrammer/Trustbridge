export const labelClasses =
  "mb-1.5 block text-sm font-medium text-ink-900";

const baseControlClasses =
  "block w-full border border-field bg-surface text-base text-ink-900 transition-colors placeholder:text-ink-500 hover:border-ink-700 aria-invalid:border-danger-600 aria-invalid:hover:border-danger-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 disabled:cursor-not-allowed disabled:bg-surface-50 disabled:opacity-60";

export const controlClasses = `${baseControlClasses} min-h-11 rounded-full px-4 py-2`;

export const textareaClasses = `${baseControlClasses} min-h-24 resize-y rounded-[28px] px-4 py-3`;

export const hintClasses = "mt-1.5 block text-sm leading-5 text-ink-600";

export const errorClasses =
  "mt-1.5 flex gap-1.5 text-sm leading-5 text-danger-700";
