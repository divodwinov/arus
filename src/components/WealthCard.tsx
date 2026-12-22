import { ArrowDown, ArrowUp, Bank, Card, Strongbox, TrendUp } from 'iconsax-react'
import { formatPercent } from '../lib/format'
import { Ico, type Icon } from '../lib/icons'
import { GlassCard } from './ui/GlassCard'
import { EyeButton, useMoney } from './ui/Hideable'
import { RollingNumber } from './ui/RollingNumber'

interface Part {
  key: string
  label: string
  value: number
  color: string
  icon: Icon
}

/** The Assets screen's headline: total wealth, how it's split, and how investments are doing. */
export function WealthCard({
  cash,
  goals,
  investValue,
  investCost,
  debts = 0,
  counts,
}: {
  cash: number
  goals: number
  investValue: number
  investCost: number
  /** still owed on debts; makes this net worth */
  debts?: number
  counts: { accounts: number; goals: number; assets: number }
}) {
  const money = useMoney()
  const total = cash + goals + investValue - debts
  const gain = investValue - investCost
  const up = gain >= 0
  const gainPct = investCost > 0 ? (Math.abs(gain) / investCost) * 100 : null
  const neg = total < 0 && !money.hidden
  const abs = Math.abs(Math.round(total)).toLocaleString('en-US')

  const parts: Part[] = [
    {
      key: 'invest',
      label: 'Investments',
      value: investValue,
      color: '#E9A83B',
      icon: TrendUp,
    },
    { key: 'goals', label: 'Savings goals', value: goals, color: '#34D399', icon: Strongbox },
    { key: 'cash', label: 'Bank & e-wallet', value: cash, color: '#22B5C9', icon: Bank },
  ]
  const shown = parts.filter((p) => p.value > 0).sort((a, b) => b.value - a.value)
  const positive = shown.reduce((n, p) => n + p.value, 0)

  return (
    <GlassCard hero>
      {/* Arus waves, as a quiet watermark */}
      <svg aria-hidden viewBox="0 0 120 80" className="pointer-events-none absolute -right-6 -bottom-3 -z-10 w-48 text-accent-ink opacity-[0.07]">
        {[18, 40, 62].map((y) => (
          <path key={y} d={`M6 ${y} C 24 ${y - 14}, 42 ${y - 14}, 60 ${y} S 96 ${y + 14}, 114 ${y}`} fill="none" stroke="currentColor" strokeWidth="9" strokeLinecap="round" />
        ))}
      </svg>

      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center">
          <p className="text-[14px] text-ink-2">{debts > 0 ? 'Net worth' : 'Total wealth'}</p>
          <EyeButton label={debts > 0 ? 'Net worth' : 'Total wealth'} />
        </div>
        {gainPct != null && (
          <span
            className={`num flex items-center gap-1 rounded-full px-2.5 py-1 text-[12px] font-bold ${
              up ? 'bg-income/14 text-income-ink' : 'bg-expense/14 text-expense-ink'
            }`}
          >
            <Ico icon={up ? ArrowUp : ArrowDown} size={13} variant="Linear" color="currentColor" />
            {formatPercent(gainPct, 1)} on investments
          </span>
        )}
      </div>

      <p className="num mt-1.5 flex items-baseline gap-1.5 font-bold tracking-[-0.02em] text-ink">
        <span className="text-[22px] font-normal text-ink-2">{neg ? '−Rp' : 'Rp'}</span>
        <RollingNumber className="text-[40px] leading-tight" text={money.mask(abs)} />
      </p>
      <p className="mt-0.5 text-[13px] text-ink-3">
        {counts.accounts} account{counts.accounts === 1 ? '' : 's'} · {counts.goals} goal{counts.goals === 1 ? '' : 's'} · {counts.assets} investment
        {counts.assets === 1 ? '' : 's'}
      </p>

      {positive > 0 && (
        <div className="mt-4 flex h-2.5 gap-[3px] overflow-hidden rounded-full" role="img" aria-label="How your wealth is split">
          {shown.map((p) => (
            <div key={p.key} className="h-full rounded-full" style={{ width: `${(p.value / positive) * 100}%`, background: p.color, minWidth: 6 }} />
          ))}
        </div>
      )}

      <div className="hero-tile mt-3.5 divide-y divide-hairline rounded-[14px] px-3.5">
        {(shown.length ? shown : parts).map((p) => (
          <div key={p.key} className="flex min-h-[56px] items-center gap-3 py-2">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full" style={{ background: `${p.color}24` }}>
              <Ico icon={p.icon} size={19} color={p.color} variant="Bold" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[14px] font-medium text-ink">{p.label}</span>
              <span className="num block truncate text-[12px] text-ink-3">
                {positive > 0 && p.value > 0 ? `${formatPercent((p.value / positive) * 100)} of total` : '—'}
              </span>
            </span>
            <span className="shrink-0 text-right">
              <span className="num block text-[15px] font-bold text-ink">
                <RollingNumber text={money.rp(p.value)} />
              </span>
            </span>
          </div>
        ))}
        {debts > 0 && (
          <div className="flex min-h-[56px] items-center gap-3 py-2">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-expense/14">
              <Ico icon={Card} size={19} color="#FF7A85" variant="Bold" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[14px] font-medium text-ink">Debts</span>
              <span className="num block truncate text-[12px] text-ink-3">
                {positive > 0 ? `${formatPercent((debts / positive) * 100)} of assets` : 'still to pay'}
              </span>
            </span>
            <span className="num shrink-0 text-[15px] font-bold text-expense-ink">
              <RollingNumber text={money.hidden ? money.rp(debts) : `−${money.rp(debts)}`} />
            </span>
          </div>
        )}
      </div>
    </GlassCard>
  )
}
