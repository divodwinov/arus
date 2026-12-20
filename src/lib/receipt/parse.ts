/**
 * Receipt / payment-screenshot parser for Indonesian (and English) text produced by OCR.
 * Pure functions only — no DOM — so it runs in Vitest and inside a worker.
 */

export interface ParsedReceipt {
  /** total in rupiah, or null when none was found */
  amount: number | null
  /** 'high' = taken from a "total"-like line; 'low' = best guess (largest amount) */
  amountConfidence: 'high' | 'low' | 'none'
  /** timestamp (local time). Null when no date was found. */
  date: number | null
  /** true when the time of day was found too */
  hasTime: boolean
  merchant: string
  type: 'expense' | 'income'
}

// ───────────────────────────── amounts ─────────────────────────────

/** Fix common OCR confusions inside a numeric token: O→0, l/I→1, S→5, B→8. */
function fixDigits(token: string): string {
  const digits = (token.match(/\d/g) ?? []).length
  if (digits < 2) return token
  return token.replace(/[Oo]/g, '0').replace(/[Il|]/g, '1').replace(/S/g, '5').replace(/B/g, '8')
}

/**
 * Parse one rupiah amount: "45.000", "45,000", "Rp45.000,-", "45.000,00", "1.234.567", "45000".
 * Returns null when the token isn't a number.
 */
export function parseAmount(raw: string): number | null {
  let s = raw.trim().replace(/^rp\.?\s*/i, '').replace(/\s+/g, '')
  s = s.replace(/[,.]-$/, '').replace(/-$/, '')
  s = fixDigits(s)
  if (!/^\d[\d.,]*$/.test(s)) return null
  // trailing 1–2 digits after the last separator are cents (IDR has no real cents)
  s = s.replace(/[.,]\d{1,2}$/, '')
  // whatever remains: separators are thousands separators
  if (!/^\d{1,3}([.,]\d{3})*$|^\d+$/.test(s)) return null
  const n = Number(s.replace(/[.,]/g, ''))
  return Number.isFinite(n) ? n : null
}

// "Rp 45.000", "45.000,00", "1,234,567", "45000" (OCR may put a space after a separator)
const AMOUNT_RE =
  /(?:rp\.?\s*|(?<![\d.,A-Za-z]))[\dOoIlSB]{1,3}(?:[.,] ?[\dOoIlSB]{3})+(?:[.,]\d{1,2})?(?:,-)?(?!\d)|rp\.?\s*\d+(?:[.,]\d{1,2})?(?![\d.,]*\d)|(?<![\d.,:/A-Za-z-])\d{3,7}(?![\d.,:/-]*\d)/gi

interface AmountHit {
  value: number
  /** had an "Rp" prefix or thousands separators — looks like money, not a code */
  moneyLike: boolean
}

export function amountsInLine(line: string): AmountHit[] {
  const out: AmountHit[] = []
  // ignore dates and times on the line
  const cleaned = line.replace(DATE_NUMERIC_RE, ' ').replace(TIME_RE, ' ')
  for (const m of cleaned.matchAll(AMOUNT_RE)) {
    const token = m[0].replace(/\s/g, '')
    const value = parseAmount(token)
    if (value === null || value < 100) continue
    out.push({ value, moneyLike: /^rp/i.test(token) || /[.,]\d{3}/.test(token) })
  }
  return out
}

// ───────────────────────────── totals ─────────────────────────────

/** Normalize for keyword matching: lower-case and undo OCR digit/letter swaps. */
function norm(line: string): string {
  return line
    .toLowerCase()
    .replace(/0/g, 'o')
    .replace(/[1|]/g, 'l')
    .replace(/\s+/g, ' ')
}

const T = 't[o]t[a][li]' // "total", tolerant of "totai"
const STRONG_TOTAL = new RegExp(
  [
    `grand ?${T}`,
    `${T} ?(bayar|pembayaran|belanja|harga|tagihan|transaksi|akhir|semua|keseluruhan|yang dibayar|order|pesanan)`,
    'jumlah (yang )?(harus )?dibayar',
    'harus dibayar',
    'yang harus dibayar',
    'total due',
    'amount due',
    'jumlah transfer',
    'nominal transfer',
    'jumlah pembayaran',
    'nilai transaksi',
  ].join('|'),
)
const WEAK_TOTAL = new RegExp(`\\b${T}\\b|\\bjumlah\\b|\\bnominal\\b|\\bamount\\b|\\btagihan\\b|\\bnetto\\b|\\bnett?\\b`)
const NOT_TOTAL = new RegExp(
  [
    `sub ?${T}`,
    `${T} ?(item|qty|jml|jumlah item|barang|disc|diskon|potongan|hemat|poin|point|kembali)`,
    'kembali',
    'kembalian',
    'change',
    '\\btunai\\b',
    '\\bcash\\b',
    'uang (diterima|dibayar)',
    'bayar tunai',
    '\\bdiskon\\b',
    '\\bdisc\\b',
    '\\bdiscount\\b',
    '\\bhemat\\b',
    '\\bppn\\b',
    '\\bpajak\\b',
    '\\btax\\b',
    '\\bpb ?l\\b',
    '\\bdpp\\b',
    '\\bservice\\b',
    '\\bsaldo\\b',
    '\\bpoin\\b',
    '\\bpoint\\b',
    '\\bvoucher\\b',
    'harga jual',
    '\\bju?ml(ah)? ?(item|barang|qty|brg)\\b',
    '\\bqty\\b',
  ].join('|'),
)

export function findTotal(lines: string[]): { amount: number | null; confidence: ParsedReceipt['amountConfidence'] } {
  let best: { amount: number; score: number; index: number } | null = null
  let orphanLabel = false // a total label whose amount sits elsewhere (column layouts)

  for (const [i, line] of lines.entries()) {
    const n = norm(line)
    if (NOT_TOTAL.test(n)) continue
    const score = STRONG_TOTAL.test(n) ? 3 : WEAK_TOTAL.test(n) ? 2 : 0
    if (!score) continue
    let hits = amountsInLine(line)
    // "Total Pembayaran" on one line, "Rp45.000" on the next (common in app screenshots)
    if (!hits.length) {
      for (let k = i + 1; k <= Math.min(i + 2, lines.length - 1); k++) {
        if (NOT_TOTAL.test(norm(lines[k])) || STRONG_TOTAL.test(norm(lines[k]))) break
        hits = amountsInLine(lines[k])
        if (hits.length) break
      }
    }
    if (!hits.length) {
      if (score === 3) orphanLabel = true
      continue
    }
    const amount = hits[hits.length - 1].value // the amount sits at the end of the line
    // higher score wins; on a tie the later line wins (grand totals come last)
    if (!best || score > best.score || (score === best.score && i > best.index)) best = { amount, score, index: i }
  }
  if (best) return { amount: best.amount, confidence: 'high' }

  // fallback: largest money-looking amount that isn't change/cash/tax
  let max = 0
  let seen = 0
  for (const line of lines) {
    if (NOT_TOTAL.test(norm(line)) || CONTACT_RE.test(norm(line))) continue
    for (const h of amountsInLine(line)) {
      if (!h.moneyLike) continue
      if (h.value > max) [max, seen] = [h.value, 1]
      else if (h.value === max) seen++
    }
  }
  if (!max) return { amount: null, confidence: 'none' }
  // screenshot read as two columns: "Total pembayaran" label + the same big amount repeated
  return { amount: max, confidence: orphanLabel && seen >= 2 ? 'high' : 'low' }
}

// ───────────────────────────── dates ─────────────────────────────

const MONTHS: Record<string, number> = {
  jan: 0, januari: 0, january: 0,
  feb: 1, februari: 1, february: 1, peb: 1, pebruari: 1,
  mar: 2, maret: 2, march: 2,
  apr: 3, april: 3,
  mei: 4, may: 4,
  jun: 5, juni: 5, june: 5,
  jul: 6, juli: 6, july: 6,
  agu: 7, agt: 7, ags: 7, agus: 7, agustus: 7, aug: 7, august: 7,
  sep: 8, sept: 8, september: 8,
  okt: 9, oct: 9, oktober: 9, october: 9,
  nov: 10, nop: 10, november: 10, nopember: 10,
  des: 11, dec: 11, desember: 11, december: 11,
}

const DATE_NUMERIC_RE = /\b(\d{4})[/.-](\d{1,2})[/.-](\d{1,2})\b|\b(\d{1,2})[/.-](\d{1,2})[/.-](\d{4}|\d{2})\b/g
const DATE_TEXT_RE = /\b(\d{1,2})[\s-]+([a-z]{3,9})\.?[\s-,]+(\d{4}|\d{2})\b/gi
const DATE_TEXT_ONE = new RegExp(DATE_TEXT_RE.source, 'i')
const TIME_RE = /\b([01]?\d|2[0-3])[:.]([0-5]\d)(?:[:.]([0-5]\d))?(?!\d|[.,]\d)/g

function makeDate(y: number, m: number, d: number): Date | null {
  if (y < 100) y += 2000
  if (m < 0 || m > 11 || d < 1 || d > 31) return null
  const dt = new Date(y, m, d)
  return dt.getMonth() === m ? dt : null
}

export function findDate(lines: string[], now = new Date()): { date: number | null; hasTime: boolean } {
  const text = lines.join('\n')
  const candidates: { date: Date; index: number }[] = []

  for (const m of text.matchAll(DATE_NUMERIC_RE)) {
    const dt = m[1] ? makeDate(+m[1], +m[2] - 1, +m[3]) : makeDate(+m[6], +m[5] - 1, +m[4]) // Indonesian order: dd/mm/yyyy
    if (dt) candidates.push({ date: dt, index: m.index })
  }
  for (const m of text.matchAll(DATE_TEXT_RE)) {
    const month = MONTHS[m[2].toLowerCase()]
    if (month === undefined) continue
    const dt = makeDate(+m[3], month, +m[1])
    if (dt) candidates.push({ date: dt, index: m.index })
  }

  const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).getTime()
  const oldest = new Date(now.getFullYear() - 3, 0, 1).getTime()
  const valid = candidates.filter((c) => c.date.getTime() < tomorrow && c.date.getTime() >= oldest).sort((a, b) => a.index - b.index)
  if (!valid.length) return { date: null, hasTime: false }
  const { date, index } = valid[0]

  // the time is usually on the same line as the date or right after it
  const lineStart = text.lastIndexOf('\n', index) + 1
  const nearby = text.slice(lineStart, lineStart + 160)
  const colon = [...nearby.matchAll(TIME_RE)].find((t) => t[0].includes(':')) ?? [...nearby.matchAll(TIME_RE)][0]
  if (colon) {
    date.setHours(+colon[1], +colon[2], 0, 0)
    if (date.getTime() > now.getTime() + 60_000 && sameDay(date, now)) date.setTime(now.getTime())
    return { date: date.getTime(), hasTime: true }
  }
  date.setHours(12, 0, 0, 0)
  return { date: date.getTime(), hasTime: false }
}

const sameDay = (a: Date, b: Date) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate()

// ───────────────────────────── merchant ─────────────────────────────

/** Well-known merchants → canonical display names. Checked against the whole text. */
const KNOWN_MERCHANTS: [RegExp, string][] = [
  [/\bindomaret\b/, 'Indomaret'],
  [/\balfamidi\b/, 'Alfamidi'],
  [/\balfamart\b/, 'Alfamart'],
  [/\bsuperindo\b/, 'Superindo'],
  [/\bhypermart\b/, 'Hypermart'],
  [/\btransmart\b/, 'Transmart'],
  [/\blotte ?mart\b/, 'Lotte Mart'],
  [/\bcircle ?k\b/, 'Circle K'],
  [/\blawson\b/, 'Lawson'],
  [/\bfamily ?mart\b/, 'FamilyMart'],
  [/\bstarbucks\b/, 'Starbucks'],
  [/\bkopi kenangan\b/, 'Kopi Kenangan'],
  [/\bjanji jiwa\b/, 'Janji Jiwa'],
  [/\bfore coffee\b/, 'Fore Coffee'],
  [/\bmc ?donald'?s?\b/, "McDonald's"],
  [/\bkfc\b/, 'KFC'],
  [/\bburger king\b/, 'Burger King'],
  [/\bpizza hut\b/, 'Pizza Hut'],
  [/\bhokben\b|\bhoka hoka bento\b/, 'HokBen'],
  [/\bsolaria\b/, 'Solaria'],
  [/\brichees?e factory\b/, 'Richeese Factory'],
  [/\bguardian\b/, 'Guardian'],
  [/\bwatsons\b/, 'Watsons'],
  [/\bkimia farma\b/, 'Kimia Farma'],
  [/\bgramedia\b/, 'Gramedia'],
  [/\bace hardware\b/, 'ACE Hardware'],
  [/\bmr\.? ?diy\b/, 'MR.DIY'],
  [/\bikea\b/, 'IKEA'],
  [/\bpertamina\b/, 'Pertamina'],
  [/\bshell\b/, 'Shell'],
  [/\btokopedia\b/, 'Tokopedia'],
  [/\bshopee ?food\b/, 'ShopeeFood'],
  [/\bshopee\b/, 'Shopee'],
  [/\blazada\b/, 'Lazada'],
  [/\bblibli\b/, 'Blibli'],
  [/\bgo ?food\b/, 'GoFood'],
  [/\bgrab ?food\b/, 'GrabFood'],
  [/\bgo ?ride\b/, 'GoRide'],
  [/\bgo ?car\b/, 'GoCar'],
  [/\bgrab ?(car|bike)\b/, 'Grab'],
  [/\bpln\b/, 'PLN'],
  [/\bxxi\b/, 'XXI'],
  [/\bcgv\b/, 'CGV'],
]

const CONTACT_RE =
  /\b(jl|jln|jalan|telp|tel|hp|wa|fax|npwp|kel|kec|kab|kota|rt|rw|blok|no\.? ?telp|www|http|https|email|kode pos|nib|ruko)\b|@|\.com|\.co\.id/

const SKIP_MERCHANT_RE =
  /\b(struk|receipt|invoice|nota|bukti|kasir|cashier|tanggal|tgl|date|waktu|jam|no\.? ?(trx|transaksi|struk|nota|ref)|ref|order|pesanan|terima kasih|thank|selamat|welcome|copy|salinan|member|pelanggan|customer|meja|table|pembayaran berhasil|transaksi berhasil|berhasil|sukses|success|detail|rincian)\b/

/** Patterns where the merchant follows a label, e.g. "Pembayaran ke Kopi Kenangan". */
const LABELLED_RE = /^(?:pembayaran ke|bayar ke|dibayar ke|transfer ke|kirim ke|nama merchant|merchant|nama toko|toko|penerima|nama penerima|tujuan|to)\b\s*[:-]?\s*(.*)$/i

function tidy(s: string): string {
  let out = s
    .replace(/[|_*=~#]+/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}).']+$/gu, '')
    .trim()
  // ALL CAPS → Title Case (keep short tokens like PT, CV, KFC)
  if (out.length > 3 && out === out.toUpperCase() && /[A-Z]/.test(out)) {
    out = out
      .toLowerCase()
      .split(' ')
      .map((w) => (/^(pt|cv|tbk|ud|kfc|spbu|pln|bca|bri|bni|ii|iii|iv)$/.test(w) ? w.toUpperCase() : w.charAt(0).toUpperCase() + w.slice(1)))
      .join(' ')
  }
  return out.slice(0, 40)
}

export function findMerchant(lines: string[]): string {
  const lower = lines.join('\n').toLowerCase()
  for (const [re, name] of KNOWN_MERCHANTS) if (re.test(lower)) return name

  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].trim().match(LABELLED_RE)
    if (!m) continue
    const value = m[1] || lines[i + 1] || ''
    const t = tidy(value)
    if (t.length >= 2 && !/^\d/.test(t) && amountsInLine(value).length === 0) return t
  }

  // otherwise: first meaningful line near the top
  for (const line of lines.slice(0, 8)) {
    const n = norm(line)
    const letters = (line.match(/\p{L}/gu) ?? []).length
    if (letters < 3) continue
    if (letters / line.replace(/\s/g, '').length < 0.6) continue // mostly digits/symbols
    if (CONTACT_RE.test(n) || SKIP_MERCHANT_RE.test(n)) continue
    if (DATE_TEXT_ONE.test(line) || STRONG_TOTAL.test(n) || WEAK_TOTAL.test(n)) continue
    const t = tidy(line)
    if (t.length >= 2) return t
  }
  return ''
}

// ───────────────────────────── type ─────────────────────────────

const INCOME_RE =
  /transfer masuk|dana masuk|uang masuk|anda menerima|kamu menerima|telah menerima|diterima dari|terima dari|received from|you received|kiriman masuk|gaji|payroll|pencairan dana/

export function findType(lines: string[]): ParsedReceipt['type'] {
  return INCOME_RE.test(norm(lines.join(' '))) ? 'income' : 'expense'
}

// ───────────────────────────── entry ─────────────────────────────

export function splitLines(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((l) => l.replace(/\s+/g, ' ').trim())
    .filter((l) => l.length > 0)
}

export function parseReceipt(text: string, now = new Date()): ParsedReceipt {
  const lines = splitLines(text)
  const { amount, confidence } = findTotal(lines)
  const { date, hasTime } = findDate(lines, now)
  return {
    amount,
    amountConfidence: confidence,
    date,
    hasTime,
    merchant: findMerchant(lines),
    type: findType(lines),
  }
}
