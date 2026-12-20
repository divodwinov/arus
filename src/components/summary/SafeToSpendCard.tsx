import { ArrowDown2, Edit2, Wallet3 } from 'iconsax-react'
import { AnimatePresence, motion } from 'framer-motion'
import { useMemo, useState } from 'react'
import { db } from '../../db/db'
import { EMPTY_BALANCES, useBalances, useBills, useCachedLiveQuery, useGoals, useGoalTxs } from '../../hooks/data'
import { billsDueBefore } from '../../lib/bills'
import { nextPayday, safeToSpend } from '../../lib/budget'
import { formatRp } from '../../lib/format'
import { goalProgress } from '../../lib/goals'
import { Ico } from '../../lib/icons'
import { GlassCard } from '../ui/GlassCard'

const startOfToday = () => {
  const d = new Date()
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
}

/**
 * "Safe to spend today": money in your accounts, minus bills due before payday and what your
 * goals still need this month, split over the days until payday.
 * Paying a bill doesn't use up today's amount: that money was already set aside for it.
 */
export function SafeToSpendCard({
  payday,
  buffer,
  onSetPayday,
  onSetBuffer,
}: {
  payday: number
  buffer: number
  onSetPayday: () => void
  onSetBuffer: () => void
}) {
  const [open, setOpen] = useState(false)
  const balances = useBalances()
  const bills = useBills()
  const goals = useGoals()
  const goalTxs = useGoalTxs()
  const today = startOfToday()
  const spentToday = useCachedLiveQuery(
    `spent-today:${today}`,
    async () => (await db.transactions.where('date').aboveOrEqual(today).toArray()).filter((t) => t.type === 'expense' && t.billId == null).reduce((n, t) => n + t.amount, 0),
    [today],
    0,
  )

  const s = useMemo(() => {
    const now = new Date()
    const billsDue = billsDueBefore(bills, nextPayday(now, payday))
    const goalsDue = goals.reduce((n, g) => {
      const p = goalProgress(g, goalTxs, now)
      return p.status === 'done' || p.perMonth == null ? n : n + Math.max(p.perMonth - p.thisMonth, 0)
    }, 0)
    return { ...safeToSpend({ balance: balances.total, spentToday, reserved: billsDue + goalsDue, buffer, payday, now }), billsDue, goalsDue }
  }, [balances.total, spentToday, bills, goals, goalTxs, payday, buffer])

  // until the balances have loaded, don't flash "Rp 0, everything is taken"
  const loading = balances === EMPTY_BALANCES
  const over = !loading && s.leftToday < 0
  const nothingFree = !loading && s.available <= 0
  const until = s.next.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })
  const used = s.perDay > 0 ? Math.min(s.spentToday / s.perDay, 1) : 1

  return (
    <GlassCard className="space-y-3">
      <button type="button" onClick={() => setOpen((v) => !v)} className="block w-full text-left" aria-expanded={open}>
        <div className="flex items-center gap-2">
          <Ico icon={Wallet3} size={18} color="var(--accent-ink)" />
          <span className="flex-1 text-[14px] font-medium text-ink-2">Safe to spend today</span>
          <Ico icon={ArrowDown2} size={16} variant="Linear" className={`text-ink-3 transition-transform ${open ? 'rotate-180' : ''}`} />
        </div>
        <p className={`num mt-1 text-[34px] leading-tight font-bold tracking-[-0.02em] ${over || nothingFree ? 'text-expense-ink' : 'text-ink'}`}>
          {loading ? '—' : formatRp(Math.max(s.leftToday, 0))}
        </p>
        <p className="mt-0.5 text-[13px] text-ink-2">
          {loading ? (
            '\u00a0'
          ) : nothingFree ? (
            buffer > 0 ? 'Bills, goals and your buffer already take everything until payday' : 'Bills and goals already take everything until payday'
          ) : over ? (
            <>
              Over today's <span className="num">{formatRp(s.perDay)}</span> by <span className="num font-semibold text-expense-ink">{formatRp(-s.leftToday)}</span>
            </>
          ) : (
            <>
              <span className="num font-semibold text-ink">{formatRp(s.perDay)}</span> a day until {payday > 1 ? 'payday' : 'the month ends'} ·{' '}
              {s.daysLeft} day{s.daysLeft === 1 ? '' : 's'} left
            </>
          )}
        </p>
        <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-ink/8">
          <div className={`h-full rounded-full ${over ? 'bg-expense' : 'bg-accent'}`} style={{ width: `${used * 100}%` }} />
        </div>
        <p className="mt-1.5 text-[12px] text-ink-3">
          Spent today <span className="num">{formatRp(s.spentToday)}</span>
        </p>
      </button>

      <AnimatePresence initial={false}>
        {open && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
            <dl className="space-y-1.5 border-t border-hairline pt-3 text-[13px]">
              <Line label="In your accounts at the start of today" value={formatRp(s.available + s.reserved + s.buffer)} />
              <Line label="Bills due before payday" value={`− ${formatRp(s.billsDue)}`} />
              <Line label="Still to save for goals this month" value={`− ${formatRp(s.goalsDue)}`} />
              {s.buffer > 0 && <Line label="Kept as a buffer" value={`− ${formatRp(s.buffer)}`} />}
              <Line label={`Free until ${until}`} value={formatRp(s.available)} strong />
              <Line label={`÷ ${s.daysLeft} day${s.daysLeft === 1 ? '' : 's'}`} value={`${formatRp(s.perDay)} / day`} strong />
            </dl>
            <div className="mt-3 flex flex-wrap gap-x-5">
              <button type="button" onClick={onSetPayday} className="flex min-h-10 items-center gap-1.5 text-[13px] font-medium text-accent-ink">
                <Ico icon={Edit2} size={15} color="var(--accent-ink)" />
                {payday > 1 ? `Payday: ${until}` : 'Set your payday'}
              </button>
              <button type="button" onClick={onSetBuffer} className="flex min-h-10 items-center gap-1.5 text-[13px] font-medium text-accent-ink">
                <Ico icon={Edit2} size={15} color="var(--accent-ink)" />
                {buffer > 0 ? `Buffer: ${formatRp(buffer)}` : 'Keep a buffer'}
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      {!open && payday <= 1 && (
        <button type="button" onClick={onSetPayday} className="-mt-1 flex min-h-9 items-center gap-1.5 text-[13px] font-medium text-accent-ink">
          <Ico icon={Edit2} size={15} color="var(--accent-ink)" />
          Set your payday for a pay-to-pay budget
        </button>
      )}
    </GlassCard>
  )
}

function Line({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <dt className={strong ? 'font-medium text-ink' : 'text-ink-2'}>{label}</dt>
      <dd className={`num shrink-0 ${strong ? 'font-semibold text-ink' : 'text-ink-2'}`}>{value}</dd>
    </div>
  )
}
