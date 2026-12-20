import { db, setSetting, type Asset, type Category, type Setting, type Transaction } from '../db/db'
import { blobToDataUrl, dataUrlToBlob, saveFile, todayStamp } from './files'

const TYPE_LABEL: Record<Transaction['type'], string> = {
  expense: 'Expense',
  income: 'Income',
  invest: 'Investment deposit',
  withdraw: 'Investment withdrawal',
}

const csvCell = (v: unknown) => {
  const s = v == null ? '' : String(v)
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

export async function exportCsv() {
  const [txs, cats, assets] = await Promise.all([db.transactions.orderBy('date').toArray(), db.categories.toArray(), db.assets.toArray()])
  const catName = new Map(cats.map((c) => [c.id, c.name]))
  const assetName = new Map(assets.map((a) => [a.id, a.name]))
  const pad = (n: number) => String(n).padStart(2, '0')
  const rows = [
    ['Date', 'Time', 'Type', 'Amount (IDR)', 'Category', 'Merchant', 'Note', 'Asset', 'Source'],
    ...txs.map((t) => {
      const d = new Date(t.date)
      return [
        `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`,
        `${pad(d.getHours())}:${pad(d.getMinutes())}`,
        TYPE_LABEL[t.type],
        t.type === 'expense' || t.type === 'invest' ? -t.amount : t.amount,
        t.categoryId != null ? (catName.get(t.categoryId) ?? '') : 'Uncategorized',
        t.merchant,
        t.note,
        t.assetId != null ? (assetName.get(t.assetId) ?? '') : '',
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
  settings: Setting[]
  transactions: (Omit<Transaction, 'photo'> & { photo?: string })[]
}

/** Full backup including receipt photos (as base64 data URLs). */
export async function exportBackup() {
  const [categories, assets, settings, txs] = await Promise.all([
    db.categories.toArray(),
    db.assets.toArray(),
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
    // the PIN is device-specific and never leaves the device
    settings: settings.filter((s) => s.key !== 'pinHash'),
    transactions,
  }
  await saveFile(new Blob([JSON.stringify(file)], { type: 'application/json' }), `arus-backup-${todayStamp()}.json`)
  await setSetting('lastBackupAt', Date.now())
  return txs.length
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
  await db.transaction('rw', [db.categories, db.assets, db.transactions, db.settings], async () => {
    const pin = await db.settings.get('pinHash')
    await Promise.all([db.categories.clear(), db.assets.clear(), db.transactions.clear(), db.settings.clear()])
    await db.categories.bulkAdd(data.categories)
    await db.assets.bulkAdd(data.assets ?? [])
    await db.transactions.bulkAdd(txs)
    await db.settings.bulkPut([...(data.settings ?? []).filter((s) => s.key !== 'pinHash'), { key: 'initialized', value: true }])
    if (pin) await db.settings.put(pin)
  })
  return txs.length
}
