import type { Account, Category, Transaction } from '../db/db'
import { formatTime, relativeDay } from '../lib/format'
import { UNCATEGORIZED } from '../lib/icons'
import { useGoalMap } from '../hooks/data'
import { formatGrams } from '../lib/gold'
import { CategoryBadge } from './ui/CategoryBadge'
import { useMoney } from './ui/Hideable'

const PREFIX: Record<Transaction['type'], string> = { income: '+', expense: '−', invest: '', withdraw: '+', transfer: '' }
const COLOR: Record<Transaction['type'], string> = {
  income: 'text-income-ink',
  expense: 'text-ink',
  invest: 'text-accent-ink',
  withdraw: 'text-accent-ink',
  transfer: 'text-ink-2',
}

const TRANSFER_CAT = { icon: 'ArrowSwapHorizontal', color: '#22B5C9', name: 'Transfer' }

export function TxRow({
  tx,
  category,
  accounts,
  onClick,
  showDay = true,
}: {
  tx: Transaction
  category?: Category
  accounts?: Map<number, Account>
  onClick?: () => void
  showDay?: boolean
}) {
  const money = useMoney()
  const goals = useGoalMap()
  const goal = tx.goalId != null ? goals.get(tx.goalId) : undefined
  const transfer = tx.type === 'transfer'
  const cat = transfer ? TRANSFER_CAT : goal ? { name: goal.name, icon: goal.icon, color: goal.color } : (category ?? UNCATEGORIZED)
  const asset = tx.type === 'invest' || tx.type === 'withdraw'
  const acc = (id: number | null | undefined) => (id != null ? accounts?.get(id)?.name : undefined)
  const title = transfer
    ? `${acc(tx.accountId) ?? '?'} → ${acc(tx.toAccountId) ?? '?'}`
    : asset
      ? `${tx.type === 'invest' ? 'Deposit' : 'Withdraw'} · ${tx.merchant}`
      : tx.merchant || cat.name
  const detail = transfer ? 'Transfer' + (tx.note ? ` · ${tx.note}` : '') : tx.goalId != null ? 'Savings goal' : asset ? `Investment · ${cat.name}${tx.units && !money.hidden ? ` · ${formatGrams(tx.units)}` : ''}` : cat.name
  const accountName = transfer ? undefined : acc(tx.accountId)
  return (
    <button type="button" onClick={onClick} className="flex min-h-[60px] w-full items-center gap-3 py-2 text-left">
      <CategoryBadge icon={cat.icon} color={cat.color} />
      <div className="min-w-0 flex-1">
        <p className="truncate text-[15px] font-medium text-ink">{title}</p>
        <p className="truncate text-[12px] text-ink-3">
          {showDay ? `${relativeDay(tx.date)}, ` : ''}
          {formatTime(tx.date)} · {detail}
          {accountName ? ` · ${accountName}` : ''}
        </p>
      </div>
      <span className={`num shrink-0 text-[15px] font-bold ${COLOR[tx.type]}`}>
        {money.hidden ? '' : PREFIX[tx.type]}
        {money.rp(tx.amount)}
      </span>
    </button>
  )
}
