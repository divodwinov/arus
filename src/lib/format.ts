const nf = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 })
const nf1 = new Intl.NumberFormat('en-US', { maximumFractionDigits: 1 })

/** "Rp 45,000" — uses a typographic minus sign. */
export function formatRp(n: number, opts: { sign?: boolean } = {}): string {
  const abs = Math.abs(Math.round(n))
  const body = `Rp ${nf.format(abs)}`
  if (n < 0) return `−${body}`
  if (opts.sign && n > 0) return `+${body}`
  return body
}

/** Compact: "Rp 1.2M", "Rp 450K", "Rp 2.5B". */
export function formatRpShort(n: number): string {
  const abs = Math.abs(n)
  const neg = n < 0 ? '−' : ''
  if (abs >= 1e9) return `${neg}Rp ${nf1.format(abs / 1e9)}B`
  if (abs >= 1e6) return `${neg}Rp ${nf1.format(abs / 1e6)}M`
  if (abs >= 1e3) return `${neg}Rp ${nf.format(Math.round(abs / 1e3))}K`
  return `${neg}Rp ${nf.format(abs)}`
}

/** Chart axis label without "Rp": "1.2M", "450K". */
export function formatAxis(n: number): string {
  if (n === 0) return '0'
  return formatRpShort(n).replace('Rp ', '')
}

export function formatPercent(n: number, digits = 0): string {
  return `${new Intl.NumberFormat('en-US', { maximumFractionDigits: digits }).format(Math.abs(n))}%`
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

export const monthName = (m: number) => MONTHS[m]
export const monthShort = (m: number) => MONTHS_SHORT[m]

function isSameDay(a: Date, b: Date) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate()
}

/** "Today", "Yesterday", or "18 Dec" (+ year if different). */
export function relativeDay(ts: number, now = new Date()): string {
  const d = new Date(ts)
  if (isSameDay(d, now)) return 'Today'
  const y = new Date(now)
  y.setDate(now.getDate() - 1)
  if (isSameDay(d, y)) return 'Yesterday'
  const base = `${d.getDate()} ${MONTHS_SHORT[d.getMonth()]}`
  return d.getFullYear() === now.getFullYear() ? base : `${base} ${d.getFullYear()}`
}

export function formatTime(ts: number): string {
  const d = new Date(ts)
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

/** "Sunday, 20 December 2026" */
export function formatLongDate(ts: number | Date): string {
  const d = new Date(ts)
  return `${DAYS[d.getDay()]}, ${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`
}

/** "Sunday, 20 December" */
export function formatDayHeading(d: Date): string {
  return `${DAYS[d.getDay()]}, ${d.getDate()} ${MONTHS[d.getMonth()]}`
}
