/** A whole number >= 0, or null if the value is not one. Accepts numeric strings. */
export function toNonNegativeInt(value: unknown): number | null {
  const n = typeof value === 'string' && value.trim() !== '' ? Number(value) : value;
  return typeof n === 'number' && Number.isInteger(n) && n >= 0 ? n : null;
}
export const isUuid = (value: string) => /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(value);
export const TRACKING_ID_RE = /^ORD-[A-Za-z0-9_-]{6,20}$/;
