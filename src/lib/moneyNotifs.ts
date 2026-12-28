/**
 * Reads bank and e-wallet notifications ("Transfer masuk Rp50.000 dari BUDI") into transactions to
 * review. Pure and testable; the Android app collects the notifications (NotifService.java).
 * When a text is unclear it's skipped: a missing entry is easy to add, a wrong one is hard to notice.
 */
import type { AccountKind } from '../db/db'
import { brandById, brandOf, matchBrand } from './brands'
import { categorize, type KeywordCategory } from './receipt/categorize'

/** Android apps whose notifications are read, with the brand in lib/brands. Names checked on Google Play. */
export const NOTIF_APPS: Record<string, string> = {
  'com.bca': 'bca',
  'com.bca.mybca.omni.android': 'bca',
  'id.co.bri.brimo': 'bri',
  'id.bmri.livin': 'mandiri',
  'id.bni.wondr': 'bni',
  'com.bsm.activity2': 'bsi',
  'co.id.bankbsi.superapp': 'bsi',
  'com.jago.digitalBanking': 'jago',
  'id.co.bankbkemobile.digitalbank': 'seabank',
  'com.bcadigital.blu': 'blu',
  'id.co.cimbniaga.mobile.android': 'cimb',
  'com.btpn.dc': 'jenius',
  'net.myinfosys.PermataMobileX': 'permata',
  'id.co.btn.mobilebanking.android': 'btn',
  'com.ocbcnisp.onemobileapp': 'ocbc',
  'com.alloapp.yump': 'allo',
  'com.bnc.finance': 'neo',
  'com.krom.android': 'krom',
  'com.uob.id.digitalbank': 'tmrw',
  'com.gojek.app': 'gopay',
  'com.gojek.gopay': 'gopay',
  'ovo.id': 'ovo',
  'id.dana': 'dana',
  'com.shopee.id': 'shopeepay',
  'com.shopeepay.id': 'shopeepay',
  'com.bca.sakuku': 'sakuku',
}

export interface MoneyNotif {
  id: number
  /** the app it came from */
  pkg: string
  title: string
  text: string
  /** when it arrived (epoch ms) */
  at: number
}

export interface Reading {
  dir: 'in' | 'out'
  amount: number
  /** who was paid, or who paid */
  title: string
  brandId: string | null
  /** the other side, when it's a bank or e-wallet too ("top up GoPay") */
  otherBrandId: string | null
}

const squash = (s: string) => s.replace(/[\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, '').replace(/\s+/g, ' ').trim()

/** Never money that moved: codes, failed or waiting payments, requests, bills to pay. */
const NOT_DONE =
  /\b(otp|kode (verifikasi|rahasia|akses|otorisasi)|verification code|jangan (berikan|bagikan)|gagal|failed|declined|ditolak|dibatalkan|batal|cancell?ed|menunggu|belum (di)?bayar|pending|kedaluwarsa|kadaluarsa|expired|jatuh tempo|segera bayar|harus dibayar|meminta|minta (uang|pembayaran|transfer)|permintaan|request(ed|s)?|akan (di)?(debit|tarik|bayar|kirim|transfer|proses)\w*|terjadwal|scheduled|login|masuk ke akun|(paket|pesanan)\w*( [^.]{0,40})? (dikirim|diantar|tiba|sampai|diproses|dikemas))\b/
/** Advertising. */
const PROMO =
  /\b(promo|diskon|discount|voucher|kupon|gratis|free|hadiah|menang(kan)?|undian|klaim|claim|dapatkan|dapetin|buruan|yuk|ayo|hingga|s\/d|up to|mulai dari|cuma|hanya|spesial|flash sale|ajukan|pinjaman|limit|bunga|raih|nikmati|ajak|referral)\b/
/** Proof that it happened, for texts that also sound like advertising. */
const DONE = /\b(berhasil|sukses|success\w*|telah|sudah|udah|menerima|diterima|terkirim|received|sent|paid)\b/

const REFUND = /\b(refund\w*|pengembalian|dikembalikan)\b/
const STRONG_IN =
  /\b(menerima|terima (uang|dana|transfer(an)?|saldo)|transfer (masuk|diterima)|pemasukan|transaksi masuk|(dana|uang|saldo|gaji|kredit) masuk|masuk ke (rekening|saldo|jago|kantong|tabungan|akun)|transfer (sebesar |senilai )?(rp|idr)?[ .\d,]*dari|(mentransfer|mengirim|kirim|transfer)\w* .{0,40}(ke(pada)? (kamu|anda|rekening (kamu|anda|mu)|kamu)|untukmu)|dikreditkan|transaksi kredit|received|incoming)\b/
const TOPUP = /\b(top[ -]?up|isi (ulang )?saldo)\b/
const OUT =
  /\b(pembayaran|bayar|dibayar(kan)?|membayar|pembelian|membeli|belanja|debit|didebit|didebet|terdebit|pengeluaran|(uang|dana|saldo|transaksi) keluar|tarik tunai|penarikan|transfer (ke|kepada|keluar)|kirim (uang )?((rp|idr)[ .\d,]*)?ke|dikirim ke|mengirim|terkirim|transaksi|qris|payment|paid|spent|sent|purchase|withdraw\w*|transfer\w*)\b/
const WEAK_IN = /\b(diterima|masuk|cashback|bunga dibayarkan)\b/

/** "Rp 22.000", "IDR 150,000.00", "Rp22.000,00" */
const AMOUNT = /(?:\brp|\bidr)\.?\s*(\d[\d.,]*)/gi
/** an amount after one of these is not the payment itself */
const SIDE_AMOUNT = /\b(saldo(mu| anda| kamu| akhir| tersisa| aktif)?|sisa( saldo)?|balance|biaya( admin| layanan| transaksi)?|admin|fee|limit|cashback|diskon|hemat|poin)\s*(:|sebesar|senilai|menjadi|kini|sekarang|adalah|is)?\s*$/i

export function parseAmount(raw: string): number {
  let s = raw.replace(/[.,]+$/, '')
  // decimals: exactly two digits after the last separator
  s = s.replace(/[.,]\d{2}$/, '')
  return Number(s.replace(/[.,]/g, ''))
}

function findAmount(text: string): number | null {
  const all = [...text.matchAll(AMOUNT)].map((m) => ({ v: parseAmount(m[1]), side: SIDE_AMOUNT.test(text.slice(0, m.index)) })).filter((a) => a.v >= 100)
  return (all.find((a) => !a.side) ?? null)?.v ?? null
}

const STOP =
  /\s+(sebesar|senilai|sejumlah|rp|idr|pada|tanggal|tgl|jam|pukul|berhasil|telah|sudah|udah|via|dengan|menggunakan|pakai|pake|melalui|lewat|dari|ke|kepada|untuk|dan|saldo|ref|no|nomor|id|di|on|at|using|with|from|to|for|was|has|is|sukses|diterima|masuk|terkirim|semua|cek|lihat|tap|klik)\b.*$/i
const SMALL = /^(kategori|rekening|rek|akun|merchant|toko|kamu|anda|saldo|dompet|bank|kantong|mu|nomor|no|sdr|sdri|bpk|ibu|bapak|you|your|account)\b\.?\s*/i

function tidyName(raw: string): string {
  let s = raw.replace(/\s*[;!|\n].*$/, '').replace(/[.,](\s.*)?$/, '').replace(STOP, '')
  for (let i = 0; i < 3; i++) s = s.replace(SMALL, '')
  // masked account numbers and long references
  s = s.replace(/\b[\dx*•-]*[x*•]{2,}[\dx*•-]*\b|[*•]+\d*|\b\d{5,}\b|\(\s*\)/gi, ' ').replace(/\s+/g, ' ').replace(/^[\s\-–:,.()]+|[\s\-–:,(]+$/g, '')
  if (!/\p{L}{2}/u.test(s) || /^transfer$/i.test(s)) return ''
  if (s === s.toUpperCase() && s.length > 4) s = s.toLowerCase().replace(/(^|[\s.\-&/(])\p{L}/gu, (c) => c.toUpperCase())
  return s.slice(0, 40).trim()
}

function findName(text: string, dir: 'in' | 'out'): string {
  const owner = /\b(?:a\/n|a\.n\.?|atas nama)\s+(.+)/i.exec(text)
  if (owner) {
    const n = tidyName(owner[1])
    if (n) return n
  }
  const lead = dir === 'in' ? /\b(?:dari|oleh|from|by)\s+/gi : /\b(?:ke|kepada|di|merchant|to|at)\s+/gi
  for (const m of text.matchAll(lead)) {
    const n = tidyName(text.slice(m.index + m[0].length))
    if (n) return n
  }
  if (dir === 'in') {
    // "BUDI SANTOSO mengirim Rp50.000 ke kamu"
    const who = /(?:^|[.:!]\s+)([\p{L}.' ]{3,40}?)\s+(?:mentransfer|mengirim|kirim|transfer)\b/iu.exec(text)
    if (who) return tidyName(who[1])
  }
  return ''
}

/** null = not a payment, or not clear enough. */
export function readNotif(n: Pick<MoneyNotif, 'pkg' | 'title' | 'text'>): Reading | null {
  const title = squash(n.title)
  const body = squash(n.text)
  const full = body.toLowerCase().startsWith(title.toLowerCase()) ? body : `${title}. ${body}`
  const t = full.toLowerCase()
  if (NOT_DONE.test(t)) return null
  if (PROMO.test(t) && !DONE.test(t)) return null
  const amount = findAmount(full)
  if (!amount) return null

  const own = NOTIF_APPS[n.pkg] ?? matchBrand(title)?.id ?? null
  const topup = TOPUP.test(t)
  let dir: Reading['dir'] | null = null
  let other: string | null = null
  if (REFUND.test(t)) dir = 'in'
  else if (topup) {
    // "Top up GoPay" seen by the bank is money leaving; seen by GoPay itself it's money arriving
    const target = /\b(?:top[ -]?up|isi (?:ulang )?saldo)\s+(?:saldo\s+|ke\s+|e-?wallet\s+)*([a-z]+(?: ?pay)?)/.exec(t)?.[1]
    const to = target ? matchBrand(target)?.id : undefined
    if (to && to !== own) {
      dir = 'out'
      other = to
    } else dir = brandById(own ?? undefined)?.kind === 'bank' && !/\b(menerima|masuk|dari)\b/.test(t) ? 'out' : 'in'
  } else if (STRONG_IN.test(t)) dir = 'in'
  else if (OUT.test(t)) dir = 'out'
  else if (WEAK_IN.test(t)) dir = 'in'
  if (!dir) return null

  const name = findName(body, dir) || findName(title, dir)
  if (!other && name) {
    const b = matchBrand(name)
    // "GOPAY 0812…" is a wallet; "RINA (BCA)" is someone else and "BCA Finance" a company
    const plain = name.toLowerCase().replace(/^bank /, '')
    if (b && b.id !== own && (plain === b.name.toLowerCase() || b.aliases?.includes(plain))) other = b.id
  }
  return { dir, amount, title: topup && !name ? 'Top up' : name, brandId: own, otherBrandId: other }
}

export interface CaptureAccount {
  id: number
  name: string
  kind: AccountKind
  brand?: string
}

export interface Captured {
  /** the notifications this came from: a transfer is usually reported by both sides */
  ids: number[]
  type: 'expense' | 'income' | 'transfer'
  amount: number
  title: string
  categoryId: number | null
  accountId: number | null
  toAccountId: number | null
  brandId: string | null
  at: number
}

const MIN = 60_000
/** both apps of the same wallet (Gojek and GoPay) report one payment */
const SAME = 3 * MIN
/** the two sides of a transfer between own accounts */
const PAIR = 15 * MIN

/** Turns the waiting notifications into entries to review, newest first. */
export function readCaptures(list: MoneyNotif[], ctx: { accounts: CaptureAccount[]; categories: KeywordCategory[] }): { items: Captured[]; skipped: number[] } {
  const accountFor = (brand: string | null) => (brand ? (ctx.accounts.find((a) => brandOf(a)?.id === brand) ?? null) : null)
  const skipped: number[] = []
  const read: { r: Reading; ids: number[]; at: number }[] = []
  for (const n of [...list].sort((a, b) => a.at - b.at)) {
    const r = readNotif(n)
    if (!r) {
      skipped.push(n.id)
      continue
    }
    const twin = read.find((x) => x.r.brandId === r.brandId && x.r.dir === r.dir && x.r.amount === r.amount && n.at - x.at <= SAME && (!x.r.title || !r.title || x.r.title.toLowerCase() === r.title.toLowerCase()))
    if (twin) {
      twin.ids.push(n.id)
      if (!twin.r.title) twin.r = { ...r }
      continue
    }
    read.push({ r, ids: [n.id], at: n.at })
  }

  const items: Captured[] = []
  const used = new Set<(typeof read)[number]>()
  for (const x of read) {
    if (used.has(x)) continue
    used.add(x)
    const mine = accountFor(x.r.brandId)
    let other = accountFor(x.r.otherBrandId)
    const pair = read.find(
      (y) => !used.has(y) && y.r.dir !== x.r.dir && y.r.amount === x.r.amount && y.r.brandId !== x.r.brandId && Math.abs(y.at - x.at) <= PAIR && mine && accountFor(y.r.brandId),
    )
    if (pair) {
      used.add(pair)
      other = accountFor(pair.r.brandId)
    }
    const base = { ids: [...x.ids, ...(pair?.ids ?? [])], amount: x.r.amount, brandId: x.r.brandId, at: x.at }
    if (mine && other && other.id !== mine.id) {
      const [from, to] = x.r.dir === 'out' ? [mine, other] : [other, mine]
      items.push({ ...base, type: 'transfer', title: '', categoryId: null, accountId: from.id, toAccountId: to.id })
      continue
    }
    const type = x.r.dir === 'in' ? 'income' : 'expense'
    const src = list.find((n) => n.id === x.ids[0])!
    items.push({ ...base, type, title: x.r.title, categoryId: categorize(ctx.categories, type, x.r.title, `${src.title} ${src.text}`), accountId: mine?.id ?? null, toAccountId: null })
  }
  return { items: items.sort((a, b) => b.at - a.at), skipped }
}

/** Already logged by hand? Same amount, kind and account within a day. */
export function looksLogged(c: Captured, txs: { type: string; amount: number; date: number; accountId?: number | null }[]): boolean {
  return txs.some((t) => t.type === c.type && t.amount === c.amount && (t.accountId ?? null) === c.accountId && Math.abs(t.date - c.at) < 86_400_000)
}
