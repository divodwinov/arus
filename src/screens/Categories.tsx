import { Reorder, useDragControls } from 'framer-motion'
import { useLiveQuery } from 'dexie-react-hooks'
import { ArrowRight2, HambergerMenu } from 'iconsax-react'
import { useEffect, useMemo, useState } from 'react'
import { db, type Category, type CategoryKind } from '../db/db'
import { reorderCategories } from '../db/ops'
import { CategoryBadge } from '../components/ui/CategoryBadge'
import { GlassCard } from '../components/ui/GlassCard'
import { SegmentedControl } from '../components/ui/SegmentedControl'
import { useEditors } from '../editors/context'
import { useCategories, useCategoryBudgets } from '../hooks/data'
import { BudgetLine } from '../components/summary/BudgetsCard'
import type { CategoryBudget } from '../lib/categoryBudget'
import { Ico } from '../lib/icons'
import { AddButton } from './Activity'

/** solid surface for the lifted row (framer can't animate to a CSS variable) */
const dragBg = () => getComputedStyle(document.documentElement).getPropertyValue('--float-solid').trim() || '#fff'

export function Categories() {
  const { openCategory } = useEditors()
  const [type, setType] = useState<CategoryKind>('expense')
  const all = useCategories()
  const list = useMemo(() => all.filter((c) => c.type === type), [all, type])
  const budgets = useCategoryBudgets()
  const budgetOf = useMemo(() => new Map(budgets.map((b) => [b.category.id, b])), [budgets])
  const [items, setItems] = useState<Category[]>(list)
  useEffect(() => setItems(list), [list])

  // usage counts (transactions per category, assets per asset-category)
  const counts = useLiveQuery(async () => {
    const m = new Map<number, number>()
    if (type === 'asset') await db.assets.each((a) => a.categoryId != null && m.set(a.categoryId, (m.get(a.categoryId) ?? 0) + 1))
    else await db.transactions.each((t) => t.categoryId != null && m.set(t.categoryId, (m.get(t.categoryId) ?? 0) + 1))
    return m
  }, [type])

  const commit = () => {
    const ids = items.map((c) => c.id)
    if (ids.join() !== list.map((c) => c.id).join()) void reorderCategories(ids)
  }

  return (
    <div className="space-y-4">
      <header className="flex items-end justify-between gap-3 pt-6">
        <h1 className="text-[34px] leading-tight font-bold tracking-[-0.025em] text-ink">Categories</h1>
        <AddButton label="Add category" onClick={() => openCategory({ type })} />
      </header>

      <SegmentedControl
        value={type}
        onChange={setType}
        options={[
          { value: 'expense', label: 'Expense' },
          { value: 'income', label: 'Income' },
          { value: 'asset', label: 'Assets' },
        ]}
      />

      <GlassCard padded={false} className="px-2 py-1">
        <Reorder.Group axis="y" values={items} onReorder={setItems} as="ul">
          {items.map((c, i) => (
            <Row
              key={c.id}
              category={c}
              last={i === items.length - 1}
              usage={counts?.get(c.id) ?? 0}
              budget={budgetOf.get(c.id)}
              unit={type === 'asset' ? 'asset' : 'transaction'}
              onOpen={() => openCategory({ category: c })}
              onDrop={commit}
            />
          ))}
        </Reorder.Group>
      </GlassCard>
      <p className="px-1 text-[12px] leading-relaxed text-ink-3">
        {type === 'expense' && 'Tap a category to set a budget per pay period. '}Drag the handle to reorder. Deleting a category keeps its transactions — they become Uncategorized.
      </p>
    </div>
  )
}

function Row({
  category: c,
  last,
  usage,
  budget,
  unit,
  onOpen,
  onDrop,
}: {
  category: Category
  last: boolean
  usage: number
  budget?: CategoryBudget
  unit: string
  onOpen: () => void
  onDrop: () => void
}) {
  const controls = useDragControls()
  return (
    <Reorder.Item
      value={c}
      as="li"
      dragListener={false}
      dragControls={controls}
      onDragEnd={onDrop}
      className="relative rounded-[12px] bg-transparent"
      whileDrag={{ scale: 1.03, backgroundColor: dragBg(), boxShadow: '0 14px 30px -12px rgba(8, 60, 72, 0.45)', zIndex: 5 }}
    >
      <div className={`flex min-h-[64px] items-center gap-2 ${last ? '' : 'border-b border-hairline'}`}>
        <button
          type="button"
          aria-label={`Reorder ${c.name}`}
          onPointerDown={(e) => controls.start(e)}
          className="grid h-11 w-9 shrink-0 cursor-grab touch-none place-items-center text-ink-3"
        >
          <Ico icon={HambergerMenu} size={18} variant="Linear" />
        </button>
        <button type="button" onClick={onOpen} className="flex min-w-0 flex-1 items-center gap-3 py-2 pr-2 text-left">
          <CategoryBadge icon={c.icon} color={c.color} size={40} />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[15px] font-medium text-ink">{c.name}</span>
            <span className="block truncate text-[12px] text-ink-3">
              {usage} {unit}
              {usage === 1 ? '' : 's'}
              {c.keywords.length ? ` · ${c.keywords.slice(0, 3).join(', ')}${c.keywords.length > 3 ? '…' : ''}` : ''}
            </span>
            {budget && <BudgetLine budget={budget} compact />}
          </span>
          <Ico icon={ArrowRight2} size={16} variant="Linear" className="shrink-0 text-ink-3" />
        </button>
      </div>
    </Reorder.Item>
  )
}
