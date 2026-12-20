/**
 * PIN hashing for the optional app lock. This is a privacy screen, not encryption:
 * data in IndexedDB is not encrypted. crypto.subtle is unavailable over plain http
 * (e.g. testing on a phone via the LAN address), so a salted FNV-1a hash with many
 * rounds is used instead.
 */
export function hashPin(pin: string): string {
  let h = 0x811c9dc5
  let s = `arus:${pin}`
  for (let round = 0; round < 2000; round++) {
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i)
      h = Math.imul(h, 0x01000193) >>> 0
    }
    s = h.toString(36) + pin
  }
  return h.toString(36)
}
