import type { Account, AccountKind, Transaction } from '../db/db'

export interface Balances {
  /** current balance per account id */
  byAccount: Map<number, number>
  /** net money of transactions that aren't linked to any account ("not in an account") */
  unlinked: number
  unlinkedCount: number
  /** all liquid money: every account + unlinked */
  total: number
}

/**
 * How a transaction moves money in and out of accounts.
 * income / withdraw → into `accountId`; expense / invest → out of `accountId`;
 * transfer → out of `accountId`, into `toAccountId`.
 */
export function computeBalances(accounts: Pick<Account, 'id' | 'openingBalance'>[], txs: Transaction[]): Balances {
  const byAccount = new Map<number, number>(accounts.map((a) => [a.id, a.openingBalance || 0]))
  let unlinked = 0
  let unlinkedCount = 0
  const move = (id: number | null | undefined, delta: number) => {
    if (id != null && byAccount.has(id)) byAccount.set(id, byAccount.get(id)! + delta)
    else {
      unlinked += delta
      unlinkedCount++
    }
  }
  for (const t of txs) {
    switch (t.type) {
      case 'income':
      case 'withdraw':
        move(t.accountId, t.amount)
        break
      case 'expense':
      case 'invest':
        move(t.accountId, -t.amount)
        break
      case 'transfer':
        // a half-linked transfer only touches the side that exists
        if (t.accountId != null && byAccount.has(t.accountId)) byAccount.set(t.accountId, byAccount.get(t.accountId)! - t.amount)
        if (t.toAccountId != null && byAccount.has(t.toAccountId)) byAccount.set(t.toAccountId, byAccount.get(t.toAccountId)! + t.amount)
        break
    }
  }
  let total = unlinked
  for (const v of byAccount.values()) total += v
  return { byAccount, unlinked, unlinkedCount, total }
}

export const KIND_LABEL: Record<AccountKind, string> = { bank: 'Bank', ewallet: 'E-wallet', cash: 'Cash' }
/** iconsax names (see lib/icons) */
export const KIND_ICON: Record<AccountKind, string> = { bank: 'Bank', ewallet: 'EmptyWallet', cash: 'Moneys' }

export const ACCOUNT_COLORS = ['#1F6FD1', '#00A5CF', '#F2A20C', '#7C5CE0', '#E0457B', '#2BB673', '#FF7A45', '#64748B']

/** Guess the account from text, e.g. "QRIS · GoPay" or "BCA mobile" → the account whose name appears as a word. */
export function matchAccount<T extends Pick<Account, 'id' | 'name'>>(text: string, accounts: T[]): T | undefined {
  const hay = ` ${text.toLowerCase().replace(/[^a-z0-9]+/g, ' ')} `
  return [...accounts]
    .sort((a, b) => b.name.length - a.name.length)
    .find((a) => {
      const needle = a.name.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
      return needle.length >= 2 && hay.includes(` ${needle} `)
    })
}
