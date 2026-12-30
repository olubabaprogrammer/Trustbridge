export const labelClasses =
  "mb-1.5 block text-[11px] font-medium uppercase tracking-[0.08em] text-ink-700";

const baseControlClasses =
  "block w-full border border-line bg-surface text-sm text-ink-900 placeholder:text-ink-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 disabled:cursor-not-allowed disabled:bg-surface-50 disabled:opacity-60";

export const controlClasses = `${baseControlClasses} min-h-11 rounded-full px-4 py-2`;

export const textareaClasses = `${baseControlClasses} min-h-24 resize-y rounded-[28px] px-4 py-3`;

export const hintClasses = "mt-1.5 block text-xs leading-5 text-ink-600";

export const errorClasses =
  "mt-1.5 flex gap-1.5 text-xs leading-5 text-danger-700";
