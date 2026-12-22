import { db, setSetting, type Account, type Asset, type Bill, type Category, type Debt, type Goal, type Setting, type Transaction } from '../db/db'
import { blobToDataUrl, dataUrlToBlob, saveFile, todayStamp } from './files'

const TYPE_LABEL: Record<Transaction['type'], string> = {
  expense: 'Expense',
  income: 'Income',
  invest: 'Deposit',
  withdraw: 'Withdrawal',
  transfer: 'Transfer',
}

const csvCell = (v: unknown) => {
  const s = v == null ? '' : String(v)
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

export async function exportCsv() {
  const [txs, cats, assets, accounts, goals] = await Promise.all([
    db.transactions.orderBy('date').toArray(),
    db.categories.toArray(),
    db.assets.toArray(),
    db.accounts.toArray(),
    db.goals.toArray(),
  ])
  const goalName = new Map(goals.map((g) => [g.id, g.name]))
  const accName = new Map(accounts.map((a) => [a.id, a.name]))
  const acc = (id: number | null | undefined) => (id != null ? (accName.get(id) ?? '') : '')
  const catName = new Map(cats.map((c) => [c.id, c.name]))
  const assetName = new Map(assets.map((a) => [a.id, a.name]))
  const pad = (n: number) => String(n).padStart(2, '0')
  const rows = [
    ['Date', 'Time', 'Type', 'Amount (IDR)', 'Category', 'Merchant', 'Note', 'Account', 'To account', 'Asset', 'Grams', 'Savings goal', 'Source'],
    ...txs.map((t) => {
      const d = new Date(t.date)
      return [
        `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`,
        `${pad(d.getHours())}:${pad(d.getMinutes())}`,
        TYPE_LABEL[t.type],
        t.type === 'expense' || t.type === 'invest' ? -t.amount : t.amount,
        t.type === 'transfer' || t.goalId != null ? '' : t.categoryId != null ? (catName.get(t.categoryId) ?? '') : 'Uncategorized',
        t.merchant,
        t.note,
        acc(t.accountId),
        t.type === 'transfer' ? acc(t.toAccountId) : '',
        t.assetId != null ? (assetName.get(t.assetId) ?? '') : '',
        t.units ?? '',
        t.goalId != null ? (goalName.get(t.goalId) ?? '') : '',
        t.source,
      ]
    }),
  ]
  // BOM so Excel opens UTF-8 correctly
  const csv = '﻿' + rows.map((r) => r.map(csvCell).join(',')).join('\r\n')
  await saveFile(new Blob([csv], { type: 'text/csv;charset=utf-8' }), `arus-transactions-${todayStamp()}.csv`)
  return txs.length
}

interface BackupFile {
  app: 'arus'
  format: 1
  exportedAt: string
  categories: Category[]
  assets: Asset[]
  /** since Arus 1.1 — older backups have a single 'openingCash' setting instead */
  accounts?: Account[]
  /** since Arus 1.5 */
  goals?: Goal[]
  /** since Arus 1.2 (App Store numbering) */
  bills?: Bill[]
  debts?: Debt[]
  settings: Setting[]
  transactions: (Omit<Transaction, 'photo'> & { photo?: string })[]
}

/** Full backup including receipt photos (as base64 data URLs), as JSON text. */
export async function buildBackup(): Promise<{ json: string; count: number }> {
  const [categories, assets, accounts, goals, bills, debts, settings, txs] = await Promise.all([
    db.categories.toArray(),
    db.assets.toArray(),
    db.accounts.toArray(),
    db.goals.toArray(),
    db.bills.toArray(),
    db.debts.toArray(),
    db.settings.toArray(),
    db.transactions.toArray(),
  ])
  const transactions = await Promise.all(txs.map(async (t) => ({ ...t, photo: t.photo ? await blobToDataUrl(t.photo) : undefined })))
  const file: BackupFile = {
    app: 'arus',
    format: 1,
    exportedAt: new Date().toISOString(),
    categories,
    assets,
    accounts,
    goals,
    bills,
    debts,
    // the PIN is device-specific and never leaves the device
    settings: settings.filter((s) => s.key !== 'pinHash'),
    transactions,
  }
  return { json: JSON.stringify(file), count: txs.length }
}

/** Save the backup as a file (share sheet on iPhone). */
export async function exportBackup() {
  const { json, count } = await buildBackup()
  await saveFile(new Blob([json], { type: 'application/json' }), `arus-backup-${todayStamp()}.json`)
  await setSetting('lastBackupAt', Date.now())
  return count
}

export function parseBackup(text: string): BackupFile {
  const data = JSON.parse(text) as BackupFile
  if (data?.app !== 'arus' || !Array.isArray(data.transactions) || !Array.isArray(data.categories)) {
    throw new Error('This file is not an Arus backup.')
  }
  return data
}

export async function readBackup(file: File): Promise<BackupFile> {
  const data = JSON.parse(await file.text()) as BackupFile
  if (data?.app !== 'arus' || !Array.isArray(data.transactions) || !Array.isArray(data.categories)) {
    throw new Error('This file is not an Arus backup.')
  }
  return data
}

/** Replace everything on this device with the backup's contents. */
export async function restoreBackup(data: BackupFile) {
  const txs = await Promise.all(
    data.transactions.map(async (t) => ({ ...t, photo: t.photo ? await dataUrlToBlob(t.photo) : undefined }) as Transaction),
  )
  // an older backup's single starting cash becomes a Cash account
  const settings = (data.settings ?? []).filter((s) => s.key !== 'pinHash' && s.key !== 'openingCash')
  const opening = Number(data.settings?.find((s) => s.key === 'openingCash')?.value ?? 0) || 0
  const accounts: Account[] =
    data.accounts ??
    (opening ? [{ id: 1, name: 'Cash', kind: 'cash', color: '#2BB673', openingBalance: opening, order: 0, createdAt: Date.now() }] : [])
  await db.transaction('rw', [db.categories, db.assets, db.accounts, db.goals, db.bills, db.debts, db.transactions, db.settings], async () => {
    const pin = await db.settings.get('pinHash')
    await Promise.all([db.categories.clear(), db.assets.clear(), db.accounts.clear(), db.goals.clear(), db.bills.clear(), db.debts.clear(), db.transactions.clear(), db.settings.clear()])
    await db.categories.bulkAdd(data.categories)
    await db.assets.bulkAdd(data.assets ?? [])
    await db.accounts.bulkAdd(accounts)
    await db.goals.bulkAdd(data.goals ?? [])
    await db.bills.bulkAdd(data.bills ?? [])
    await db.debts.bulkAdd(data.debts ?? [])
    await db.transactions.bulkAdd(txs)
    await db.settings.bulkPut([...settings, { key: 'initialized', value: true }])
    if (pin) await db.settings.put(pin)
  })
  return txs.length
}
