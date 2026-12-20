import { Trash } from 'iconsax-react'
import { useState } from 'react'
import { setSetting, type Goal, type Transaction } from '../db/db'
import { deleteTransaction, saveTransaction } from '../db/ops'
import { AccountPicker } from '../components/AccountPicker'
import { CategoryBadge } from '../components/ui/CategoryBadge'
import { FieldGroup, FieldRow, PillButton, TextInput } from '../components/ui/Form'
import { applyKey, Keypad } from '../components/ui/Keypad'
import { SegmentedControl } from '../components/ui/SegmentedControl'
import { Sheet, SheetHeader, SheetTextButton } from '../components/ui/Sheet'
import { useToast } from '../components/ui/Toast'
import { useAccounts, useBalances, useGoalTxs, useSetting } from '../hooks/data'
import { formatRp, formatRpShort } from '../lib/format'
import { goalProgress } from '../lib/goals'
import { Ico } from '../lib/icons'

export type GoalDir = 'invest' | 'withdraw'

export interface GoalMoneyOpts {
  goal?: Goal
  dir?: GoalDir
  /** an existing deposit/withdrawal to edit */
  tx?: Transaction
  /** prefill the amount */
  amount?: number
}

const pad = (n: number) => String(n).padStart(2, '0')
const dateStr = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
const timeStr = (d: Date) => `${pad(d.getHours())}:${pad(d.getMinutes())}`

/** Put money into a savings goal from an account, or take it back out. */
export function GoalMoneySheet({ open, opts, onClose, onNewAccount }: { open: boolean; opts: GoalMoneyOpts; onClose: () => void; onNewAccount: (onCreated: (id: number) => void) => void }) {
  const toast = useToast()
  const accounts = useAccounts()
  const balances = useBalances()
  const txs = useGoalTxs()
  const lastAccountId = useSetting<number | null>('lastAccountId', null)
  const editing = opts.tx
  const goal = opts.goal
  const [dir, setDir] = useState<GoalDir>(editing ? (editing.type as GoalDir) : (opts.dir ?? 'invest'))
  const [digits, setDigits] = useState(editing ? String(editing.amount) : opts.amount ? String(opts.amount) : '')
  const initialAcc = editing ? (editing.accountId ?? null) : (accounts.find((a) => a.id === lastAccountId)?.id ?? accounts[0]?.id ?? null)
  const [accountId, setAccountId] = useState<number | null>(initialAcc)
  const initDate = new Date(editing?.date ?? Date.now())
  const [date, setDate] = useState(dateStr(initDate))
  const [time, setTime] = useState(timeStr(initDate))
  const [confirmDelete, setConfirmDelete] = useState(false)

  if (!goal) return null
  const amount = Number(digits) || 0
  // progress without the transaction being edited
  const others = editing ? txs.filter((t) => t.id !== editing.id) : txs
  const p = goalProgress(goal, others)
  const after = p.saved + (dir === 'invest' ? amount : -amount)
  const tooMuch = dir === 'withdraw' && amount > p.saved
  const valid = amount > 0 && !tooMuch && (accountId !== null || accounts.length === 0)
  const tone = dir === 'invest' ? 'text-accent-ink' : 'text-income-ink'

  const quick: [string, number][] =
    dir === 'invest'
      ? [
          ...(p.perMonth && p.perMonth > p.thisMonth ? ([[`This month`, p.perMonth - p.thisMonth]] as [string, number][]) : []),
          ...(p.remaining > 0 ? ([[`All the rest`, p.remaining]] as [string, number][]) : []),
        ]
      : p.saved > 0
        ? [[`Everything`, p.saved]]
        : []

  const save = async () => {
    if (!valid) return
    const when = new Date(`${date}T${time || '12:00'}`).getTime()
    await saveTransaction({
      id: editing?.id,
      amount,
      type: dir,
      date: when,
      merchant: goal.name,
      note: editing?.note ?? '',
      categoryId: null,
      goalId: goal.id,
      accountId,
      source: editing?.source ?? 'manual',
      createdAt: editing?.createdAt ?? Date.now(),
      sample: editing?.sample,
    })
    if (accountId != null) void setSetting('lastAccountId', accountId)
    onClose()
    const reached = dir === 'invest' && p.saved < goal.target && after >= goal.target
    toast({ message: reached ? `Goal reached · ${goal.name}` : `${dir === 'invest' ? 'Deposited' : 'Withdrew'} ${formatRp(amount)} · ${goal.name}` })
  }

  const remove = async () => {
    if (!editing) return
    if (!confirmDelete) return setConfirmDelete(true)
    await deleteTransaction(editing.id)
    onClose()
    toast({ message: `Deleted · ${formatRp(editing.amount)} · ${goal.name}` })
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      label={dir === 'invest' ? 'Deposit to goal' : 'Withdraw from goal'}
      header={
        <SheetHeader
          left={<SheetTextButton onClick={onClose}>Cancel</SheetTextButton>}
          title={goal.name}
          right={
            <SheetTextButton strong disabled={!valid} onClick={save}>
              Save
            </SheetTextButton>
          }
        />
      }
    >
      <div className="space-y-4 px-5 pt-1 pb-8">
        <SegmentedControl<GoalDir>
          value={dir}
          onChange={setDir}
          options={[
            { value: 'invest', label: 'Deposit' },
            { value: 'withdraw', label: 'Withdraw' },
          ]}
        />

        <div className="py-1 text-center">
          <p className={`num flex items-baseline justify-center gap-2 font-bold tracking-[-0.02em] ${tone}`}>
            <span className="text-[22px] opacity-60">Rp</span>
            <span className={`text-[44px] leading-none ${amount ? '' : 'opacity-30'}`}>{amount.toLocaleString('en-US')}</span>
          </p>
          <p className={`num mt-2 flex items-center justify-center gap-1.5 text-[12px] ${tooMuch ? 'text-expense-ink' : 'text-ink-3'}`}>
            <CategoryBadge icon={goal.icon} color={goal.color} size={20} />
            {tooMuch ? `Only ${formatRp(p.saved)} saved in this goal` : `${formatRp(p.saved)} → ${formatRp(Math.max(after, 0))} of ${formatRp(goal.target)}`}
          </p>
        </div>

        {quick.length > 0 && (
          <div className="flex justify-center gap-2">
            {quick.map(([label, n]) => (
              <button
                key={label}
                type="button"
                onClick={() => setDigits(String(n))}
                className="glass flex min-h-9 items-center gap-1.5 rounded-full px-3.5 text-[13px] whitespace-nowrap text-ink-2"
              >
                {label} <span className="num font-semibold text-ink">{formatRpShort(n)}</span>
              </button>
            ))}
          </div>
        )}

        <Keypad onKey={(k) => setDigits((d) => applyKey(d, k))} />

        <AccountPicker
          label={dir === 'invest' ? 'From account' : 'Back to account'}
          accounts={accounts}
          balances={balances.byAccount}
          value={accountId}
          onChange={setAccountId}
          onNew={() => onNewAccount((id) => setAccountId(id))}
        />

        <FieldGroup>
          <FieldRow label="Date">
            <TextInput type="date" value={date} max={dateStr(new Date())} onChange={(e) => setDate(e.target.value)} className="num" />
          </FieldRow>
          <FieldRow label="Time">
            <TextInput type="time" value={time} onChange={(e) => setTime(e.target.value)} className="num" />
          </FieldRow>
        </FieldGroup>

        <p className="px-1 text-[12px] leading-relaxed text-ink-3">
          {dir === 'invest'
            ? 'The money leaves the account and is kept in this goal. It still counts in your total wealth.'
            : 'The money goes back into the account.'}
        </p>

        {editing && (
          <PillButton tone="danger" onClick={remove}>
            <Ico icon={Trash} size={20} />
            {confirmDelete ? 'Tap again to delete' : `Delete this ${editing.type === 'invest' ? 'deposit' : 'withdrawal'}`}
          </PillButton>
        )}
      </div>
    </Sheet>
  )
}
