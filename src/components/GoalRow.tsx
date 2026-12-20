import { Add, ArrowRight2 } from 'iconsax-react'
import type { Goal } from '../db/db'
import { useGoals, useGoalTxs } from '../hooks/data'
import { useEditors } from '../editors/context'
import { formatPercent, formatRpShort, monthShort } from '../lib/format'
import { goalProgress, type GoalProgress } from '../lib/goals'
import { Ico } from '../lib/icons'
import { GoalBar } from './GoalRing'
import { CategoryBadge } from './ui/CategoryBadge'
import { GlassCard, SectionTitle } from './ui/GlassCard'

/** What to show under a goal's name: the monthly amount, the finish estimate, or that it's done. */
export function goalHint(g: Goal, p: GoalProgress): string {
  if (p.status === 'done') return 'Reached'
  if (p.status === 'overdue') return `${formatRpShort(p.remaining)} to go · past deadline`
  if (p.perMonth != null) {
    const d = new Date(g.deadline!)
    return `${p.status === 'behind' ? 'Behind · ' : ''}${formatRpShort(p.perMonth)}/mo · ${monthShort(d.getMonth())} ${d.getFullYear()}`
  }
  return p.eta ? `${formatRpShort(p.remaining)} to go · ~${monthShort(p.eta.getMonth())} ${p.eta.getFullYear()}` : `${formatRpShort(p.remaining)} to go`
}

export function GoalRow({ goal, progress, onClick }: { goal: Goal; progress: GoalProgress; onClick: () => void }) {
  const behind = progress.status === 'behind' || progress.status === 'overdue'
  return (
    <button type="button" onClick={onClick} className="flex min-h-[72px] w-full items-center gap-3 py-3 text-left">
      <CategoryBadge icon={goal.icon} color={goal.color} />
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-2">
          <p className="truncate text-[15px] font-medium text-ink">{goal.name}</p>
          <p className="num shrink-0 text-[14px] font-bold text-ink">{formatPercent(Math.floor(progress.pct))}</p>
        </div>
        <GoalBar pct={progress.pct} color={goal.color} className="mt-1.5" />
        <div className="mt-1.5 flex items-baseline justify-between gap-2 text-[12px]">
          <p className="num truncate text-ink-3">
            {formatRpShort(progress.saved)} <span className="opacity-70">of {formatRpShort(goal.target).replace('Rp ', '')}</span>
          </p>
          <p className={`num shrink-0 ${behind ? 'text-[#D98E04]' : progress.status === 'done' ? 'text-income-ink' : 'text-ink-3'}`}>{goalHint(goal, progress)}</p>
        </div>
      </div>
    </button>
  )
}

/** Summary card: the first three goals, or an invitation to start one. */
export function GoalsCard({ onSeeAll }: { onSeeAll: () => void }) {
  const goals = useGoals()
  const txs = useGoalTxs()
  const { openGoal, openGoalForm } = useEditors()
  return (
    <section className="pt-2">
      <SectionTitle
        action={
          goals.length > 0 ? (
            <button type="button" onClick={onSeeAll} className="flex min-h-11 items-center gap-0.5 pl-3 text-[14px] font-medium text-accent-ink">
              See all
              <Ico icon={ArrowRight2} size={16} variant="Linear" />
            </button>
          ) : undefined
        }
      >
        Savings goals
      </SectionTitle>
      <GlassCard padded={false} className="divide-y divide-hairline px-4">
        {goals.slice(0, 3).map((g) => (
          <GoalRow key={g.id} goal={g} progress={goalProgress(g, txs)} onClick={() => openGoal(g.id)} />
        ))}
        {goals.length === 0 && (
          <button type="button" onClick={() => openGoalForm({ onCreated: openGoal })} className="flex min-h-[72px] w-full items-center gap-3 py-3 text-left">
            <span className="grid h-[42px] w-[42px] shrink-0 place-items-center rounded-full bg-accent/14">
              <Ico icon={Add} size={22} color="var(--accent-ink)" variant="Linear" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[15px] font-medium text-ink">Start a savings goal</p>
              <p className="text-[12px] text-ink-3">Holiday, new phone, emergency fund… see how much to save each month</p>
            </div>
          </button>
        )}
      </GlassCard>
    </section>
  )
}
