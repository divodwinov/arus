import { ArrowDown, ArrowUp, Bank, Strongbox, TrendUp } from 'iconsax-react'
import { formatPercent, formatRp, formatRpShort } from '../lib/format'
import { Ico, type Icon } from '../lib/icons'
import { GlassCard } from './ui/GlassCard'
import { RollingNumber } from './ui/RollingNumber'

interface Part {
  key: string
  label: string
  value: number
  color: string
  icon: Icon
  note?: React.ReactNode
}

/** The Assets screen's headline: total wealth, how it's split, and how investments are doing. */
export function WealthCard({
  cash,
  goals,
  investValue,
  investCost,
  counts,
}: {
  cash: number
  goals: number
  investValue: number
  investCost: number
  counts: { accounts: number; goals: number; assets: number }
}) {
  const total = cash + goals + investValue
  const gain = investValue - investCost
  const up = gain >= 0
  const gainPct = investCost > 0 ? (Math.abs(gain) / investCost) * 100 : null
  const neg = total < 0
  const abs = Math.abs(Math.round(total)).toLocaleString('en-US')

  const parts: Part[] = [
    {
      key: 'invest',
      label: 'Investments',
      value: investValue,
      color: '#F6C453',
      icon: TrendUp,
      note:
        gainPct != null ? (
          <span className={up ? 'text-income-ink' : 'text-expense-ink'}>
            {up ? '+' : '−'}
            {formatRpShort(Math.abs(gain))} vs cost
          </span>
        ) : undefined,
    },
    { key: 'goals', label: 'Savings goals', value: goals, color: '#5BE3A8', icon: Strongbox },
    { key: 'cash', label: 'Bank & e-wallet', value: cash, color: '#7FD8E6', icon: Bank },
  ]
  const shown = parts.filter((p) => p.value > 0).sort((a, b) => b.value - a.value)
  const positive = shown.reduce((n, p) => n + p.value, 0)

  return (
    <GlassCard hero className="wealth">
      {/* Arus waves, as a quiet watermark */}
      <svg aria-hidden viewBox="0 0 120 80" className="pointer-events-none absolute -right-6 -bottom-3 -z-10 w-48 opacity-[0.09]">
        {[18, 40, 62].map((y) => (
          <path key={y} d={`M6 ${y} C 24 ${y - 14}, 42 ${y - 14}, 60 ${y} S 96 ${y + 14}, 114 ${y}`} fill="none" stroke="#fff" strokeWidth="9" strokeLinecap="round" />
        ))}
      </svg>

      <div className="flex items-start justify-between gap-3">
        <p className="text-[14px] text-ink-2">Total wealth</p>
        {gainPct != null && (
          <span
            className={`num flex items-center gap-1 rounded-full px-2.5 py-1 text-[12px] font-bold ${
              up ? 'bg-[#5BE3A8]/18 text-[#5BE3A8]' : 'bg-[#FF8A84]/18 text-[#FF8A84]'
            }`}
          >
            <Ico icon={up ? ArrowUp : ArrowDown} size={13} variant="Linear" color="currentColor" />
            {formatPercent(gainPct, 1)} on investments
          </span>
        )}
      </div>

      <p className="num mt-1.5 flex items-baseline gap-1.5 font-bold tracking-[-0.02em] text-ink">
        <span className="text-[22px] font-normal text-ink-2">{neg ? '−Rp' : 'Rp'}</span>
        <RollingNumber className="text-[40px] leading-tight" text={abs} />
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
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full" style={{ background: `${p.color}26` }}>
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
                <RollingNumber text={formatRp(p.value)} />
              </span>
              {p.note && <span className="num block text-[12px] font-medium">{p.note}</span>}
            </span>
          </div>
        ))}
      </div>
    </GlassCard>
  )
}
