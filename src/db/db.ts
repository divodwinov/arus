import Dexie, { type EntityTable } from 'dexie'
import { LEGACY_ICON_MAP } from '../lib/icons'
import { LEGACY_NAME_MAP } from './defaults'

/**
 * expense = pengeluaran, income = pemasukan,
 * invest = setor ke aset (bukan pengeluaran), withdraw = tarik dari aset ke kas,
 * transfer = pindah uang antar rekening (bukan pemasukan/pengeluaran).
 * Savings goals reuse invest (deposit into the goal) and withdraw (take money back out), with goalId set.
 */
export type TxType = 'expense' | 'income' | 'invest' | 'withdraw' | 'transfer'
export type AccountKind = 'bank' | 'ewallet' | 'cash'
export type CategoryKind = 'expense' | 'income' | 'asset'
export type TxSource = 'manual' | 'camera' | 'photo' | 'chat' | 'notification'

export interface Category {
  id: number
  name: string
  /** nama ikon iconsax, lihat lib/icons.tsx */
  icon: string
  color: string
  type: CategoryKind
  order: number
  keywords: string[]
  /** expense categories: spending limit per pay period (0 or empty = none) */
  budget?: number
}

export interface Transaction {
  id: number
  amount: number
  type: TxType
  /** waktu transaksi (epoch ms) */
  date: number
  merchant: string
  note: string
  /** kategori pengeluaran/pemasukan; untuk invest/withdraw = kategori aset */
  categoryId: number | null
  /** hanya untuk invest/withdraw */
  assetId?: number | null
  /** only for invest/withdraw into a savings goal (then assetId is empty) */
  goalId?: number | null
  /** grams bought (invest) or sold (withdraw), for assets tracked by weight */
  units?: number
  /** the monthly bill this expense paid */
  billId?: number | null
  /** the debt this expense paid down */
  debtId?: number | null
  /**
   * Rekening/e-wallet: sumber dana (expense, invest, transfer) atau tujuan (income, withdraw).
   * Kosong = "belum masuk rekening".
   */
  accountId?: number | null
  /** hanya untuk transfer: rekening tujuan */
  toAccountId?: number | null
  /** foto bukti, JPEG terkompres maks 1400px */
  photo?: Blob
  ocrText?: string
  source: TxSource
  createdAt: number
  /** 1 = data contoh (bisa dihapus dari Atur) */
  sample?: 0 | 1
}

/** Satu pos aset: rekening tabungan, koin crypto, kode saham, dll. */
export interface Asset {
  id: number
  name: string
  /** kategori bertipe 'asset' (Tabungan, Saham, Crypto, ...) */
  categoryId: number | null
  /** nilai terkini (diperbarui manual atau otomatis lewat setor/tarik) */
  value: number
  /** modal bersih: total setor − total tarik */
  invested: number
  /** kapan nilai terakhir diperbarui */
  updatedAt: number
  note?: string
  /** 'gram' = tracked by weight (gold): value = grams × unitPrice */
  unit?: 'gram'
  /** grams held before Arus (not recorded on a transaction) */
  units?: number
  /** reference price per gram, set by hand */
  unitPrice?: number
  sample?: 0 | 1
}

/** Rekening bank, e-wallet, atau uang tunai. Saldo dihitung: saldo awal + semua transaksi. */
export interface Account {
  id: number
  name: string
  kind: AccountKind
  color: string
  /** saldo sebelum mulai mencatat di Arus */
  openingBalance: number
  /** id di lib/brands untuk logo asli; kosong = tebak dari nama, '' = tanpa logo */
  brand?: string
  order: number
  createdAt: number
  sample?: 0 | 1
}

/** A savings goal: money set aside from your accounts until it reaches `target`. */
export interface Goal {
  id: number
  name: string
  icon: string
  color: string
  target: number
  /** last day of the month to reach it (epoch ms); null = no deadline */
  deadline: number | null
  /** already saved before tracking it in Arus */
  startAmount: number
  order: number
  createdAt: number
  sample?: 0 | 1
}

/** A monthly bill: rent, electricity, a subscription, an instalment. */
export interface Bill {
  id: number
  name: string
  amount: number
  /** day of the month it's due (31 = last day of shorter months) */
  dueDay: number
  /** expense category for the payment */
  categoryId: number | null
  /** account it's usually paid from */
  accountId: number | null
  /** last month paid for, as year*12+month (see lib/bills) */
  paidThrough: number
  /** off = kept, but no reminders and not counted as due */
  active: boolean
  /** the debt this bill pays an instalment of */
  debtId?: number | null
  createdAt: number
  sample?: 0 | 1
}

export type DebtKind = 'loan' | 'card' | 'paylater' | 'personal'

/** Money owed: a loan, credit card, pay-later or a friend. Payments are expenses with its debtId. */
export interface Debt {
  id: number
  name: string
  kind: DebtKind
  /** the amount owed in total (principal, or everything to repay for an instalment plan) */
  total: number
  /** repaid before tracking it in Arus */
  startPaid: number
  /** expense category its payments go to */
  categoryId: number | null
  /** account it's usually paid from */
  accountId: number | null
  note?: string
  order: number
  createdAt: number
  sample?: 0 | 1
}

/** A bank or e-wallet notification waiting to be reviewed (Android). Deleted once it's handled. */
export interface Capture {
  id: number
  /** the phone's own key, so none is added twice */
  key: string
  pkg: string
  title: string
  text: string
  at: number
}

export interface Setting {
  key: string
  value: unknown
}

export class ArusDB extends Dexie {
  transactions!: EntityTable<Transaction, 'id'>
  categories!: EntityTable<Category, 'id'>
  assets!: EntityTable<Asset, 'id'>
  settings!: EntityTable<Setting, 'key'>
  accounts!: EntityTable<Account, 'id'>
  goals!: EntityTable<Goal, 'id'>
  bills!: EntityTable<Bill, 'id'>
  debts!: EntityTable<Debt, 'id'>
  captures!: EntityTable<Capture, 'id'>

  constructor(name = 'arus') {
    super(name)
    this.version(1).stores({
      transactions: '++id, date, type, categoryId, merchant, sample',
      categories: '++id, type, order',
      settings: 'key',
    })
    // v2: aset & investasi, ikon iconsax
    this.version(2)
      .stores({
        transactions: '++id, date, type, categoryId, assetId, merchant, sample',
        categories: '++id, type, order',
        assets: '++id, categoryId, sample',
        settings: 'key',
      })
      .upgrade(async (tx) => {
        await tx.table('categories').toCollection().modify((c: Category) => {
          c.icon = LEGACY_ICON_MAP[c.icon] ?? c.icon
          if (c.type === 'income' && c.name === 'Investasi') c.name = 'Hasil Investasi'
        })
        // data contoh lama dibuat ulang (kini termasuk aset) oleh initDatabase()
        await tx.table('transactions').where('sample').equals(1).delete()
        await tx.table('settings').delete('initialized')
      })
    // v3: English UI — rename built-in categories, rebuild sample data in English
    this.version(3)
      .stores({})
      .upgrade(async (tx) => {
        await tx.table('categories').toCollection().modify((c: Category) => {
          c.name = LEGACY_NAME_MAP[`${c.type}:${c.name}`] ?? c.name
        })
        await tx.table('transactions').where('sample').equals(1).delete()
        await tx.table('assets').where('sample').equals(1).delete()
        await tx.table('settings').delete('initialized')
      })
    // v4: accounts (bank, e-wallet, cash) + transfers
    this.version(4)
      .stores({
        transactions: '++id, date, type, categoryId, assetId, accountId, toAccountId, merchant, sample',
        accounts: '++id, order, sample',
      })
      .upgrade(async (tx) => {
        // the old single "Starting cash" becomes a Cash account
        const opening = Number((await tx.table('settings').get('openingCash'))?.value ?? 0) || 0
        if (opening) {
          await tx.table('accounts').add({ name: 'Cash', kind: 'cash', color: '#34D399', openingBalance: opening, order: 0, createdAt: Date.now() })
        }
        await tx.table('settings').delete('openingCash')
        // sample data is rebuilt with sample accounts (only if it was still there)
        const samples = await tx.table('transactions').where('sample').equals(1).delete()
        await tx.table('assets').where('sample').equals(1).delete()
        if (samples) await tx.table('settings').put({ key: 'rebuildSamples', value: true })
      })
    // v5: savings goals
    this.version(5)
      .stores({
        transactions: '++id, date, type, categoryId, assetId, goalId, accountId, toAccountId, merchant, sample',
        goals: '++id, order, sample',
      })
      .upgrade(async (tx) => {
        // add the sample goals (only if sample data is still there)
        if (await tx.table('transactions').where('sample').equals(1).count()) await tx.table('settings').put({ key: 'addSampleGoals', value: true })
      })
    // v6: gold by gram — the sample gold becomes 10 g at a price per gram, its sample purchases 1 g each
    this.version(6)
      .stores({})
      .upgrade(async (tx) => {
        const gold = (await tx.table('assets').where('sample').equals(1).toArray()).find((a: Asset) => a.name === 'Antam Gold') as Asset | undefined
        if (!gold) return
        const price = 1_564_000
        const buys = tx.table('transactions').filter((t: Transaction) => t.assetId === gold.id && t.type === 'invest' && t.sample === 1)
        const n = await buys.count()
        await buys.modify({ units: 1 })
        await tx.table('assets').update(gold.id, { unit: 'gram', units: Math.max(10 - n, 0), unitPrice: price, value: 10 * price })
      })
    // v7: monthly bills
    this.version(7)
      .stores({ bills: '++id, sample' })
      .upgrade(async (tx) => {
        if (await tx.table('transactions').where('sample').equals(1).count()) await tx.table('settings').put({ key: 'addSampleBills', value: true })
      })
    // v8: debts and instalments
    this.version(8).stores({ debts: '++id, sample' })
    // v9: notifications to review
    this.version(9).stores({ captures: '++id, &key' })
  }
}

/**
 * Books: each one is its own database. The main book is 'arus' (it was the only one before books
 * existed); others are 'arus-book-<id>'. The open book is chosen at start-up, so switching books
 * reloads the app and every screen simply reads `db`.
 * The PIN and the reminders live in the main book.
 */
export const ACTIVE_BOOK_KEY = 'arus-active-book'
export const MAIN_BOOK = 'main'
export const bookDbName = (id: string) => (id === MAIN_BOOK ? 'arus' : `arus-book-${id}`)

const activeId = (() => {
  try {
    return localStorage.getItem(ACTIVE_BOOK_KEY) || MAIN_BOOK
  } catch {
    return MAIN_BOOK
  }
})()

/** The main book's database: PIN, reminders and the list of books. */
export const mainDb = new ArusDB()
/** The open book's database. */
export const db = activeId === MAIN_BOOK ? mainDb : new ArusDB(bookDbName(activeId))
export const activeBookId = activeId
export const inMainBook = activeId === MAIN_BOOK

/** A setting that belongs to the whole app (kept in the main book). */
export async function getMainSetting<T>(key: string, fallback: T): Promise<T> {
  const row = await mainDb.settings.get(key)
  return row ? (row.value as T) : fallback
}

export async function getSetting<T>(key: string, fallback: T): Promise<T> {
  const row = await db.settings.get(key)
  return row ? (row.value as T) : fallback
}

export function setSetting(key: string, value: unknown) {
  return db.settings.put({ key, value })
}
