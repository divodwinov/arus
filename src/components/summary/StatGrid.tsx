import { Calendar, PercentageCircle, ReceiptItem, TrendUp } from 'iconsax-react'
import type { Transaction } from '../../db/db'
import { formatPercent } from '../../lib/format'
import { Ico, type Icon } from '../../lib/icons'
import { EyeButton, Hideable, useMoney } from '../ui/Hideable'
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
      <Hideable id="avg-spend">
        <Stat icon={Calendar} label="Avg. spend per day" amount={avgDaily} />
      </Hideable>
      <Stat icon={ReceiptItem} label="Transactions" value={count.toLocaleString('en-US')} />
      <Hideable id="largest-expense">
        <Stat icon={TrendUp} label="Largest expense" amount={largest?.amount} value="—" sub={largest?.merchant} />
      </Hideable>
      <Stat
        icon={PercentageCircle}
        label="Savings rate"
        value={savings === null ? '—' : `${savings < 0 ? '−' : ''}${formatPercent(savings)}`}
        sub={savings === null ? 'No income yet' : savings >= 20 ? 'Healthy' : savings >= 0 ? 'Room to improve' : 'Spending > income'}
      />
    </div>
  )
}

/** `amount` is money and can be hidden; `value` is plain text (or the fallback without an amount). */
function Stat({ icon, label, value = '', amount, sub }: { icon: Icon; label: string; value?: string; amount?: number; sub?: string }) {
  const money = useMoney()
  return (
    <div className="glass rounded-[16px] p-4">
      <div className="flex items-start gap-2 text-ink-2">
        <Ico icon={icon} size={18} color="var(--accent-ink)" className="-mt-px shrink-0" />
        <span className="line-clamp-2 min-h-[30px] flex-1 text-[12px] leading-[15px]">{label}</span>
        {amount != null && <EyeButton label={label} className="-mt-3.5! -mr-3!" />}
      </div>
      <p className="num mt-2.5 truncate text-[19px] font-bold tracking-[-0.01em] text-ink">
        <RollingNumber text={amount != null ? money.rpShort(amount) : value} />
      </p>
      {sub && <p className="mt-0.5 truncate text-[12px] text-ink-3">{sub}</p>}
    </div>
  )
}
