/** Trimmed text, or null when it is missing, not text, or too long. */
export function readInquiryText(value: unknown, max = 5000): string | null {
  if (typeof value !== "string") {
    return null;
  }

  const text = value.trim();

  return text.length > 0 && text.length <= max ? text : null;
}
