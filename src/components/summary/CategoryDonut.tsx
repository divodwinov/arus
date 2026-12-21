import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useState } from 'react'
import { Cell, Pie, PieChart, ResponsiveContainer } from 'recharts'
import { formatPercent } from '../../lib/format'
import { spring } from '../../lib/motion'
import type { CategorySlice } from '../../lib/stats'
import { ArrowDown2 } from 'iconsax-react'
import { Ico } from '../../lib/icons'
import { CategoryBadge } from '../ui/CategoryBadge'
import { RollingNumber } from '../ui/RollingNumber'
import { GlassCard, SectionTitle } from '../ui/GlassCard'
import { useMoney } from '../ui/Hideable'
import { SegmentedControl } from '../ui/SegmentedControl'

interface Props {
  type: 'expense' | 'income'
  onTypeChange: (t: 'expense' | 'income') => void
  slices: CategorySlice[]
}

const keyOf = (s: CategorySlice) => String(s.id)
/** rows shown before "See all" */
const TOP = 5

export function CategoryDonut({ type, onTypeChange, slices }: Props) {
  const money = useMoney()
  const [selected, setSelected] = useState<string | null>(null)
  const [expanded, setExpanded] = useState(false)
  useEffect(() => {
    setSelected(null)
    setExpanded(false)
  }, [type, slices.length])
  const visible = expanded ? slices : slices.slice(0, TOP)

  const total = slices.reduce((a, s) => a + s.amount, 0)
  const sel = slices.find((s) => keyOf(s) === selected)
  const toggle = (k: string) => setSelected((cur) => (cur === k ? null : k))

  return (
    <GlassCard>
      <SectionTitle
        eye="By category"
        action={
          <SegmentedControl
            size="sm"
            className="w-[156px]"
            value={type}
            onChange={onTypeChange}
            options={[
              { value: 'expense', label: 'Out' },
              { value: 'income', label: 'In' },
            ]}
          />
        }
      >
        By category
      </SectionTitle>

      {slices.length === 0 ? (
        <p className="py-10 text-center text-[14px] text-ink-3">
          No {type === 'expense' ? 'expenses' : 'income'} in this period
        </p>
      ) : (
        <>
          <div className="relative mx-auto h-[200px] w-[200px]">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={slices}
                  dataKey="amount"
                  nameKey="name"
                  innerRadius={66}
                  outerRadius={92}
                  paddingAngle={slices.length > 1 ? 2 : 0}
                  cornerRadius={5}
                  stroke="none"
                  startAngle={90}
                  endAngle={-270}
                  isAnimationActive={false}
                  onClick={(_, i) => {
                    if (i >= TOP) setExpanded(true)
                    toggle(keyOf(slices[i]))
                  }}
                >
                  {slices.map((s) => (
                    <Cell
                      key={keyOf(s)}
                      fill={s.color}
                      style={{ cursor: 'pointer', transition: 'opacity .25s', outline: 'none' }}
                      opacity={selected && selected !== keyOf(s) ? 0.28 : 1}
                    />
                  ))}
                </Pie>
              </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 grid place-items-center">
              <AnimatePresence mode="popLayout" initial={false}>
                <motion.div
                  key={sel ? keyOf(sel) : 'total'}
                  initial={{ opacity: 0, scale: 0.94 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.94 }}
                  transition={spring}
                  className="max-w-[118px] text-center"
                >
                  <p className="truncate text-[12px] text-ink-2">{sel ? sel.name : type === 'expense' ? 'Total spent' : 'Total earned'}</p>
                  <p className="num text-[18px] font-bold text-ink">
                    <RollingNumber text={money.rpShort(sel ? sel.amount : total)} />
                  </p>
                  {sel && <p className="num text-[12px] text-ink-3">{formatPercent(sel.pct, 1)}</p>}
                </motion.div>
              </AnimatePresence>
            </div>
          </div>

          <ul className="mt-4 space-y-1">
            {visible.map((s) => {
              const k = keyOf(s)
              const dim = selected !== null && selected !== k
              return (
                <li key={k}>
                  <button
                    type="button"
                    onClick={() => toggle(k)}
                    className={`-mx-2 flex w-[calc(100%+16px)] items-center gap-3 rounded-[12px] px-2 py-2 text-left transition-[opacity,background-color] ${
                      selected === k ? 'bg-fill-soft' : ''
                    } ${dim ? 'opacity-45' : ''}`}
                  >
                    <CategoryBadge icon={s.icon} color={s.color} size={36} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="truncate text-[14px] font-medium text-ink">{s.name}</span>
                        <span className="num shrink-0 text-[14px] font-bold text-ink">{money.rp(s.amount)}</span>
                      </div>
                      <div className="mt-1.5 flex items-center gap-2.5">
                        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-fill-soft">
                          <motion.div
                            className="h-full rounded-full"
                            style={{ background: s.color }}
                            initial={{ width: 0 }}
                            animate={{ width: `${Math.max(2, s.pct)}%` }}
                            transition={spring}
                          />
                        </div>
                        <span className="num w-11 shrink-0 text-right text-[12px] text-ink-2">{formatPercent(s.pct, s.pct < 10 ? 1 : 0)}</span>
                      </div>
                    </div>
                  </button>
                </li>
              )
            })}
          </ul>
          {slices.length > TOP && (
            <button
              type="button"
              onClick={() => setExpanded((v) => !v)}
              className="mt-2 flex min-h-11 w-full items-center justify-center gap-1 rounded-full bg-tile text-[14px] font-medium text-accent-ink shadow-[inset_0_0_0_0.5px_var(--hairline)]"
            >
              {expanded ? 'Show less' : `See all ${slices.length} categories`}
              <Ico icon={ArrowDown2} size={16} variant="Linear" className={expanded ? 'rotate-180' : ''} />
            </button>
          )}
        </>
      )}
    </GlassCard>
  )
}
