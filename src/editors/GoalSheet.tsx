import { Award, MoneyRecive, MoneySend } from 'iconsax-react'
import { useMemo } from 'react'
import type { Goal, Transaction } from '../db/db'
import { GoalRing } from '../components/GoalRing'
import { TxRow } from '../components/TxRow'
import { Sheet, SheetHeader, SheetTextButton } from '../components/ui/Sheet'
import { useAccounts, useGoals, useGoalTxs } from '../hooks/data'
import { formatPercent, formatRp, formatRpShort, monthShort } from '../lib/format'
import { goalProgress, STATUS_LABEL, type GoalStatus } from '../lib/goals'
import { Ico } from '../lib/icons'
import type { GoalDir } from './GoalMoneySheet'

export const STATUS_TONE: Record<GoalStatus, string> = {
  done: 'bg-income/16 text-income-ink',
  onTrack: 'bg-income/16 text-income-ink',
  behind: 'bg-[#F2A20C24] text-[#D98E04]',
  overdue: 'bg-expense/14 text-expense-ink',
  open: 'bg-ink/8 text-ink-2',
}

const monthYear = (d: Date) => `${monthShort(d.getMonth())} ${d.getFullYear()}`

/** One goal: progress, what to save each month, deposit / withdraw and its history. */
export function GoalSheet({
  open,
  goalId,
  onClose,
  onEdit,
  onMoney,
  onOpenTx,
}: {
  open: boolean
  goalId: number | null
  onClose: () => void
  onEdit: (g: Goal) => void
  onMoney: (g: Goal, dir: GoalDir, amount?: number) => void
  onOpenTx: (g: Goal, tx: Transaction) => void
}) {
  const goals = useGoals()
  const txs = useGoalTxs()
  const accounts = useAccounts()
  const accMap = useMemo(() => new Map(accounts.map((a) => [a.id, a])), [accounts])
  const goal = goals.find((g) => g.id === goalId)
  const history = useMemo(() => txs.filter((t) => t.goalId === goalId).sort((a, b) => b.date - a.date), [txs, goalId])

  if (!goal) return <Sheet open={false} onClose={onClose}>{null}</Sheet>
  const p = goalProgress(goal, txs)
  const done = p.status === 'done'
  const leftThisMonth = p.perMonth != null ? Math.max(p.perMonth - p.thisMonth, 0) : 0

  return (
    <Sheet
      open={open}
      onClose={onClose}
      label={goal.name}
      header={
        <SheetHeader
          left={<SheetTextButton onClick={onClose}>Close</SheetTextButton>}
          title={goal.name}
          right={<SheetTextButton onClick={() => onEdit(goal)}>Edit</SheetTextButton>}
        />
      }
    >
      <div className="space-y-4 px-5 pt-2 pb-8">
        {/* progress */}
        <div className="glass flex items-center gap-4 rounded-[18px] p-4">
          <GoalRing pct={p.pct} color={goal.color} size={112}>
            <p className="num text-[24px] leading-none font-bold text-ink">{formatPercent(Math.floor(p.pct))}</p>
            <p className="mt-1 text-[11px] text-ink-3">saved</p>
          </GoalRing>
          <div className="min-w-0 flex-1">
            <span className={`inline-block rounded-full px-2.5 py-0.5 text-[12px] font-semibold ${STATUS_TONE[p.status]}`}>{STATUS_LABEL[p.status]}</span>
            <p className="num mt-2 truncate text-[22px] leading-tight font-bold text-ink">{formatRp(p.saved)}</p>
            <p className="num truncate text-[13px] text-ink-3">of {formatRp(goal.target)}</p>
            {!done && <p className="num mt-1 truncate text-[13px] text-ink-2">{formatRp(p.remaining)} to go</p>}
          </div>
        </div>

        {done ? (
          <div className="flex items-start gap-3 rounded-[14px] px-4 py-3" style={{ background: `color-mix(in srgb, ${goal.color} 14%, transparent)` }}>
            <Ico icon={Award} size={24} color={goal.color} className="shrink-0" />
            <p className="text-[14px] leading-snug text-ink">
              Goal reached. When you spend it, withdraw the money back to an account first, then record the purchase as usual.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2.5">
            <div className="glass rounded-[14px] p-3">
              <p className="text-[13px] text-ink-2">{p.perMonth != null ? 'Each month' : 'Finish around'}</p>
              <p className="num mt-1 truncate text-[16px] font-bold text-ink">
                {p.perMonth != null ? formatRp(p.perMonth) : p.eta ? monthYear(p.eta) : '—'}
              </p>
              <p className="num truncate text-[12px] text-ink-3">
                {p.perMonth != null
                  ? leftThisMonth > 0
                    ? `${formatRpShort(leftThisMonth)} left this month`
                    : 'Done for this month'
                  : p.eta
                    ? 'at your recent pace'
                    : 'deposit to see a pace'}
              </p>
            </div>
            <div className="glass rounded-[14px] p-3">
              <p className="text-[13px] text-ink-2">Target date</p>
              <p className="num mt-1 truncate text-[16px] font-bold text-ink">{goal.deadline != null ? monthYear(new Date(goal.deadline)) : 'None'}</p>
              <p className="num truncate text-[12px] text-ink-3">
                {p.monthsLeft != null ? (p.monthsLeft > 0 ? `${p.monthsLeft} month${p.monthsLeft === 1 ? '' : 's'} incl. this one` : 'Deadline passed') : 'Save at your own pace'}
              </p>
            </div>
          </div>
        )}

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => onMoney(goal, 'withdraw')}
            disabled={p.saved <= 0}
            className="glass flex min-h-12 items-center justify-center gap-2 rounded-full text-[15px] font-semibold text-ink disabled:opacity-40"
          >
            <Ico icon={MoneyRecive} size={20} />
            Withdraw
          </button>
          <button
            type="button"
            onClick={() => onMoney(goal, 'invest', !done && leftThisMonth > 0 ? leftThisMonth : undefined)}
            className="flex min-h-12 items-center justify-center gap-2 rounded-full bg-accent-ink text-[15px] font-semibold text-on-accent"
          >
            <Ico icon={MoneySend} size={20} />
            Deposit
          </button>
        </div>

        <section>
          <p className="mb-1 px-1 text-[13px] text-ink-2">History</p>
          <div className="glass divide-y divide-hairline rounded-[14px] px-4">
            {history.map((t) => (
              <TxRow key={t.id} tx={t} accounts={accMap} onClick={() => onOpenTx(goal, t)} />
            ))}
            {goal.startAmount > 0 && (
              <div className="flex min-h-[56px] items-center justify-between gap-3 py-2">
                <p className="text-[14px] text-ink-2">Saved before Arus</p>
                <p className="num text-[15px] font-bold text-ink">{formatRp(goal.startAmount)}</p>
              </div>
            )}
            {history.length === 0 && goal.startAmount === 0 && <p className="py-5 text-center text-[14px] text-ink-3">No deposits yet</p>}
          </div>
        </section>
      </div>
    </Sheet>
  )
}
