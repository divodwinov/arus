/** Pick a category for scanned text using each category's keywords. Pure, testable. */

export interface KeywordCategory {
  id: number
  type: string
  keywords: string[]
}

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** Lower-case, unify separators so "Kopi-Kenangan" ~ "kopi kenangan". */
function normalize(s: string): string {
  return ` ${s.toLowerCase().replace(/[\s_\-/]+/g, ' ')} `
}

/**
 * Score: a keyword found in the merchant name counts 5, anywhere in the text 1.
 * Longer keywords count a bit more (more specific). Returns null when nothing matches.
 */
export function categorize(
  categories: KeywordCategory[],
  type: string,
  merchant: string,
  text: string,
): number | null {
  const m = normalize(merchant)
  const t = normalize(text)
  let best: { id: number; score: number } | null = null

  for (const c of categories) {
    if (c.type !== type) continue
    let score = 0
    for (const raw of c.keywords) {
      const k = raw.trim().toLowerCase().replace(/[\s_\-/]+/g, ' ')
      if (k.length < 2) continue
      // whole-word match so "tri" doesn't hit "electric" and "les" doesn't hit "sales"
      const re = new RegExp(`(?<![\\p{L}\\p{N}])${escape(k)}(?![\\p{L}\\p{N}])`, 'u')
      const weight = 1 + Math.min(k.length, 12) / 12
      if (re.test(m)) score += 5 * weight
      else if (re.test(t)) score += weight
    }
    if (score > 0 && (!best || score > best.score)) best = { id: c.id, score }
  }
  return best?.id ?? null
}
