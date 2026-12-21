import { ArrowDown2, Edit2, Wallet3 } from 'iconsax-react'
import { AnimatePresence, motion } from 'framer-motion'
import { useMemo, useState } from 'react'
import { db } from '../../db/db'
import { EMPTY_BALANCES, useBalances, useBills, useCachedLiveQuery, useGoals, useGoalTxs } from '../../hooks/data'
import { billsDueBefore } from '../../lib/bills'
import { lastPayday, nextPayday, safeToSpend } from '../../lib/budget'
import { goalProgress } from '../../lib/goals'
import { Ico } from '../../lib/icons'
import { GlassCard } from '../ui/GlassCard'
import { EyeButton, useMoney } from '../ui/Hideable'

const startOfToday = () => {
  const d = new Date()
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
}

/**
 * "Safe to spend today", split over the days until payday. With a spending budget set, it's
 * what's left of the budget this pay period (unused days roll forward); otherwise it's money in
 * your accounts minus bills due before payday and what your goals still need this month.
 * Bill payments never use up the daily amount.
 */
export function SafeToSpendCard({
  payday,
  budget,
  onSetPayday,
  onSetBudget,
}: {
  payday: number
  budget: number
  onSetPayday: () => void
  onSetBudget: () => void
}) {
  const money = useMoney()
  const [open, setOpen] = useState(false)
  const balances = useBalances()
  const bills = useBills()
  const goals = useGoals()
  const goalTxs = useGoalTxs()
  const today = startOfToday()
  const periodStart = lastPayday(new Date(today), payday).getTime()
  // everyday spending this pay period, split into before today and today (bill payments left out)
  const spent = useCachedLiveQuery(
    `spent-period:${periodStart}:${today}`,
    async () => {
      const txs = (await db.transactions.where('date').aboveOrEqual(periodStart).toArray()).filter((t) => t.type === 'expense' && t.billId == null)
      let before = 0
      let todays = 0
      for (const t of txs) {
        if (t.date >= today) todays += t.amount
        else before += t.amount
      }
      return { before, today: todays }
    },
    [periodStart, today],
    { before: 0, today: 0 },
  )

  const s = useMemo(() => {
    const now = new Date()
    const billsDue = billsDueBefore(bills, nextPayday(now, payday))
    const goalsDue = goals.reduce((n, g) => {
      const p = goalProgress(g, goalTxs, now)
      return p.status === 'done' || p.perMonth == null ? n : n + Math.max(p.perMonth - p.thisMonth, 0)
    }, 0)
    return {
      ...safeToSpend({ balance: balances.total, spentToday: spent.today, spentBefore: spent.before, reserved: billsDue + goalsDue, budget, payday, now }),
      billsDue,
      goalsDue,
    }
  }, [balances.total, spent, bills, goals, goalTxs, payday, budget])

  // until the balances have loaded, don't flash "Rp 0, everything is taken"
  const loading = s.mode === 'balance' && balances === EMPTY_BALANCES
  const budgetMode = s.mode === 'budget'
  const fmtDay = (d: Date) => d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
  const periodEnd = new Date(s.next.getTime() - 86_400_000)
  const leftInPeriod = s.available - s.spentToday
  const over = !loading && s.leftToday < 0
  const nothingFree = !loading && s.available <= 0
  const until = s.next.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })
  const used = s.perDay > 0 ? Math.min(s.spentToday / s.perDay, 1) : 1

  return (
    <GlassCard className="space-y-3">
      <div className="flex items-center">
        <Ico icon={Wallet3} size={18} color="var(--accent-ink)" className="mr-2" />
        <span className="text-[14px] font-medium text-ink-2">Safe to spend today</span>
        <EyeButton label="Safe to spend today" />
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-label="How this is worked out"
          className="-my-3 -mr-3 ml-auto grid h-11 w-11 shrink-0 place-items-center"
        >
          <Ico icon={ArrowDown2} size={16} variant="Linear" className={`text-ink-3 transition-transform ${open ? 'rotate-180' : ''}`} />
        </button>
      </div>
      <button type="button" onClick={() => setOpen((v) => !v)} className="-mt-3! block w-full text-left" aria-expanded={open}>
        <p className={`num mt-1 text-[34px] leading-tight font-bold tracking-[-0.02em] ${over || nothingFree ? 'text-expense-ink' : 'text-ink'}`}>
          {loading ? '—' : money.rp(Math.max(s.leftToday, 0))}
        </p>
        <p className="mt-0.5 text-[13px] text-ink-2">
          {loading ? (
            '\u00a0'
          ) : nothingFree ? (
            budgetMode ? (
              <>
                This period's budget is used up
                {s.available < 0 && (
                  <>
                    {' '}
                    · over by <span className="num font-semibold text-expense-ink">{money.rp(-s.available)}</span>
                  </>
                )}
              </>
            ) : (
              'Bills and goals already take everything until payday'
            )
          ) : over ? (
            <>
              Over today's <span className="num">{money.rp(s.perDay)}</span> by <span className="num font-semibold text-expense-ink">{money.rp(-s.leftToday)}</span>
            </>
          ) : (
            <>
              <span className="num font-semibold text-ink">{money.rp(s.perDay)}</span> a day until {payday > 1 ? 'payday' : 'the month ends'} ·{' '}
              {s.daysLeft} day{s.daysLeft === 1 ? '' : 's'} left
            </>
          )}
        </p>
        <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-ink/8">
          <div className={`h-full rounded-full ${over ? 'bg-expense' : 'bg-accent'}`} style={{ width: `${used * 100}%` }} />
        </div>
        <p className="mt-1.5 flex justify-between gap-3 text-[12px] text-ink-3">
          <span>
            Spent today <span className="num">{money.rp(s.spentToday)}</span>
          </span>
          {budgetMode && !loading && (
            <span className="num">
              {money.rp(Math.max(leftInPeriod, 0))} left of {money.rp(s.budget)}
            </span>
          )}
        </p>
      </button>

      <AnimatePresence initial={false}>
        {open && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
            <dl className="space-y-1.5 border-t border-hairline pt-3 text-[13px]">
              {budgetMode ? (
                <>
                  <Line label={`Budget ${fmtDay(s.last)} – ${fmtDay(periodEnd)}`} value={money.rp(s.budget)} />
                  <Line label="Spent before today" value={`${money.hidden ? '' : '− '}${money.rp(s.spentBefore)}`} />
                </>
              ) : (
                <>
                  <Line label="In your accounts at the start of today" value={money.rp(s.available + s.reserved)} />
                  <Line label="Bills due before payday" value={`${money.hidden ? '' : '− '}${money.rp(s.billsDue)}`} />
                  <Line label="Still to save for goals this month" value={`${money.hidden ? '' : '− '}${money.rp(s.goalsDue)}`} />
                </>
              )}
              <Line label={budgetMode ? 'Left at the start of today' : `Free until ${until}`} value={money.rp(s.available)} strong />
              <Line label={`÷ ${s.daysLeft} day${s.daysLeft === 1 ? '' : 's'}`} value={`${money.rp(s.perDay)} / day`} strong />
            </dl>
            <div className="mt-3 flex flex-wrap gap-x-5">
              <button type="button" onClick={onSetPayday} className="flex min-h-10 items-center gap-1.5 text-[13px] font-medium text-accent-ink">
                <Ico icon={Edit2} size={15} color="var(--accent-ink)" />
                {payday > 1 ? `Payday: ${until}` : 'Set your payday'}
              </button>
              <button type="button" onClick={onSetBudget} className="flex min-h-10 items-center gap-1.5 text-[13px] font-medium text-accent-ink">
                <Ico icon={Edit2} size={15} color="var(--accent-ink)" />
                {budget > 0 ? `Budget: ${money.rp(budget)}` : 'Set a spending budget'}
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
