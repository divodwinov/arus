import { ArrowRight2 } from 'iconsax-react'
import { formatPercent } from '../../lib/format'
import { Ico } from '../../lib/icons'
import type { AssetSummary } from '../../lib/stats'
import { GlassCard } from '../ui/GlassCard'
import { EyeButton, useMoney } from '../ui/Hideable'
import { RollingNumber } from '../ui/RollingNumber'

/** Total aset per hari ini + komposisi per jenis. */
export function AssetCard({ summary, debts = 0, onOpen }: { summary: AssetSummary; debts?: number; onOpen: () => void }) {
  const money = useMoney()
  const { value, gain, gainPct, groups } = summary
  const up = gain >= 0
  return (
    <GlassCard>
      <div className="flex items-center">
        <p className="text-[14px] text-ink-2">{debts > 0 ? 'Net worth' : 'Total wealth'} · as of today</p>
        <EyeButton label={debts > 0 ? 'Net worth' : 'Total wealth'} />
      </div>
      <button type="button" onClick={onOpen} className="flex w-full items-start justify-between gap-3 text-left">
        <div className="min-w-0">
          <p className="num mt-1 text-[26px] leading-tight font-bold tracking-[-0.02em] text-ink">
            <RollingNumber text={money.rp(value - debts)} />
          </p>
          {debts > 0 && (
            <p className="num mt-0.5 text-[13px] text-ink-3">
              {money.rpShort(value)} assets · <span className="text-expense-ink">{money.rpShort(debts)} debts</span>
            </p>
          )}
          {gainPct !== null && (
            <p className={`num mt-0.5 text-[13px] font-medium ${up ? 'text-income-ink' : 'text-expense-ink'}`}>
              {money.hidden ? '' : up ? '+' : '−'}
              {money.rpShort(Math.abs(gain))} ({up ? '+' : '−'}
              {formatPercent(gainPct, 1)}) <span className="font-normal text-ink-3">vs cost</span>
            </p>
          )}
        </div>
        <span className="mt-0.5 flex min-h-11 shrink-0 items-center gap-0.5 text-[14px] font-medium text-accent-ink">
          View
          <Ico icon={ArrowRight2} size={16} variant="Linear" />
        </span>
      </button>

      {groups.length > 0 && (
        <>
          {/* komposisi: segmen dengan celah 2px */}
          <div className="mt-4 flex h-2.5 gap-[2px] overflow-hidden rounded-full">
            {groups.map((g) => (
              <span key={String(g.category.id)} style={{ width: `${g.pct}%`, background: g.category.color }} className="min-w-[3px]" />
            ))}
          </div>
          <ul className="mt-3.5 grid grid-cols-2 gap-x-4 gap-y-2">
            {groups.map((g) => (
              <li key={String(g.category.id)} className="flex min-w-0 items-center gap-2 text-[13px]">
                <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: g.category.color }} />
                <span className="min-w-0 flex-1 truncate text-ink-2">{g.category.name}</span>
                <span className="num shrink-0 font-medium text-ink">{formatPercent(g.pct)}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </GlassCard>
  )
}
