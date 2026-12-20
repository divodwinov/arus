import { Calendar, PercentageCircle, ReceiptItem, TrendUp } from 'iconsax-react'
import type { Transaction } from '../../db/db'
import { formatPercent, formatRpShort } from '../../lib/format'
import { Ico, type Icon } from '../../lib/icons'
import { RollingNumber } from '../ui/RollingNumber'

interface Props {
  avgDaily: number
  count: number
  largest?: Transaction
  savings: number | null
}

export function StatGrid({ avgDaily, count, largest, savings }: Props) {
  return (
    <div className="grid grid-cols-2 gap-2.5">
      <Stat icon={Calendar} label="Avg. spend per day" value={formatRpShort(avgDaily)} />
      <Stat icon={ReceiptItem} label="Transactions" value={count.toLocaleString('en-US')} />
      <Stat
        icon={TrendUp}
        label="Largest expense"
        value={largest ? formatRpShort(largest.amount) : '—'}
        sub={largest?.merchant}
      />
      <Stat
        icon={PercentageCircle}
        label="Savings rate"
        value={savings === null ? '—' : `${savings < 0 ? '−' : ''}${formatPercent(savings)}`}
        sub={savings === null ? 'No income yet' : savings >= 20 ? 'Healthy' : savings >= 0 ? 'Room to improve' : 'Spending > income'}
      />
    </div>
  )
}

function Stat({ icon, label, value, sub }: { icon: Icon; label: string; value: string; sub?: string }) {
  return (
    <div className="glass rounded-[24px] p-4">
      <div className="flex items-start gap-2 text-ink-2">
        <Ico icon={icon} size={18} color="var(--accent-ink)" className="-mt-px shrink-0" />
        <span className="line-clamp-2 min-h-[30px] text-[12px] leading-[15px]">{label}</span>
      </div>
      <p className="num mt-2.5 truncate text-[19px] font-semibold tracking-[-0.01em] text-ink">
        <RollingNumber text={value} />
      </p>
      {sub && <p className="mt-0.5 truncate text-[12px] text-ink-3">{sub}</p>}
    </div>
  )
}
