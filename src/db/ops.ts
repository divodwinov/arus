import { totalGrams } from '../lib/gold'
import { debtProgress } from '../lib/debts'
import { db, type Account, type Asset, type Bill, type Category, type Debt, type Goal, type Transaction } from './db'

/** How a transaction changes its asset's value: deposits add, withdrawals subtract. */
function assetDelta(t: Pick<Transaction, 'type' | 'amount'>): number {
  if (t.type === 'invest') return t.amount
  if (t.type === 'withdraw') return -t.amount
  return 0
}

async function applyToAsset(assetId: number | null | undefined, delta: number) {
  if (!assetId || !delta) return
  await db.assets
    .where('id')
    .equals(assetId)
    .modify((a) => {
      a.value += delta
      a.invested += delta
      a.updatedAt = Date.now()
    })
}

/** Gold tracked by gram: value = grams (before Arus + bought − sold) × price per gram. */
export async function syncUnitAsset(assetId: number | null | undefined) {
  if (!assetId) return
  const a = await db.assets.get(assetId)
  if (a?.unit !== 'gram') return
  const txs = await db.transactions.where('assetId').equals(assetId).toArray()
  await db.assets.update(assetId, { value: Math.round(totalGrams(a, txs) * (a.unitPrice ?? 0)) })
}

export type TxInput = Omit<Transaction, 'id'> & { id?: number }

/** Create or update a transaction; keeps linked asset values in sync. */
export function saveTransaction(input: TxInput): Promise<number> {
  return db.transaction('rw', db.transactions, db.assets, db.bills, async () => {
    let oldAsset: number | null | undefined
    if (input.id != null) {
      const old = await db.transactions.get(input.id)
      if (old) await applyToAsset(old.assetId, -assetDelta(old))
      oldAsset = old?.assetId
      // putting back a deleted bill payment (Undo) marks that month paid again
      if (!old && input.billId != null) await db.bills.where('id').equals(input.billId).modify((b) => void (b.paidThrough += 1))
    }
    const row = { ...input }
    if (row.type !== 'invest' && row.type !== 'withdraw') {
      row.assetId = undefined
      row.goalId = undefined
    }
    if (row.goalId != null) row.assetId = undefined
    if (row.assetId == null || !row.units) delete row.units
    if (row.type !== 'transfer') row.toAccountId = undefined
    else row.categoryId = null
    const id = (await db.transactions.put(row as Transaction)) as number
    await applyToAsset(row.assetId, assetDelta(row))
    await syncUnitAsset(row.assetId)
    if (oldAsset !== row.assetId) await syncUnitAsset(oldAsset)
    return id
  })
}

/** Delete a transaction and undo its effect on an asset. Returns the deleted row (for Undo). */
export function deleteTransaction(id: number): Promise<Transaction | undefined> {
  return db.transaction('rw', db.transactions, db.assets, db.bills, async () => {
    const old = await db.transactions.get(id)
    if (!old) return undefined
    await applyToAsset(old.assetId, -assetDelta(old))
    await db.transactions.delete(id)
    // deleting a bill payment makes that month unpaid again
    if (old.billId != null) await db.bills.where('id').equals(old.billId).modify((b) => void (b.paidThrough -= 1))
    await syncUnitAsset(old.assetId)
    return old
  })
}

export async function saveCategory(input: Omit<Category, 'id' | 'order'> & { id?: number; order?: number }): Promise<number> {
  if (input.id != null) {
    await db.categories.update(input.id, input)
    return input.id
  }
  const last = await db.categories.where('type').equals(input.type).toArray()
  const order = last.reduce((m, c) => Math.max(m, c.order), -1) + 1
  return (await db.categories.add({ ...input, order } as Category)) as number
}

/** Delete a category: its transactions and assets become "Uncategorized" and are kept. */
export function deleteCategory(id: number) {
  return db.transaction('rw', db.categories, db.transactions, db.assets, async () => {
    await db.transactions.where('categoryId').equals(id).modify({ categoryId: null })
    await db.assets.where('categoryId').equals(id).modify({ categoryId: null })
    await db.categories.delete(id)
  })
}

export function reorderCategories(ids: number[]) {
  return db.transaction('rw', db.categories, async () => {
    await Promise.all(ids.map((id, order) => db.categories.update(id, { order })))
  })
}

export async function saveAsset(input: Omit<Asset, 'id'> & { id?: number }): Promise<number> {
  return db.transaction('rw', db.assets, db.transactions, async () => {
    let id: number
    if (input.id != null) {
      await db.assets.update(input.id, input)
      id = input.id
    } else id = (await db.assets.add(input as Asset)) as number
    await syncUnitAsset(id)
    return id
  })
}

/** Delete an asset; its deposit/withdraw transactions are kept but unlinked. */
export function deleteAsset(id: number) {
  return db.transaction('rw', db.assets, db.transactions, async () => {
    await db.transactions.where('assetId').equals(id).modify({ assetId: null })
    await db.assets.delete(id)
  })
}

export async function saveAccount(input: Omit<Account, 'id' | 'order' | 'createdAt'> & { id?: number }): Promise<number> {
  if (input.id != null) {
    await db.accounts.update(input.id, input)
    return input.id
  }
  const last = await db.accounts.toArray()
  const order = last.reduce((m, a) => Math.max(m, a.order), -1) + 1
  return (await db.accounts.add({ ...input, order, createdAt: Date.now() } as Account)) as number
}

/** Delete an account; its transactions are kept but no longer linked to an account. */
export function deleteAccount(id: number) {
  return db.transaction('rw', db.accounts, db.transactions, async () => {
    await db.transactions.where('accountId').equals(id).modify({ accountId: null })
    await db.transactions.where('toAccountId').equals(id).modify({ toAccountId: null })
    await db.accounts.delete(id)
  })
}

/** Link every transaction that has no account to `accountId`. Returns how many were moved. */
export function assignUnlinked(accountId: number): Promise<number> {
  return db.transaction('rw', db.transactions, async () =>
    db.transactions
      .filter((t) => t.accountId == null)
      .modify((t) => {
        t.accountId = accountId
      }),
  )
}

export async function saveGoal(input: Omit<Goal, 'id' | 'order' | 'createdAt'> & { id?: number }): Promise<number> {
  if (input.id != null) {
    await db.goals.update(input.id, input)
    return input.id
  }
  const all = await db.goals.toArray()
  const order = all.reduce((m, g) => Math.max(m, g.order), -1) + 1
  return (await db.goals.add({ ...input, order, createdAt: Date.now() } as Goal)) as number
}

/** Delete a goal and its deposits/withdrawals, so the money goes back to the accounts it came from. */
export function deleteGoal(id: number) {
  return db.transaction('rw', db.goals, db.transactions, async () => {
    await db.transactions.where('goalId').equals(id).delete()
    await db.goals.delete(id)
  })
}

export function deleteAllTransactions() {
  return db.transactions.clear()
}

export async function saveBill(input: Omit<Bill, 'id' | 'createdAt'> & { id?: number }): Promise<number> {
  if (input.id != null) {
    await db.bills.update(input.id, input)
    return input.id
  }
  return (await db.bills.add({ ...input, createdAt: Date.now() } as Bill)) as number
}

/** The bill goes; payments already recorded stay as ordinary expenses. */
export function deleteBill(id: number) {
  return db.bills.delete(id)
}

/**
 * Record a bill as paid: an expense in its category from its account, and the bill moves on
 * to next month. Pays the oldest unpaid month first. Returns what's needed to undo it.
 */
export async function payBill(bill: Bill, accountId = bill.accountId, now = Date.now()) {
  return db.transaction('rw', [db.bills, db.transactions, db.assets, db.debts], async () => {
    const txId = await saveTransaction({
      amount: bill.amount,
      type: 'expense',
      date: now,
      merchant: bill.name,
      note: '',
      categoryId: bill.categoryId,
      accountId,
      billId: bill.id,
      debtId: bill.debtId ?? undefined,
      source: 'manual',
      createdAt: now,
    })
    await db.bills.update(bill.id, { paidThrough: bill.paidThrough + 1 })
    // the last instalment: stop reminding
    const debt = bill.debtId != null ? await db.debts.get(bill.debtId) : undefined
    const paused = !!debt && debtProgress(debt, await db.transactions.toArray()).done
    if (paused) await db.bills.update(bill.id, { active: false })
    return { txId, paidThrough: bill.paidThrough, paused }
  })
}

export function undoPayBill(billId: number, undo: { txId: number; paidThrough: number; paused?: boolean }) {
  return db.transaction('rw', db.bills, db.transactions, db.assets, async () => {
    // deleteTransaction already moves the bill back a month; set it exactly in case it was edited since
    await deleteTransaction(undo.txId)
    await db.bills.update(billId, undo.paused ? { paidThrough: undo.paidThrough, active: true } : { paidThrough: undo.paidThrough })
  })
}

export async function saveDebt(input: Omit<Debt, 'id' | 'order' | 'createdAt'> & { id?: number }): Promise<number> {
  if (input.id != null) {
    await db.debts.update(input.id, input)
    return input.id
  }
  const all = await db.debts.toArray()
  const order = all.reduce((m, d) => Math.max(m, d.order), -1) + 1
  return (await db.debts.add({ ...input, order, createdAt: Date.now() } as Debt)) as number
}

/** The debt goes; its payments stay as ordinary expenses and its instalment bill is removed. */
export function deleteDebt(id: number) {
  return db.transaction('rw', db.debts, db.bills, db.transactions, async () => {
    await db.transactions.filter((t) => t.debtId === id).modify({ debtId: undefined })
    await db.bills.filter((b) => b.debtId === id).delete()
    await db.debts.delete(id)
  })
}
