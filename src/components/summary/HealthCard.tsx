import { useMemo } from 'react'
import { db, type Transaction } from '../../db/db'
import { useBills, useCachedLiveQuery, useCategoryBudgets } from '../../hooks/data'
import { billStatus } from '../../lib/bills'
import { healthScore, type Health } from '../../lib/health'
import { GlassCard } from '../ui/GlassCard'

const DAY = 86_400_000
const WINDOW = 90 * DAY

const GRADE: Record<Health['grade'], { label: string; color: string }> = {
  great: { label: 'Great', color: '#34D399' },
  good: { label: 'Good', color: 'var(--accent)' },
  fair: { label: 'Fair', color: '#F6A93B' },
  weak: { label: 'Needs attention', color: '#FF6B76' },
}

const partColor = (s: number) => (s >= 0.8 ? '#34D399' : s >= 0.5 ? 'var(--accent)' : s >= 0.25 ? '#F6A93B' : '#FF6B76')

/** Financial health, 0–100, from the last 3 months, balances, debts, bills and budgets. */
export function HealthCard({ liquid, assets, debts }: { liquid: number; assets: number; debts: number }) {
  const bills = useBills()
  const budgets = useCategoryBudgets()
  const recent = useCachedLiveQuery(
    'health-window',
    async () => {
      const since = Date.now() - WINDOW
      const [txs, first] = await Promise.all([
        db.transactions.where('date').aboveOrEqual(since).toArray(),
        db.transactions.orderBy('date').first(),
      ])
      return { txs, first: first?.date ?? Date.now() }
    },
    [],
    { txs: [] as Transaction[], first: Date.now() },
  )

  const health = useMemo(() => {
    let income = 0
    let expense = 0
    for (const t of recent.txs) {
      if (t.type === 'income') income += t.amount
      else if (t.type === 'expense') expense += t.amount
    }
    // a newer user's window is shorter than 3 months
    const months = Math.min(3, Math.max(1, (Date.now() - Math.max(recent.first, Date.now() - WINDOW)) / (30 * DAY)))
    const active = bills.filter((b) => b.active)
    return healthScore({
      income,
      expense,
      months,
      liquid,
      assets,
      debts,
      billsActive: active.length,
      billsOverdue: active.filter((b) => billStatus(b).state === 'overdue').length,
      budgetsSet: budgets.length,
      budgetsOver: budgets.filter((b) => b.state === 'over').length,
    })
  }, [recent, bills, budgets, liquid, assets, debts])

  if (!health) return null
  const g = GRADE[health.grade]
  const R = 30
  const C = 2 * Math.PI * R

  return (
    <GlassCard>
      <div className="flex items-center gap-4">
        <div className="relative h-[76px] w-[76px] shrink-0">
          <svg viewBox="0 0 76 76" className="h-full w-full -rotate-90" aria-hidden>
            <circle cx="38" cy="38" r={R} fill="none" stroke="currentColor" strokeWidth="7" className="text-ink/8" />
            <circle
              cx="38"
              cy="38"
              r={R}
              fill="none"
              stroke={g.color}
              strokeWidth="7"
              strokeLinecap="round"
              strokeDasharray={C}
              strokeDashoffset={C * (1 - health.score / 100)}
              className="transition-[stroke-dashoffset] duration-700"
            />
          </svg>
          <span className="num absolute inset-0 grid place-items-center text-[24px] font-bold text-ink">{health.score}</span>
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-[14px] text-ink-2">Financial health</p>
          <p className="text-[19px] font-semibold tracking-[-0.01em]" style={{ color: g.color }}>
            {g.label}
          </p>
          {health.weakest && <p className="mt-0.5 text-[12px] leading-snug text-ink-3">{health.weakest.tip}</p>}
        </div>
      </div>
      <div className="hero-tile mt-4 grid grid-cols-2 gap-x-4 gap-y-3 rounded-[14px] px-3.5 py-3">
        {health.parts.map((p) => (
          <div key={p.key} className="min-w-0">
            <p className="truncate text-[12px] text-ink-3">{p.label}</p>
            <p className="num truncate text-[14px] font-semibold text-ink">{p.value}</p>
            <span className="mt-1 block h-[5px] overflow-hidden rounded-full bg-ink/8" aria-hidden>
              <span className="block h-full rounded-full" style={{ width: `${Math.max(4, p.score * 100)}%`, background: partColor(p.score) }} />
            </span>
          </div>
        ))}
      </div>
      <p className="mt-2.5 text-[11px] leading-snug text-ink-3">From the last 3 months, your balances, debts, bills and budgets. A guide, not financial advice.</p>
    </GlassCard>
  )
}
