import type { Category, Transaction } from '../db/db'
import { formatRp, formatTime, relativeDay } from '../lib/format'
import { UNCATEGORIZED } from '../lib/icons'
import { CategoryBadge } from './ui/CategoryBadge'

const PREFIX: Record<Transaction['type'], string> = { income: '+', expense: '−', invest: '', withdraw: '+' }
const COLOR: Record<Transaction['type'], string> = {
  income: 'text-income-ink',
  expense: 'text-ink',
  invest: 'text-accent-ink',
  withdraw: 'text-accent-ink',
}

export function TxRow({ tx, category, onClick, showDay = true }: { tx: Transaction; category?: Category; onClick?: () => void; showDay?: boolean }) {
  const cat = category ?? UNCATEGORIZED
  const asset = tx.type === 'invest' || tx.type === 'withdraw'
  const title = asset ? `${tx.type === 'invest' ? 'Deposit' : 'Withdraw'} · ${tx.merchant}` : tx.merchant || cat.name
  return (
    <button type="button" onClick={onClick} className="flex min-h-[60px] w-full items-center gap-3 py-2 text-left">
      <CategoryBadge icon={cat.icon} color={cat.color} />
      <div className="min-w-0 flex-1">
        <p className="truncate text-[15px] font-medium text-ink">{title}</p>
        <p className="truncate text-[12px] text-ink-3">
          {showDay ? `${relativeDay(tx.date)}, ` : ''}
          {formatTime(tx.date)} · {asset ? `Investment · ${cat.name}` : cat.name}
        </p>
      </div>
      <span className={`num shrink-0 text-[15px] font-semibold ${COLOR[tx.type]}`}>
        {PREFIX[tx.type]}
        {formatRp(tx.amount)}
      </span>
    </button>
  )
}
