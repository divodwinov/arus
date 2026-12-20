import { AnimatePresence, motion, type PanInfo } from 'framer-motion'
import { Add, ArrowLeft2, ArrowRight2, CalendarRemove } from 'iconsax-react'
import { useMemo, useState } from 'react'
import type { Account, Category, Transaction } from '../db/db'
import { cellAmount, heatLevel, monthData, monthGrid } from '../lib/calendar'
import { formatDayHeading, formatRp, formatRpShort, monthName, monthShort } from '../lib/format'
import { Ico } from '../lib/icons'
import { SwipeRow } from './SwipeRow'
import { GlassCard } from './ui/GlassCard'

const WEEKDAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S']
/** spending heat: share of --expense mixed into the cell */
const HEAT = [0, 10, 18, 28, 42]

// remembered while the app is open, so switching tabs keeps your place
let remembered: { y: number; m: number; day: number } | null = null

interface Props {
  txs: Transaction[]
  catMap: Map<number, Category>
  accMap: Map<number, Account>
  onOpen: (t: Transaction) => void
  onDelete: (t: Transaction) => void
  onAdd: (date: number) => void
}

export function CalendarView({ txs, catMap, accMap, onOpen, onDelete, onAdd }: Props) {
  const now = new Date()
  const [cur, setCur] = useState(() => remembered ?? { y: now.getFullYear(), m: now.getMonth(), day: now.getDate() })
  const [dir, setDir] = useState(0)
  remembered = cur

  const isThisMonth = cur.y === now.getFullYear() && cur.m === now.getMonth()
  const data = useMemo(() => monthData(txs, cur.y, cur.m), [txs, cur.y, cur.m])
  const cells = useMemo(() => monthGrid(cur.y, cur.m), [cur.y, cur.m])
  const net = data.income - data.expense
  const sel = data.days.get(cur.day)
  const selDate = new Date(cur.y, cur.m, cur.day)
  const isFuture = (day: number) => new Date(cur.y, cur.m, day) > now

  const shift = (delta: number) => {
    const d = new Date(cur.y, cur.m + delta, 1)
    if (d > now) return
    const thisMonth = d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth()
    setDir(delta)
    setCur({ y: d.getFullYear(), m: d.getMonth(), day: thisMonth ? now.getDate() : 1 })
  }
  const onPanEnd = (_: unknown, info: PanInfo) => {
    if (Math.abs(info.offset.x) < 50 || Math.abs(info.offset.y) > Math.abs(info.offset.x)) return
    shift(info.offset.x < 0 ? 1 : -1)
  }

  return (
    <div className="space-y-4">
      {/* month switcher */}
      <div className="flex items-center justify-between gap-2">
        <button type="button" aria-label="Previous month" onClick={() => shift(-1)} className="glass grid h-10 w-10 place-items-center rounded-full text-ink-2">
          <Ico icon={ArrowLeft2} size={18} variant="Linear" />
        </button>
        <button
          type="button"
          onClick={() => {
            setDir(0)
            setCur({ y: now.getFullYear(), m: now.getMonth(), day: now.getDate() })
          }}
          className="text-center"
        >
          <span className="block text-[17px] font-bold text-ink">
            {monthName(cur.m)} {cur.y}
          </span>
          {!isThisMonth && <span className="block text-[12px] text-accent-ink">Back to today</span>}
        </button>
        <button
          type="button"
          aria-label="Next month"
          disabled={isThisMonth}
          onClick={() => shift(1)}
          className="glass grid h-10 w-10 place-items-center rounded-full text-ink-2 disabled:opacity-35"
        >
          <Ico icon={ArrowRight2} size={18} variant="Linear" />
        </button>
      </div>

      {/* month summary */}
      <GlassCard className="grid grid-cols-2 gap-2.5 !p-3">
        <div className="rounded-[14px] bg-tile p-3">
          <p className="text-[13px] text-ink-2">In</p>
          <p className="num mt-0.5 truncate text-[16px] font-bold text-income-ink">+{formatRp(data.income)}</p>
        </div>
        <div className="rounded-[14px] bg-tile p-3">
          <p className="text-[13px] text-ink-2">Out</p>
          <p className="num mt-0.5 truncate text-[16px] font-bold text-ink">−{formatRp(data.expense)}</p>
        </div>
        <p className="num col-span-2 px-1 text-[12px] text-ink-3">
          Net{' '}
          <span className={`font-bold ${net >= 0 ? 'text-income-ink' : 'text-expense-ink'}`}>
            {net >= 0 ? '+' : '−'}
            {formatRp(Math.abs(net))}
          </span>
          {' · '}
          {data.activeDays} active day{data.activeDays === 1 ? '' : 's'}
          {data.activeDays > 0 && ` · ~${formatRpShort(data.expense / (isThisMonth ? now.getDate() : new Date(cur.y, cur.m + 1, 0).getDate()))}/day out`}
        </p>
      </GlassCard>

      {/* month grid */}
      <GlassCard padded={false} className="overflow-hidden p-2">
        <div className="grid grid-cols-7 pb-1">
          {WEEKDAYS.map((w, i) => (
            <span key={i} className={`py-1 text-center text-[11px] font-semibold ${i >= 5 ? 'text-ink-3' : 'text-ink-2'}`}>
              {w}
            </span>
          ))}
        </div>
        <motion.div onPanEnd={onPanEnd} style={{ touchAction: 'pan-y' }}>
          <AnimatePresence mode="popLayout" initial={false} custom={dir}>
            <motion.div
              key={`${cur.y}-${cur.m}`}
              custom={dir}
              initial={{ opacity: 0, x: dir * 40 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: dir * -40 }}
              transition={{ duration: 0.22, ease: 'easeOut' }}
              className="grid grid-cols-7 gap-1"
            >
              {cells.map((day, i) => {
                if (day === null) return <span key={i} />
                const t = data.days.get(day)
                const future = isFuture(day)
                const today = isThisMonth && day === now.getDate()
                const selected = day === cur.day
                const heat = HEAT[heatLevel(t?.expense ?? 0, data.maxExpense)]
                const otherOnly = t && !t.income && !t.expense
                return (
                  <button
                    key={i}
                    type="button"
                    disabled={future}
                    aria-pressed={selected}
                    aria-label={`${day} ${monthName(cur.m)}${t ? `, out ${formatRp(t.expense)}, in ${formatRp(t.income)}` : ''}`}
                    onClick={() => setCur((c) => ({ ...c, day }))}
                    className={`relative flex h-[58px] flex-col items-center rounded-[10px] pt-1.5 transition-shadow disabled:opacity-30 ${
                      selected ? 'shadow-[inset_0_0_0_2px_var(--accent-ink)]' : ''
                    }`}
                    style={heat ? { background: `color-mix(in srgb, var(--expense) ${heat}%, transparent)` } : undefined}
                  >
                    <span
                      className={`num grid h-6 min-w-6 place-items-center rounded-full px-1 text-[13px] ${
                        today ? 'bg-accent-ink font-bold text-on-accent' : selected ? 'font-bold text-ink' : 'text-ink'
                      }`}
                    >
                      {day}
                    </span>
                    {!!t?.expense && <span className="num mt-0.5 text-[10px] leading-tight font-semibold text-expense-ink">−{cellAmount(t.expense)}</span>}
                    {!!t?.income && <span className="num text-[10px] leading-tight font-semibold text-income-ink">+{cellAmount(t.income)}</span>}
                    {otherOnly && <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-accent-ink/70" />}
                  </button>
                )
              })}
            </motion.div>
          </AnimatePresence>
        </motion.div>
        <div className="flex items-center justify-end gap-1 px-1 pt-2 text-[11px] text-ink-3">
          Less
          {HEAT.slice(1).map((h) => (
            <span key={h} className="h-3 w-3 rounded-[3px]" style={{ background: `color-mix(in srgb, var(--expense) ${h}%, transparent)` }} />
          ))}
          More spending
        </div>
      </GlassCard>

      {/* selected day */}
      <section>
        <div className="mb-2 flex items-baseline justify-between gap-2 px-1">
          <h2 className="text-[15px] font-bold text-ink">{formatDayHeading(selDate)}</h2>
          {sel && (sel.income > 0 || sel.expense > 0) && (
            <span className="num text-[13px] text-ink-2">
              {sel.expense > 0 && <span className="text-ink">−{formatRp(sel.expense)}</span>}
              {sel.expense > 0 && sel.income > 0 && ' · '}
              {sel.income > 0 && <span className="text-income-ink">+{formatRp(sel.income)}</span>}
            </span>
          )}
        </div>
        <GlassCard padded={false} className="overflow-hidden">
          {sel ? (
            <ul className="divide-y divide-hairline">
              {sel.items.map((t) => (
                <li key={t.id}>
                  <SwipeRow
                    tx={t}
                    category={t.categoryId != null ? catMap.get(t.categoryId) : undefined}
                    accounts={accMap}
                    onOpen={() => onOpen(t)}
                    onDelete={() => onDelete(t)}
                  />
                </li>
              ))}
            </ul>
          ) : (
            <div className="flex flex-col items-center gap-1.5 py-7 text-ink-3">
              <Ico icon={CalendarRemove} size={26} color="var(--ink-3)" />
              <p className="text-[14px]">Nothing recorded this day</p>
            </div>
          )}
        </GlassCard>
        {!isFuture(cur.day) && (
          <button
            type="button"
            onClick={() => {
              const isToday = isThisMonth && cur.day === now.getDate()
              onAdd(isToday ? Date.now() : new Date(cur.y, cur.m, cur.day, 12).getTime())
            }}
            className="glass mt-3 flex min-h-11 w-full items-center justify-center gap-1.5 rounded-full text-[14px] font-medium text-accent-ink"
          >
            <Ico icon={Add} size={18} variant="Linear" />
            Add on {cur.day} {monthShort(cur.m)}
          </button>
        )}
      </section>
    </div>
  )
}
