import { MoneyRecive, MoneySend, Strongbox } from 'iconsax-react'
import type { ReactNode } from 'react'
import { formatPercent, formatRp } from '../../lib/format'
import { Ico } from '../../lib/icons'
import { pctChange, savingsRate, type Totals } from '../../lib/stats'
import { GlassCard } from '../ui/GlassCard'
import { RollingNumber } from '../ui/RollingNumber'
import { Delta } from './Delta'

/** Hero: liquid cash on hand (all time) + this period's income, expenses and savings. */
export function BalanceCard({ cash, curr, prev }: { cash: number; curr: Totals; prev: Totals }) {
  const rate = savingsRate(curr)
  const neg = cash < 0
  const abs = Math.abs(Math.round(cash)).toLocaleString('en-US')
  const netUp = curr.net >= 0
  const investShare = curr.income ? (curr.invested / curr.income) * 100 : null

  return (
    <GlassCard hero>
      <div className="flex items-start justify-between gap-3">
        <p className="text-[14px] font-medium text-ink-2">Cash balance</p>
        {rate !== null && (
          <span
            className={`num rounded-full px-2.5 py-1 text-[12px] font-semibold ${
              rate >= 0 ? 'bg-accent-ink text-on-accent' : 'bg-expense text-white'
            }`}
          >
            {rate >= 0 ? 'Saved' : 'Deficit'} {formatPercent(rate)}
          </span>
        )}
      </div>

      <p className="num mt-1.5 flex items-baseline gap-1.5 font-semibold tracking-[-0.02em] text-ink">
        <span className="text-[22px] text-ink-2">{neg ? '−Rp' : 'Rp'}</span>
        <RollingNumber className="text-[38px] leading-tight" text={abs} />
      </p>
      <p className="num mt-0.5 text-[13px] text-ink-2">
        <span className={`font-semibold ${netUp ? 'text-income-ink' : 'text-expense-ink'}`}>
          {netUp ? '+' : '−'}
          {formatRp(Math.abs(curr.net))}
        </span>{' '}
        net this period
      </p>

      <div className="mt-4 grid grid-cols-2 gap-2.5">
        <Pill
          label="Income"
          amount={curr.income}
          icon={<Ico icon={MoneyRecive} size={18} color="var(--income-ink)" />}
          delta={<Delta pct={pctChange(curr.income, prev.income)} />}
        />
        <Pill
          label="Expenses"
          amount={curr.expense}
          icon={<Ico icon={MoneySend} size={18} color="var(--expense-ink)" />}
          delta={<Delta pct={pctChange(curr.expense, prev.expense)} invert />}
        />
      </div>

      <div className="hero-tile mt-2.5 flex items-center gap-3 rounded-[20px] p-3">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-accent-ink/15">
          <Ico icon={Strongbox} size={19} color="var(--accent-ink)" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[13px] text-ink-2">Saved & invested</p>
          <p className="num truncate text-[15px] font-semibold text-ink">
            <RollingNumber text={`${curr.invested < 0 ? '−' : ''}${formatRp(Math.abs(curr.invested))}`} />
            {investShare !== null && curr.invested > 0 && (
              <span className="font-normal text-[12px] text-ink-3"> · {formatPercent(investShare)} of income</span>
            )}
          </p>
        </div>
      </div>
    </GlassCard>
  )
}

function Pill({ label, amount, icon, delta }: { label: string; amount: number; icon: ReactNode; delta: ReactNode }) {
  return (
    <div className="hero-tile rounded-[20px] p-3">
      <div className="flex items-center gap-2">
        {icon}
        <span className="text-[13px] text-ink-2">{label}</span>
      </div>
      <p className="num mt-2 truncate text-[16px] font-semibold text-ink">
        <RollingNumber text={formatRp(amount)} />
      </p>
      <div className="mt-0.5">{delta}</div>
    </div>
  )
}
