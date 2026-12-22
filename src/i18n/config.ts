/** Languages with a full set of catalogues in `messages/`. The first one is the default. */
export const LOCALES = ["es"] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = LOCALES[0];

/**
 * Best supported language for an Accept-Language header ("en-GB,en;q=0.9,es;q=0.8").
 * Regional variants fall back to their base language: "es-AR" matches "es".
 */
export function negotiateLocale<L extends string>(header: string | null, supported: readonly L[], fallback: L): L {
  const ranked = (header ?? "")
    .split(",")
    .map((entry) => {
      const [tag, ...params] = entry.trim().toLowerCase().split(";");
      const q = params.map((p) => p.trim()).find((p) => p.startsWith("q="));
      return { tag: tag.trim(), q: q ? Number(q.slice(2)) : 1 };
    })
    .filter(({ q }) => q > 0)
    .sort((a, b) => b.q - a.q);
  for (const { tag } of ranked) {
    const match = supported.find((l) => l.toLowerCase() === tag) ?? supported.find((l) => l.toLowerCase() === tag.split("-")[0]);
    if (match) return match;
  }
  return fallback;
}
