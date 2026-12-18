export const SOLD_OUT_MARKER = "[SOLD_OUT]";

const SOLD_OUT_PREFIX_REGEX = /^(?:\[SOLD_OUT\]\s*)+/;

/**
 * Extracts `[SOLD_OUT]` availability marker from a menu's `description` column
 * so Sold Out state persists in Supabase without needing a DDL migration.
 */
export function parseMenuDescription(raw: unknown): {
  description: string;
  is_sold_out: boolean;
} {
  const text = typeof raw === "string" ? raw : "";
  const isSoldOut = SOLD_OUT_PREFIX_REGEX.test(text);
  const cleaned = text.replace(SOLD_OUT_PREFIX_REGEX, "").trim();
  return {
    description: cleaned,
    is_sold_out: isSoldOut,
  };
}

/**
 * Encodes clean description text and `isSoldOut` boolean back into `menus.description`.
 */
export function encodeMenuDescription(
  description: string | null | undefined,
  isSoldOut: boolean
): string {
  const { description: clean } = parseMenuDescription(description);
  if (!isSoldOut) return clean;
  return clean ? `${SOLD_OUT_MARKER} ${clean}` : SOLD_OUT_MARKER;
}

/**
 * Normalizes a Supabase `menus` row into a UI/API-friendly `MenuItem` shape.
 */
export function normalizeMenuRow<
  T extends { price?: unknown; description?: unknown },
>(
  row: T
): Omit<T, "price" | "description"> & {
  price: number;
  description: string;
  is_sold_out: boolean;
} {
  const parsed = parseMenuDescription(row.description);
  return {
    ...row,
    price: Number(row.price) || 0,
    description: parsed.description,
    is_sold_out: parsed.is_sold_out,
  };
}
