import { ArrowRight2 } from 'iconsax-react'
import { useEditors } from '../../editors/context'
import { useCategoryBudgets } from '../../hooks/data'
import type { CategoryBudget } from '../../lib/categoryBudget'
import { Ico } from '../../lib/icons'
import { CategoryBadge } from '../ui/CategoryBadge'
import { GlassCard, SectionTitle } from '../ui/GlassCard'
import { useMoney } from '../ui/Hideable'

export const BUDGET_TONE = { ok: 'var(--accent)', near: '#F6A93B', over: '#FF6B76' } as const

/** The three category budgets closest to their limit this pay period. Hidden until one is set. */
export function BudgetsCard({ onSeeAll }: { onSeeAll: () => void }) {
  const budgets = useCategoryBudgets()
  const { openCategory } = useEditors()
  if (budgets.length === 0) return null
  return (
    <section className="pt-2">
      <SectionTitle
        eye="Category budgets"
        action={
          <button type="button" onClick={onSeeAll} className="flex min-h-11 items-center gap-0.5 pl-3 text-[14px] font-medium text-accent-ink">
            All
            <Ico icon={ArrowRight2} size={16} variant="Linear" />
          </button>
        }
      >
        Category budgets
      </SectionTitle>
      <GlassCard padded={false} className="divide-y divide-hairline px-4">
        {budgets.slice(0, 3).map((b) => (
          <button key={b.category.id} type="button" onClick={() => openCategory({ category: b.category })} className="flex w-full items-center gap-3 py-3.5 text-left">
            <CategoryBadge icon={b.category.icon} color={b.category.color} size={40} />
            <BudgetLine budget={b} />
          </button>
        ))}
      </GlassCard>
    </section>
  )
}

/** Name, what's left, and a thin bar of how much is used. */
export function BudgetLine({ budget: b, compact }: { budget: CategoryBudget; compact?: boolean }) {
  const { rp } = useMoney()
  const tone = BUDGET_TONE[b.state]
  return (
    <span className="min-w-0 flex-1">
      {!compact && (
        <span className="flex items-baseline justify-between gap-2">
          <span className="truncate text-[15px] font-medium text-ink">{b.category.name}</span>
          <span className="shrink-0 text-[13px] text-ink-3 tabular-nums">{Math.round(b.ratio * 100)}%</span>
        </span>
      )}
      <span className="mt-1.5 block h-[6px] overflow-hidden rounded-full bg-ink/8" aria-hidden>
        <span className="block h-full rounded-full transition-[width] duration-500" style={{ width: `${Math.min(100, b.ratio * 100)}%`, background: tone }} />
      </span>
      <span className="mt-1.5 block truncate text-[12px] text-ink-3 tabular-nums">
        {b.state === 'over' ? (
          <span style={{ color: tone }} className="font-medium">
            Over by {rp(-b.left)}
          </span>
        ) : (
          <>
            <span className="font-medium text-ink-2">{rp(b.left)}</span> left
          </>
        )}{' '}
        of {rp(b.budget)}
      </span>
    </span>
  )
}
