/**
 * Offline parser for quick entries typed like a chat message, in Indonesian (and a bit of English):
 *   "kopi 22rb pake gopay"            → expense Rp 22,000, Food & Drinks, GoPay
 *   "gaji 8jt masuk bca"              → income Rp 8,000,000, Salary, BCA
 *   "top up gopay 100rb dari bca"     → transfer BCA → GoPay
 *   "parkir goceng kemarin"           → expense Rp 5,000, Transport, yesterday
 * Pure and testable: everything it needs comes in through `ctx`.
 */
import type { AccountKind, TxType } from '../../db/db'
import { brandOf } from '../brands'
import { categorize } from '../receipt/categorize'

export interface ChatCategory {
  id: number
  name: string
  type: string
  keywords: string[]
}
export interface ChatAccount {
  id: number
  name: string
  kind: AccountKind
  brand?: string
}
export interface ChatAsset {
  id: number
  name: string
  categoryId: number | null
}

export interface ChatGoal {
  id: number
  name: string
}

export interface ChatCtx {
  categories: ChatCategory[]
  accounts: ChatAccount[]
  assets: ChatAsset[]
  /** savings goals: "nabung 500rb buat liburan" */
  goals?: ChatGoal[]
  now: Date
  /** used when the message names no account (income / expense) */
  lastAccountId?: number | null
}

export interface ChatDraft {
  /** the piece of the message this draft came from */
  text: string
  type: TxType
  amount: number | null
  title: string
  categoryId: number | null
  accountId: number | null
  /** true when the account was guessed (last used), not typed */
  accountGuessed: boolean
  toAccountId: number | null
  assetId: number | null
  /** deposit into / withdrawal from this savings goal */
  goalId: number | null
  /** grams bought / sold (gold) */
  units: number | null
  date: number
  /** "Yesterday", "Mon 14 Dec"… when the message moved the date */
  dateLabel: string | null
  /** fields that still need the user's attention */
  missing: ('amount' | 'account' | 'to account' | 'asset')[]
}

/* ---------------- text helpers ---------------- */

/** lower-case, keep letters/digits/.,/ and single spaces */
const clean = (s: string) =>
  ` ${s
    .toLowerCase()
    .replace(/[“”"']/g, '')
    .replace(/[^\p{L}\p{N}.,/\-+ ]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()} `

const words = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()

/* ---------------- amounts ---------------- */

// no bare "m"/"b": in Indonesian "1M" usually means a billion (miliar), in English a million
const UNIT: Record<string, number> = { rb: 1e3, rbu: 1e3, ribu: 1e3, rebu: 1e3, k: 1e3, jt: 1e6, juta: 1e6, jeti: 1e6, mio: 1e6, miliar: 1e9, milyar: 1e9 }
const SLANG: Record<string, number> = { seceng: 1e3, goceng: 5e3, ceban: 1e4, goban: 5e4, gocap: 5e4, sejuta: 1e6, seribu: 1e3, serebu: 1e3, seratus: 100 }
const DIGIT: Record<string, number> = {
  satu: 1, dua: 2, tiga: 3, empat: 4, lima: 5, enam: 6, tujuh: 7, delapan: 8, sembilan: 9,
  sepuluh: 10, sebelas: 11, seratus: 100, seribu: 1000,
}

interface Span {
  start: number
  end: number
}
interface AmountHit extends Span {
  value: number
  strong: boolean
}

/** Numbers like "22rb", "1,5jt", "Rp 45.000", "50000", "22 ribu". */
function numberAmounts(t: string): AmountHit[] {
  const out: AmountHit[] = []
  const re = /(?<![\p{L}\p{N}])(rp\.?\s*)?(\d{1,3}(?:[.,]\d{3})+|\d+(?:[.,]\d+)?)\s*(rb|rbu|ribu|rebu|k|jt|juta|jeti|mio|miliar|milyar)?(?![\p{L}\p{N}])/gu
  for (const m of t.matchAll(re)) {
    const [all, rp, num, unit] = m
    let v: number
    if (unit) {
      // "1,5jt" / "22.5rb": decimal; "1.500rb" (thousands) is rare, treat 3-digit tail as grouping
      const grouped = /^\d{1,3}([.,]\d{3})+$/.test(num)
      v = grouped ? Number(num.replace(/[.,]/g, '')) : Number(num.replace(',', '.'))
      v *= UNIT[unit] ?? 1
    } else if (/^\d{1,3}([.,]\d{3})+$/.test(num)) v = Number(num.replace(/[.,]/g, ''))
    else v = Number(num.replace(',', '.'))
    if (!Number.isFinite(v) || v <= 0) continue
    const strong = !!unit || !!rp || /[.,]\d{3}/.test(num)
    // bare small numbers ("2 gelas", "tgl 15") are not amounts
    if (!strong && v < 1000) continue
    out.push({ start: m.index!, end: m.index! + all.length, value: Math.round(v), strong })
  }
  return out
}

/** Words: "goceng", "sejuta", "dua puluh ribu", "lima ratus ribu", "dua juta lima ratus ribu". */
function wordAmounts(t: string): AmountHit[] {
  const out: AmountHit[] = []
  const tokens = [...t.matchAll(/\p{L}+/gu)]
  let i = 0
  while (i < tokens.length) {
    const w = tokens[i][0]
    if (SLANG[w] && !DIGIT[w] && w !== 'seratus' && w !== 'seribu') {
      out.push({ start: tokens[i].index!, end: tokens[i].index! + w.length, value: SLANG[w], strong: true })
      i++
      continue
    }
    if (!(w in DIGIT) && !(w in SLANG)) {
      i++
      continue
    }
    // read a run of number words
    let total = 0
    let cur = 0
    let j = i
    let sawScale = false
    for (; j < tokens.length; j++) {
      const x = tokens[j][0]
      if (x in DIGIT) cur += DIGIT[x]
      else if (x === 'sejuta') {
        total += 1e6
        sawScale = true
      } else if (x === 'belas') cur += 10
      else if (x === 'puluh') cur *= 10
      else if (x === 'ratus') cur *= 100
      else if (x === 'ribu' || x === 'rb' || x === 'rebu') {
        total += (cur || 1) * 1e3
        cur = 0
        sawScale = true
      } else if (x === 'juta' || x === 'jt') {
        total += (cur || 1) * 1e6
        cur = 0
        sawScale = true
      } else break
    }
    const value = total + cur
    if (sawScale || value >= 100) {
      const last = tokens[j - 1]
      out.push({ start: tokens[i].index!, end: last.index! + last[0].length, value, strong: true })
    }
    i = Math.max(j, i + 1)
  }
  return out
}

function findAmount(t: string): AmountHit | null {
  const all = [...numberAmounts(t), ...wordAmounts(t)].sort((a, b) => a.start - b.start)
  return all.find((a) => a.strong) ?? all[0] ?? null
}

/* ---------------- dates ---------------- */

const WEEKDAYS = ['minggu', 'senin', 'selasa', 'rabu', 'kamis', 'jumat', 'sabtu']
const DAY_EN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const MON_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const TIME_OF_DAY: [RegExp, number, number][] = [
  [/\b(pagi|morning)\b/, 8, 0],
  [/\b(siang)\b/, 12, 30],
  [/\b(sore)\b/, 16, 0],
  [/\b(malam|malem|night)\b/, 19, 30],
]

function findDate(t: string, now: Date): { date: Date; label: string | null; spans: Span[] } {
  const spans: Span[] = []
  const take = (re: RegExp) => {
    const m = re.exec(t)
    if (m) spans.push({ start: m.index, end: m.index + m[0].length })
    return m
  }
  const day = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  let offset: number | null = null
  let exact: Date | null = null

  let m: RegExpExecArray | null
  if ((m = take(/\b(kemarin|kemaren|kmrn|kmrin) ?lusa\b/))) offset = -2
  else if ((m = take(/\b(kemarin|kemaren|kmrn|kmrin|yesterday)\b/))) offset = -1
  else if ((m = take(/\b(\d{1,2}) ?(hari|hr) ?(yang |yg )?(lalu|kemarin)\b/))) offset = -Number(m[1])
  else if ((m = take(/\bminggu (lalu|kemarin)\b/))) offset = -7
  else if ((m = take(/\b(tgl|tanggal) ?(\d{1,2})\b/))) {
    exact = new Date(day.getFullYear(), day.getMonth(), Number(m[2]))
    if (exact > day) exact = new Date(day.getFullYear(), day.getMonth() - 1, Number(m[2]))
  } else if ((m = take(/(?<![\d.,])(\d{1,2})[/-](\d{1,2})(?![\d.,/])/))) {
    exact = new Date(day.getFullYear(), Number(m[2]) - 1, Number(m[1]))
    if (exact > day) exact = new Date(day.getFullYear() - 1, Number(m[2]) - 1, Number(m[1]))
  } else if ((m = take(new RegExp(`\\b(hari )?(${WEEKDAYS.join('|')})\\b(?! (depan|lalu))`)))) {
    const want = WEEKDAYS.indexOf(m[2])
    offset = -((day.getDay() - want + 7) % 7)
  }
  take(/\b(hari ini|tadi|barusan|today)\b/)

  let date = exact ?? new Date(day.getFullYear(), day.getMonth(), day.getDate() + (offset ?? 0))
  const isToday = date.getTime() === day.getTime()

  // time of day
  let h = isToday ? now.getHours() : 12
  let min = isToday ? now.getMinutes() : 0
  for (const [re, hh, mm] of TIME_OF_DAY) {
    if (re.test(t) && (!isToday || hh * 60 + mm <= now.getHours() * 60 + now.getMinutes())) {
      h = hh
      min = mm
      break
    }
  }
  date = new Date(date.getFullYear(), date.getMonth(), date.getDate(), h, min)

  const diff = Math.round((day.getTime() - new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime()) / 864e5)
  const label = diff === 0 ? null : diff === 1 ? 'Yesterday' : `${DAY_EN[date.getDay()]} ${date.getDate()} ${MON_EN[date.getMonth()]}`
  return { date, label, spans }
}

/* ---------------- accounts ---------------- */

interface Mention extends Span {
  account: ChatAccount
  /** word right before the name: dari / ke / pake… */
  prep: string | null
}

const PREP = /(dari|ke|pake|pakai|pakek|pk|via|lewat|dengan|dgn|pakainya|masuk|di|from|to|with)\s+$/

function accountNames(a: ChatAccount): string[] {
  const b = brandOf(a)
  const names = [a.name, ...(b ? [b.name, b.id, ...(b.exact ? [] : (b.aliases ?? []))] : [])]
  if (a.kind === 'cash') names.push('cash', 'tunai', 'cas', 'kes')
  return [...new Set(names.map(words).filter((n) => n.length >= 2))]
}

function findAccounts(t: string, accounts: ChatAccount[]): Mention[] {
  const found: Mention[] = []
  for (const a of accounts) {
    for (const n of accountNames(a)) {
      const re = new RegExp(`(?<![\\p{L}\\p{N}])${n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/ /g, '\\s+')}(?![\\p{L}\\p{N}])`, 'gu')
      for (const m of t.matchAll(re)) {
        const before = t.slice(0, m.index)
        const p = PREP.exec(before)
        found.push({
          account: a,
          start: p ? m.index! - p[0].length : m.index!,
          end: m.index! + m[0].length,
          prep: p ? p[1] : null,
        })
      }
    }
  }
  // longest / earliest wins when names overlap
  found.sort((x, y) => x.start - y.start || y.end - x.end)
  const out: Mention[] = []
  for (const f of found) if (!out.some((o) => f.start < o.end && f.end > o.start)) out.push(f)
  return out
}

/* ---------------- type ---------------- */

const RE_TOPUP = /\b(top ?up|topup|isi saldo|isi ulang saldo)\b/
const RE_MOVE = /\b(transfer|tf|trf|pindah(in|kan)?|mindahin|kirim)\b/
const RE_ATM = /\b(tarik tunai|ambil (uang|duit|cash) di atm|ambil tunai|narik (duit|uang|cash)|tarik (duit|uang|cash) di atm)\b/
const RE_INCOME =
  /\b(gaji|gajian|terima|diterima|dapat|dapet|dpt|masuk|bonus|thr|cashback|refund|jual|dibayar|bayaran|honor|komisi|fee|freelance|proyek|project|invoice|dividen|untung|transferan|uang masuk|salary|received|income)\b/
const RE_INVEST = /\b(nabung|menabung|setor|investasi|invest|beli|top ?up)\b/
const RE_WITHDRAW = /\b(tarik|jual|cairkan|cair|withdraw)\b/
const RE_SAVE = /\b(nabung|menabung|tabung|tabungan|setor|nyetor|simpan|sisihkan|nyisihin|sisihin|save|saving|deposit)\b/
const RE_TAKE = /\b(tarik|ambil|cairkan|cair|pakai tabungan|withdraw)\b/
// words too generic to identify a goal on their own
const GOAL_STOP = new Set(['trip', 'new', 'baru', 'fund', 'dana', 'buat', 'untuk', 'beli', 'the', 'for', 'and', 'dan', 'saving', 'savings', 'tabungan'])

/** The savings goal a message names: its whole name, or a distinctive word of it ("japan" for "Trip to Japan"). */
function findGoal(t: string, goals: ChatGoal[]): { goal: ChatGoal; span: Span } | null {
  let best: { goal: ChatGoal; span: Span; score: number } | null = null
  for (const g of goals) {
    const full = words(g.name)
    const parts = [full, ...full.split(' ').filter((w) => w.length >= 4 && !GOAL_STOP.has(w))]
    for (const n of parts) {
      if (n.length < 3) continue
      const i = t.indexOf(` ${n} `)
      if (i < 0) continue
      const score = n.length + (n === full ? 100 : 0)
      if (!best || score > best.score) best = { goal: g, span: { start: i + 1, end: i + 1 + n.length }, score }
    }
  }
  return best && { goal: best.goal, span: best.span }
}

/* ---------------- extra chat keywords for the default categories ---------------- */

const EXTRA: Record<string, string> = {
  'Food & Drinks':
    'makan, makan siang, makan malam, sarapan, ngopi, jajan, snack, cemilan, minum, es teh, es kopi, nasi, ayam, gofood, grabfood, shopeefood, lunch, dinner, breakfast, boba, roti, gorengan',
  Transport: 'ojek, ojol, gojek, grab, parkir, bensin, tol, busway, angkot, taksi, taxi, travel, tiket pesawat, kereta, cuci motor, cuci mobil',
  Groceries: 'belanja bulanan, sabun, beras, telur, minyak goreng, galon, gas elpiji, sayur, buah',
  'Bills & Utilities': 'wifi, internet, listrik, token, pulsa, kuota, air, iuran, tagihan',
  Entertainment: 'nonton, film, langganan, netflix, spotify, game, topup game, diamond',
  Health: 'obat, dokter, vitamin, periksa, rs, klinik',
  'Home & Living': 'laundry, kos, kost, sewa, kontrakan, perabot',
  'Charity & Donations': 'sedekah, infaq, infak, zakat, donasi, sumbangan, kondangan, amplop',
  'Online Shopping': 'checkout, co, belanja online, shopee, tokopedia',
  Education: 'buku, kursus, les, spp, kuliah',
  Salary: 'gaji, gajian, salary',
  'Bonus & THR': 'bonus, thr, cashback',
  'Freelance & Projects': 'freelance, project, proyek, fee, honor, bayaran, jasa',
  'Investment Returns': 'dividen, bunga, kupon',
  Sales: 'jual, jualan, laku, penjualan',
}
const kw = (s: string) => s.split(',').map((k) => k.trim()).filter(Boolean)

const FILLER = /^(beli|bayar|byr|buat|utk|untuk|abis|habis|habisin|keluar|spend|spent|pay|paid|buy|bought)\s+/
const STRIP = /\b(pake|pakai|pakek|pk|via|lewat|dengan|dgn|uang|duit|sebesar|seharga|harga|total|rp|rupiah|idr|masuk|tadi|barusan|hari ini)\b/g

/* ---------------- main ---------------- */

/** Split "kopi 22rb, parkir 5rb dan bensin 30rb" into one piece per amount. */
export function splitChat(text: string): string[] {
  const lines = text
    .split(/[\n;]+/)
    .map((s) => s.trim())
    .filter(Boolean)
  const out: string[] = []
  for (const line of lines) {
    const parts = line.split(/\s*(?:,|\+| dan | sama | & | terus | lalu | trus )\s*/i).filter(Boolean)
    const withAmount = parts.filter((p) => findAmount(clean(p)))
    if (parts.length > 1 && withAmount.length === parts.length) out.push(...parts)
    else out.push(line)
  }
  return out
}

export function parseChat(input: string, ctx: ChatCtx): ChatDraft {
  const t = clean(input)
  const amount = findAmount(t)
  const when = findDate(t, ctx.now)
  const mentions = findAccounts(t, ctx.accounts)
  const cashAcc = ctx.accounts.find((a) => a.kind === 'cash')

  // investments: the message names one of your assets
  let assetHit = ctx.assets
    .map((a) => ({ a, n: words(a.name) }))
    .filter(({ n }) => n.length >= 3 && t.includes(` ${n} `))
    .sort((x, y) => y.n.length - x.n.length)[0]
  // or by the asset type's keywords ("emas" → Gold) when you have exactly one asset of that type
  if (!assetHit) {
    for (const c of ctx.categories.filter((c) => c.type === 'asset')) {
      const kws = [c.name, ...c.keywords].map(words).filter((k) => k.length >= 3)
      // a word that is part of an account ("dari bca") never names an asset type
      const k = kws.find((k) => {
        const at = t.indexOf(` ${k} `) + 1
        return at > 0 && !mentions.some((m) => at >= m.start && at < m.end)
      })
      const mine = ctx.assets.filter((a) => a.categoryId === c.id)
      if (k && mine.length === 1) {
        assetHit = { a: mine[0], n: k }
        break
      }
    }
  }
  // "1 gram", "0,5 gr", "2.5g"
  const gramM = /(?<![\p{L}\p{N}])(\d+(?:[.,]\d+)?)\s*(gram|gr|g)(?![\p{L}\p{N}])/u.exec(t)

  let type: TxType = 'expense'
  let accountId: number | null = null
  let toAccountId: number | null = null
  let assetId: number | null = null
  let goalId: number | null = null
  let units: number | null = null
  const goalHit = findGoal(t, ctx.goals ?? [])
  const consumed: Span[] = [...when.spans]
  if (amount) consumed.push(amount)

  const atm = RE_ATM.exec(t)
  const isTransfer =
    !!atm ||
    // "top up gopay" names the wallet being filled; "topup diamond pake gopay" is a purchase
    (RE_TOPUP.test(t) && !assetHit && mentions.some((m) => m.prep === null || m.prep === 'ke' || m.prep === 'to')) ||
    (RE_MOVE.test(t) && mentions.length >= 2) ||
    (RE_MOVE.test(t) && mentions.some((m) => m.prep === 'ke' || m.prep === 'to'))

  if (isTransfer) {
    type = 'transfer'
    const from = mentions.find((m) => m.prep === 'dari' || m.prep === 'from')
    let to = mentions.find((m) => m.prep === 'ke' || m.prep === 'to' || m.prep === 'masuk')
    if (atm) to = to ?? (cashAcc ? { account: cashAcc, start: 0, end: 0, prep: 'ke' } : undefined)
    // "top up gopay dari bca": the bare name is the destination
    const bare = mentions.filter((m) => m !== from && m !== to)
    if (!to && RE_TOPUP.test(t)) to = bare.shift()
    const fromM = from ?? bare.shift()
    if (!to) to = bare.shift()
    accountId = fromM?.account.id ?? null
    toAccountId = to?.account.id ?? null
    if (accountId === toAccountId) toAccountId = null
    consumed.push(...mentions)
    if (atm) consumed.push({ start: atm.index, end: atm.index + atm[0].length })
  } else if (goalHit && (RE_SAVE.test(t) || RE_TAKE.test(t) || /\b(buat|untuk|ke|for|to)\s+$/.test(t.slice(0, goalHit.span.start)))) {
    // savings goal: "nabung 500rb buat japan", "tarik 1jt dari laptop"
    type = RE_TAKE.test(t) && !RE_SAVE.test(t) ? 'withdraw' : 'invest'
    goalId = goalHit.goal.id
    accountId = mentions[0]?.account.id ?? null
    consumed.push(...mentions, goalHit.span)
  } else if (assetHit && (RE_INVEST.test(t) || RE_WITHDRAW.test(t))) {
    type = RE_WITHDRAW.test(t) && !/\b(beli|nabung|setor)\b/.test(t) ? 'withdraw' : 'invest'
    assetId = assetHit.a.id
    accountId = mentions[0]?.account.id ?? null
    consumed.push(...mentions)
    if (gramM) {
      units = Math.round(Number(gramM[1].replace(',', '.')) * 1000) / 1000
      consumed.push({ start: gramM.index, end: gramM.index + gramM[0].length })
    }
  } else {
    // "transfer ke mama" with no account named is a normal expense
    // money that goes "ke <account>" / "masuk <account>" is coming in
    const intoAccount = mentions.some((m) => m.prep === 'ke' || m.prep === 'masuk' || m.prep === 'to')
    type = (RE_INCOME.test(t) || intoAccount) && !/\b(bayar|beli)\b/.test(t) ? 'income' : 'expense'
    accountId = mentions[0]?.account.id ?? null
    consumed.push(...mentions)
  }

  let accountGuessed = false
  if (accountId === null && type !== 'transfer' && ctx.accounts.length) {
    const last = ctx.accounts.find((a) => a.id === ctx.lastAccountId)
    if (last) {
      accountId = last.id
      accountGuessed = true
    }
  }

  // title: what's left after removing amount, date, account phrases
  let rest = t
  for (const s of [...consumed].sort((a, b) => b.start - a.start)) rest = rest.slice(0, s.start) + ' ' + rest.slice(s.end)
  rest = rest.replace(/[.,/+-]+/g, ' ').replace(STRIP, ' ').replace(/\s+/g, ' ').trim()
  rest = rest.replace(FILLER, '').trim()
  if (type === 'transfer') rest = rest.replace(RE_TOPUP, 'Top up').replace(RE_MOVE, '').trim()
  const title = rest ? rest[0].toUpperCase() + rest.slice(1) : ''

  // category
  let categoryId: number | null = null
  if (type === 'income' || type === 'expense') {
    const cats = ctx.categories.map((c) => ({ ...c, keywords: [...c.keywords, ...kw(EXTRA[c.name] ?? '')] }))
    categoryId = categorize(cats, type, title, t)
  } else if (assetId !== null) categoryId = ctx.assets.find((a) => a.id === assetId)?.categoryId ?? null

  const missing: ChatDraft['missing'] = []
  if (!amount) missing.push('amount')
  if (type === 'transfer') {
    if (accountId === null) missing.push('account')
    if (toAccountId === null) missing.push('to account')
  }

  return {
    text: input.trim(),
    type,
    amount: amount?.value ?? null,
    title,
    categoryId,
    accountId,
    accountGuessed,
    toAccountId,
    assetId,
    goalId,
    units,
    date: when.date.getTime(),
    dateLabel: when.label,
    missing,
  }
}
