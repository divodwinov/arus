/** Assets tracked by weight (gold in grams). Pure and testable. */
import type { Asset, Transaction } from '../db/db'

type UnitTx = Pick<Transaction, 'id' | 'type' | 'amount' | 'date' | 'units' | 'assetId'>

export interface Lot {
  tx: UnitTx
  grams: number
  /** what was paid (buy) or received (sell) per gram */
  pricePerGram: number
  /** buy lots: today's value and gain at the current price */
  valueNow: number
  gain: number
  gainPct: number
}

export interface Holdings {
  grams: number
  /** reference price per gram (set by hand) */
  price: number
  value: number
  cost: number
  /** cost ÷ grams */
  avgCost: number
  gain: number
  gainPct: number | null
  /** buys and sells that recorded grams, newest first */
  lots: Lot[]
  /** grams held before Arus / not recorded on a transaction */
  openingGrams: number
}

export const isByGram = (a: Pick<Asset, 'unit'> | undefined | null) => a?.unit === 'gram'

/** Net grams recorded on the asset's transactions (buys − sells). */
export function lotGrams(assetId: number, txs: UnitTx[]): number {
  let g = 0
  for (const t of txs) {
    if (t.assetId !== assetId || !t.units) continue
    if (t.type === 'invest') g += t.units
    else if (t.type === 'withdraw') g -= t.units
  }
  return g
}

/** Total grams: held before Arus + bought − sold. */
export function totalGrams(asset: Pick<Asset, 'id' | 'units'>, txs: UnitTx[]): number {
  return round3((asset.units ?? 0) + lotGrams(asset.id, txs))
}

export const round3 = (n: number) => Math.round(n * 1000) / 1000

export function holdings(asset: Asset, txs: UnitTx[]): Holdings {
  const grams = totalGrams(asset, txs)
  const price = asset.unitPrice ?? 0
  const value = Math.round(grams * price)
  const cost = asset.invested
  const gain = value - cost
  const lots = txs
    .filter((t) => t.assetId === asset.id && t.units && (t.type === 'invest' || t.type === 'withdraw'))
    .sort((a, b) => b.date - a.date)
    .map((t) => {
      const grams = t.units!
      const valueNow = Math.round(grams * price)
      const gain = t.type === 'invest' ? valueNow - t.amount : 0
      return { tx: t, grams, pricePerGram: Math.round(t.amount / grams), valueNow, gain, gainPct: t.type === 'invest' && t.amount ? (gain / t.amount) * 100 : 0 }
    })
  return {
    grams,
    price,
    value,
    cost,
    avgCost: grams > 0 ? Math.round(cost / grams) : 0,
    gain,
    gainPct: cost ? (gain / cost) * 100 : null,
    lots,
    openingGrams: asset.units ?? 0,
  }
}

/** "1.5 g", "10 g", "0.25 g" */
export function formatGrams(g: number): string {
  return `${new Intl.NumberFormat('en-US', { maximumFractionDigits: 3 }).format(g)} g`
}

/** Read "1,5" or "2.25" typed in a grams field. */
export function parseGrams(s: string): number {
  const n = Number(s.replace(',', '.').replace(/[^\d.]/g, ''))
  return Number.isFinite(n) && n > 0 ? round3(n) : 0
}
