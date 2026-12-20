import { db, getSetting, setSetting, type Account, type AccountKind, type Asset, type Bill, type Goal, type Transaction, type TxType } from './db'
import { initialPaidThrough } from '../lib/bills'
import { endOfMonth } from '../lib/goals'
import { lotGrams } from '../lib/gold'
import { syncUnitAsset } from './ops'
import { DEFAULT_ASSET, defaultCategories } from './defaults'

/** RNG deterministik supaya data contoh selalu sama. */
function mulberry32(a: number) {
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// [bulan (0=dua bulan lalu, 1=bulan lalu, 2=bulan ini, -1=tiap bulan), tanggal, jam, merchant, kategori, jenis, min, max, catatan]
type Row = [number, number, number, string, string, TxType, number, number, string?]

const ROWS: Row[] = [
  // pemasukan
  [-1, 1, 9, 'PT Nusantara Digital', 'Salary', 'income', 8_750_000, 8_750_000, 'Monthly salary'],
  [0, 14, 16, 'Studio Kala', 'Freelance & Projects', 'income', 2_400_000, 2_400_000, 'Logo identity design'],
  [1, 18, 11, 'Rumah Kopi Senja', 'Freelance & Projects', 'income', 3_150_000, 3_150_000, 'Landing page, 2nd payment'],
  [1, 28, 10, 'Bibit', 'Investment Returns', 'income', 215_000, 215_000, 'Mutual fund dividend'],
  [2, 9, 13, 'Klien Arunika', 'Freelance & Projects', 'income', 1_800_000, 1_800_000],
  [2, 16, 19, 'Raka Pratama', 'Incoming Transfers', 'income', 350_000, 350_000, 'Concert tickets split'],

  // pengeluaran rutin
  [-1, 2, 8, 'House rent', 'Home & Living', 'expense', 2_300_000, 2_300_000],
  [-1, 5, 10, 'Adira Finance', 'Installments & Cards', 'expense', 1_180_000, 1_180_000, 'Motorbike installment'],
  [-1, 3, 20, 'PLN token listrik', 'Bills & Utilities', 'expense', 202_500, 202_500],
  [-1, 7, 9, 'IndiHome', 'Bills & Utilities', 'expense', 385_000, 385_000],
  [-1, 10, 12, 'Telkomsel', 'Bills & Utilities', 'expense', 105_000, 105_000, '35 GB data plan'],
  [-1, 12, 21, 'Netflix', 'Entertainment', 'expense', 65_000, 65_000],

  // makan & minum
  [-1, 4, 8, 'Kopi Kenangan', 'Food & Drinks', 'expense', 24_000, 38_000],
  [-1, 6, 12, 'Warung Padang Sederhana', 'Food & Drinks', 'expense', 32_000, 55_000],
  [-1, 11, 19, 'GoFood · Ayam Geprek', 'Food & Drinks', 'expense', 42_000, 78_000],
  [1, 15, 13, 'Solaria', 'Food & Drinks', 'expense', 85_000, 140_000],
  [2, 19, 8, 'Starbucks', 'Food & Drinks', 'expense', 58_000, 76_000],
  [0, 23, 20, 'Bakso Pak Kumis', 'Food & Drinks', 'expense', 25_000, 35_000],
  [1, 25, 12, 'Hokben', 'Food & Drinks', 'expense', 68_000, 96_000],
  [2, 18, 19, 'Martabak Bangka', 'Food & Drinks', 'expense', 45_000, 70_000],

  // belanja harian
  [-1, 8, 18, 'Indomaret', 'Groceries', 'expense', 22_500, 95_000],
  [-1, 13, 16, 'Superindo', 'Groceries', 'expense', 240_000, 460_000],
  [0, 17, 20, 'Alfamart', 'Groceries', 'expense', 18_000, 72_000],
  [0, 27, 10, 'Indomaret', 'Groceries', 'expense', 35_000, 120_000],
  [1, 22, 9, 'Pasar Santa', 'Groceries', 'expense', 85_000, 150_000],

  // transportasi
  [-1, 9, 7, 'Gojek', 'Transport', 'expense', 15_000, 42_000, 'GoRide to the office'],
  [-1, 14, 17, 'Pertamina', 'Transport', 'expense', 150_000, 150_000, 'Pertamax'],
  [0, 21, 22, 'Grab', 'Transport', 'expense', 38_000, 68_000],
  [2, 12, 8, 'Grab', 'Transport', 'expense', 28_000, 55_000],

  // lain-lain
  [0, 16, 21, 'Tokopedia', 'Online Shopping', 'expense', 189_000, 189_000, 'Mechanical keyboard'],
  [1, 11, 22, 'Shopee', 'Online Shopping', 'expense', 245_000, 245_000, 'Harbolnas 11.11'],
  [2, 14, 21, 'Tokopedia', 'Online Shopping', 'expense', 312_000, 312_000, 'Year-end gifts'],
  [0, 26, 19, 'CGV', 'Entertainment', 'expense', 100_000, 100_000],
  [1, 6, 17, 'Apotek K-24', 'Health', 'expense', 86_500, 86_500],
  [2, 6, 15, 'Gramedia', 'Education', 'expense', 158_000, 158_000],
  [1, 20, 6, 'Kitabisa', 'Charity & Donations', 'expense', 100_000, 100_000],
  [2, 19, 16, 'Laundry Bersih', 'Home & Living', 'expense', 48_000, 48_000],

  // tabungan & investasi (merchant = nama aset)
  [-1, 2, 9, 'Emergency Fund', 'Savings', 'invest', 1_500_000, 1_500_000, 'Start-of-month savings'],

  // transfers between accounts (merchant = route, see TRANSFER_ROUTE)
  [-1, 1, 12, 'Top up GoPay', '', 'transfer', 400_000, 400_000],
  [-1, 15, 19, 'Top up GoPay', '', 'transfer', 300_000, 300_000],
  [-1, 2, 17, 'ATM withdrawal', '', 'transfer', 500_000, 500_000],
  [-1, 3, 10, 'Move to Jago', '', 'transfer', 600_000, 600_000, 'Monthly bills pocket'],
  [-1, 3, 12, 'Bibit · Money Market', 'Mutual Funds', 'invest', 500_000, 500_000, 'Auto-debit'],
  [0, 20, 21, 'Bitcoin', 'Crypto', 'invest', 500_000, 500_000],
  [1, 12, 10, 'BBCA', 'Stocks', 'invest', 1_000_000, 1_000_000, '1 lot'],
  [1, 24, 20, 'Ethereum', 'Crypto', 'withdraw', 400_000, 400_000, 'Partial take-profit'],
  [2, 8, 11, 'Antam Gold', 'Gold', 'invest', 1_450_000, 1_450_000, '1 gram'],
]

export const SAMPLE_GOLD = 'Antam Gold'
export const SAMPLE_GOLD_GRAMS = 10
export const SAMPLE_GOLD_PRICE = 1_564_000

// [nama, kategori aset, nilai terkini, modal bersih, catatan]
const ASSETS: [string, string, number, number, string?][] = [
  ['Emergency Fund', 'Savings', 14_250_000, 14_250_000, 'Blu saving pocket'],
  ['Mandiri Deposit', 'Time Deposits', 10_000_000, 10_000_000, '6-month term'],
  ['Antam Gold', 'Gold', 15_640_000, 13_150_000, 'Antam 1 g bars · buyback price'],
  ['BBCA', 'Stocks', 8_925_000, 8_100_000, '9 lot'],
  ['TLKM', 'Stocks', 3_120_000, 3_600_000, '12 lot'],
  ['Bibit · Money Market', 'Mutual Funds', 6_310_000, 6_000_000],
  ['Bitcoin', 'Crypto', 4_870_000, 4_000_000, 'Indodax'],
  ['Ethereum', 'Crypto', 1_380_000, 1_350_000, 'Pintu'],
]

// [name, kind, color, starting balance]
const ACCOUNTS: [string, AccountKind, string, number][] = [
  ['BCA', 'bank', '#1F6FD1', 3_500_000],
  ['Jago', 'bank', '#F2A20C', 900_000],
  ['GoPay', 'ewallet', '#00A5CF', 150_000],
  ['Cash', 'cash', '#2BB673', 250_000],
]

const TRANSFER_ROUTE: Record<string, [string, string]> = {
  'Top up GoPay': ['BCA', 'GoPay'],
  'ATM withdrawal': ['BCA', 'Cash'],
  'Move to Jago': ['BCA', 'Jago'],
}

/** Which sample account paid / received each sample transaction. */
function sampleAccount(merchant: string, cat: string, type: TxType): string {
  if (type === 'income') return cat === 'Freelance & Projects' ? 'Jago' : 'BCA'
  if (type === 'invest' || type === 'withdraw') return type === 'withdraw' ? 'Jago' : 'BCA'
  if (/kopi|starbucks|gofood|gojek|grab|indomaret|alfamart|kitabisa|cgv/i.test(merchant)) return 'GoPay'
  if (/warung|bakso|martabak|pasar|laundry|apotek|pertamina/i.test(merchant)) return 'Cash'
  if (cat === 'Online Shopping' || cat === 'Entertainment' || cat === 'Bills & Utilities') return 'Jago'
  return 'BCA'
}

const kindOf = (t: TxType) => (t === 'invest' || t === 'withdraw' ? 'asset' : t)

export function buildSampleTransactions(
  categoryIdByKey: Map<string, number>,
  assetIdByName: Map<string, number>,
  accountIdByName: Map<string, number> = new Map(),
  now = new Date(),
): Omit<Transaction, 'id'>[] {
  const rand = mulberry32(2026)
  const out: Omit<Transaction, 'id'>[] = []
  for (let mi = 0; mi < 3; mi++) {
    const monthStart = new Date(now.getFullYear(), now.getMonth() - 2 + mi, 1)
    const daysInMonth = new Date(monthStart.getFullYear(), monthStart.getMonth() + 1, 0).getDate()
    for (const [m, day, hour, merchant, cat, type, min, max, note] of ROWS) {
      if (m !== -1 && m !== mi) continue
      const d = Math.min(day, daysInMonth)
      const date = new Date(monthStart.getFullYear(), monthStart.getMonth(), d, hour, Math.floor(rand() * 60))
      const amount = min === max ? min : Math.round((min + rand() * (max - min)) / 500) * 500
      if (date > now) continue
      const route = TRANSFER_ROUTE[merchant]
      const account = route ? route[0] : sampleAccount(merchant, cat, type)
      out.push({
        amount,
        type,
        date: date.getTime(),
        merchant,
        note: note ?? '',
        categoryId: categoryIdByKey.get(`${kindOf(type)}:${cat}`) ?? null,
        assetId: kindOf(type) === 'asset' ? (assetIdByName.get(merchant) ?? null) : undefined,
        accountId: accountIdByName.get(account) ?? null,
        toAccountId: route ? (accountIdByName.get(route[1]) ?? null) : undefined,
        // each sample gold purchase is a 1 g bar
        ...(merchant === SAMPLE_GOLD && type === 'invest' ? { units: 1 } : {}),
        source: 'manual',
        createdAt: date.getTime(),
        sample: 1,
      })
    }
  }
  return out
}

function buildSampleAssets(categoryIdByKey: Map<string, number>, now = Date.now()): Omit<Asset, 'id'>[] {
  return ASSETS.map(([name, cat, value, invested, note]) => ({
    name,
    categoryId: categoryIdByKey.get(`asset:${cat}`) ?? null,
    value,
    invested,
    updatedAt: now,
    note,
    // gold is tracked by gram: 10 g in total (the sample purchases are subtracted in insertSamples)
    ...(name === SAMPLE_GOLD ? { unit: 'gram' as const, units: SAMPLE_GOLD_GRAMS, unitPrice: SAMPLE_GOLD_PRICE } : {}),
    sample: 1,
  }))
}

async function categoryMap() {
  const cats = await db.categories.toArray()
  return new Map(cats.map((c) => [`${c.type}:${c.name}`, c.id]))
}

function buildSampleAccounts(now = Date.now()): Omit<Account, 'id'>[] {
  return ACCOUNTS.map(([name, kind, color, openingBalance], order) => ({ name, kind, color, openingBalance, order, createdAt: now, sample: 1 }))
}

/** name, icon, color, target, deadline (months from now, null = none), start amount, monthly deposit, from account */
const GOALS: [string, string, string, number, number | null, number, number, string][] = [
  ['Trip to Japan', 'Airplane', '#4CC9F0', 25_000_000, 11, 4_000_000, 1_500_000, 'Jago'],
  ['New laptop', 'Monitor', '#A78BFA', 15_000_000, 5, 2_000_000, 1_000_000, 'BCA'],
  ['Wedding', 'Heart', '#F472B6', 60_000_000, null, 10_000_000, 500_000, 'Jago'],
]

/** Sample goals, each with a deposit on the 26th of the last three months. */
async function insertSampleGoals(accountIdByName: Map<string, number>, now = new Date()) {
  const existing = await db.goals.toArray()
  const order0 = existing.reduce((m, g) => Math.max(m, g.order + 1), 0)
  for (const [i, [name, icon, color, target, months, startAmount, monthly, from]] of GOALS.entries()) {
    if (existing.some((g) => g.name.toLowerCase() === name.toLowerCase())) continue
    const createdAt = new Date(now.getFullYear(), now.getMonth() - 3, 20).getTime()
    const goal: Omit<Goal, 'id'> = {
      name,
      icon,
      color,
      target,
      deadline: months == null ? null : endOfMonth(new Date(now.getFullYear(), now.getMonth() + months, 1)),
      startAmount,
      order: order0 + i,
      createdAt,
      sample: 1,
    }
    const goalId = (await db.goals.add(goal as Goal)) as number
    const txs: Omit<Transaction, 'id'>[] = []
    for (let m = 3; m >= 1; m--) {
      const date = new Date(now.getFullYear(), now.getMonth() - m, 26, 9, 15 + i).getTime()
      txs.push({
        amount: monthly,
        type: 'invest',
        date,
        merchant: name,
        note: '',
        categoryId: null,
        goalId,
        accountId: accountIdByName.get(from) ?? null,
        source: 'manual',
        createdAt: date,
        sample: 1,
      })
    }
    await db.transactions.bulkAdd(txs as Transaction[])
  }
}

// [name, amount, due day, expense category, paid from]
const BILLS: [string, number, number, string, string][] = [
  ['Rent', 1_500_000, 1, 'Home & Living', 'BCA'],
  ['BPJS Health', 150_000, 10, 'Health', 'BCA'],
  ['PLN Electricity', 350_000, 20, 'Bills & Utilities', 'BCA'],
  ['Netflix', 65_000, 23, 'Entertainment', 'Jago'],
  ['IndiHome Internet', 385_000, 25, 'Bills & Utilities', 'BCA'],
]

/** Sample monthly bills; the ones whose day has passed this month count as paid. */
async function insertSampleBills(accountIdByName: Map<string, number>, now = new Date()) {
  const cats = await categoryMap()
  const existing = await db.bills.toArray()
  const bills: Omit<Bill, 'id'>[] = BILLS.filter(([name]) => !existing.some((b) => b.name.toLowerCase() === name.toLowerCase())).map(
    ([name, amount, dueDay, cat, from]) => ({
      name,
      amount,
      dueDay,
      categoryId: cats.get(`expense:${cat}`) ?? null,
      accountId: accountIdByName.get(from) ?? null,
      paidThrough: initialPaidThrough(dueDay, now),
      active: true,
      createdAt: now.getTime(),
      sample: 1,
    }),
  )
  await db.bills.bulkAdd(bills as Bill[])
}

async function accountIdsByName() {
  return new Map((await db.accounts.toArray()).map((a) => [a.name, a.id]))
}

async function insertSamples() {
  const cats = await categoryMap()
  // reuse an account with the same name if the user already has one
  const existing = await db.accounts.toArray()
  const order0 = existing.reduce((m, a) => Math.max(m, a.order + 1), 0)
  const toAdd = buildSampleAccounts()
    .filter((a) => !existing.some((e) => e.name.toLowerCase() === a.name.toLowerCase()))
    .map((a, i) => ({ ...a, order: order0 + i }))
  await db.accounts.bulkAdd(toAdd)
  const accounts = await db.accounts.toArray()
  const accountIds = new Map(accounts.map((a) => [a.name, a.id]))
  await db.assets.bulkAdd(buildSampleAssets(cats))
  const assets = await db.assets.where('sample').equals(1).toArray()
  const assetIds = new Map(assets.map((a) => [a.name, a.id]))
  await db.transactions.bulkAdd(buildSampleTransactions(cats, assetIds, accountIds))
  // sample gold: 10 g in total, part of it from the sample purchases
  const gold = assets.find((a) => a.name === SAMPLE_GOLD)
  if (gold) {
    const txs = await db.transactions.where('assetId').equals(gold.id).toArray()
    await db.assets.update(gold.id, { units: SAMPLE_GOLD_GRAMS - lotGrams(gold.id, txs) })
    await syncUnitAsset(gold.id)
  }
  await insertSampleGoals(accountIds)
  await insertSampleBills(accountIds)
}

/** Dipanggil sekali saat aplikasi dibuka. */
export async function initDatabase() {
  await db.transaction('rw', [db.categories, db.transactions, db.assets, db.settings, db.accounts, db.goals, db.bills], async () => {
    if ((await db.categories.count()) === 0) {
      await db.categories.bulkAdd(defaultCategories())
    } else if ((await db.categories.where('type').equals('asset').count()) === 0) {
      // database lama (sebelum ada fitur aset)
      await db.categories.bulkAdd(DEFAULT_ASSET.map((c, i) => ({ ...c, order: i })))
    }
    const initialized = await getSetting('initialized', false)
    if (!initialized) {
      await insertSamples()
      await setSetting('initialized', true)
    } else if (await getSetting('rebuildSamples', false)) {
      // after an upgrade that changed the sample data's shape
      await insertSamples()
    } else if (await getSetting('addSampleGoals', false)) {
      // v5 added savings goals to the sample data
      await insertSampleGoals(await accountIdsByName())
    }
    if (initialized && (await getSetting('addSampleBills', false))) {
      // v7 added monthly bills to the sample data
      await insertSampleBills(await accountIdsByName())
    }
    await db.settings.delete('rebuildSamples')
    await db.settings.delete('addSampleGoals')
    await db.settings.delete('addSampleBills')
  })
}

export async function loadSampleData() {
  await clearSampleData()
  await db.transaction('rw', [db.categories, db.transactions, db.assets, db.accounts, db.goals, db.bills], insertSamples)
}

export async function clearSampleData(): Promise<number> {
  return db.transaction('rw', [db.transactions, db.assets, db.accounts, db.goals, db.bills], async () => {
    const n = await db.transactions.where('sample').equals(1).delete()
    await db.assets.where('sample').equals(1).delete()
    // sample bills you've paid yourself stay (as yours); the rest go
    const ownBills = new Set<number>()
    await db.transactions.filter((t) => t.billId != null).each((t) => ownBills.add(t.billId!))
    for (const b of await db.bills.where('sample').equals(1).toArray()) {
      if (ownBills.has(b.id)) await db.bills.update(b.id, { sample: 0 })
      else await db.bills.delete(b.id)
    }
    // sample goals you've deposited into yourself stay (as yours); the rest go
    const ownGoals = new Set<number>()
    await db.transactions.where('goalId').aboveOrEqual(0).each((t) => ownGoals.add(t.goalId!))
    for (const g of await db.goals.where('sample').equals(1).toArray()) {
      if (ownGoals.has(g.id)) await db.goals.update(g.id, { sample: 0, startAmount: 0 })
      else await db.goals.delete(g.id)
    }
    // sample accounts the user has started using become their own; the rest go
    const used = new Set<number>()
    await db.transactions.each((t) => {
      if (t.accountId != null) used.add(t.accountId)
      if (t.toAccountId != null) used.add(t.toAccountId)
    })
    for (const a of await db.accounts.where('sample').equals(1).toArray()) {
      if (used.has(a.id)) await db.accounts.update(a.id, { sample: 0, openingBalance: 0 })
      else await db.accounts.delete(a.id)
    }
    return n
  })
}
