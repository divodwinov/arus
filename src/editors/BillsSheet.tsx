import { Add, TickCircle } from 'iconsax-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import type { Bill } from '../db/db'
import { payBill, undoPayBill } from '../db/ops'
import { CategoryBadge } from '../components/ui/CategoryBadge'
import { FieldGroup, FieldRow, MoneyInput } from '../components/ui/Form'
import { useMoney } from '../components/ui/Hideable'
import { Sheet, SheetHeader, SheetTextButton } from '../components/ui/Sheet'
import { useToast } from '../components/ui/Toast'
import { useBills, useCategoryMap } from '../hooks/data'
import { billStatus, dueLabel, sortBills, type BillStatus } from '../lib/bills'
import { formatRp } from '../lib/format'
import { Ico } from '../lib/icons'
import { hapticSuccess } from '../lib/native'
import { setSetting } from '../db/db'

/** Mark a bill paid: records the expense, moves the bill to next month, offers Undo. */
export function usePayBill() {
  const toast = useToast()
  return useCallback(
    async (bill: Bill) => {
      const undo = await payBill(bill)
      hapticSuccess()
      toast({ message: `Paid · ${bill.name} · ${formatRp(bill.amount)}`, action: { label: 'Undo', onClick: () => void undoPayBill(bill.id, undo) } }, 5000)
    },
    [toast],
  )
}

export const stateColor = (s: BillStatus) =>
  s.state === 'overdue' ? 'text-expense-ink' : s.state === 'today' || s.state === 'tomorrow' ? 'text-[#B7791F] [.dark_&]:text-[#F6C453]' : 'text-ink-3'

/** One bill: icon, name, when it's due, amount, and a Pay button when it's close. */
export function BillRow({ bill, onOpen, onPay, now = new Date() }: { bill: Bill; onOpen: () => void; onPay: () => void; now?: Date }) {
  const money = useMoney()
  const catMap = useCategoryMap()
  const cat = bill.categoryId != null ? catMap.get(bill.categoryId) : undefined
  const s = billStatus(bill, now)
  const payable = bill.active && s.daysUntil <= 7
  return (
    <div className="flex min-h-[64px] items-center gap-3 py-2">
      <button type="button" onClick={onOpen} className="flex min-w-0 flex-1 items-center gap-3 text-left">
        <CategoryBadge icon={cat?.icon ?? 'Calendar'} color={cat?.color ?? '#94A3B8'} size={42} />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[15px] font-medium text-ink">{bill.name}</span>
          <span className={`block truncate text-[12px] ${bill.active ? stateColor(s) : 'text-ink-3'}`}>
            {bill.active ? dueLabel(s) : 'Paused'}
            {s.unpaid > 1 && bill.active ? ` · ${s.unpaid} months unpaid` : ''}
          </span>
        </span>
        <span className="num shrink-0 text-[15px] font-semibold text-ink">{money.rp(bill.amount)}</span>
      </button>
      {payable && (
        <button
          type="button"
          onClick={onPay}
          className="min-h-9 shrink-0 rounded-full bg-accent-ink px-3.5 text-[13px] font-semibold text-on-accent"
          aria-label={`Mark ${bill.name} paid`}
        >
          Paid
        </button>
      )}
    </div>
  )
}

export function BillsSheet({ open, onClose, onEdit, onNew }: { open: boolean; onClose: () => void; onEdit: (b: Bill) => void; onNew: () => void }) {
  const bills = useBills()
  const pay = usePayBill()
  const sorted = useMemo(() => sortBills(bills.filter((b) => b.active)).concat(bills.filter((b) => !b.active)), [bills])
  const monthly = bills.filter((b) => b.active).reduce((n, b) => n + b.amount, 0)

  return (
    <Sheet
      open={open}
      onClose={onClose}
      label="Monthly bills"
      header={
        <SheetHeader
          left={<SheetTextButton onClick={onClose}>Done</SheetTextButton>}
          title="Monthly bills"
          right={
            <SheetTextButton strong onClick={onNew}>
              Add
            </SheetTextButton>
          }
        />
      }
    >
      <div className="space-y-3 px-5 pt-2 pb-8">
        {bills.length > 0 && (
          <p className="px-1 text-[13px] text-ink-2">
            <span className="num font-semibold text-ink">{formatRp(monthly)}</span> a month in {bills.filter((b) => b.active).length} bills. Tap{' '}
            <b className="font-semibold">Paid</b> when you've paid one: it's recorded as an expense.
          </p>
        )}
        <div className="glass divide-y divide-hairline rounded-[14px] px-4">
          {sorted.map((b) => (
            <BillRow key={b.id} bill={b} onOpen={() => onEdit(b)} onPay={() => void pay(b)} />
          ))}
          {bills.length === 0 && (
            <button type="button" onClick={onNew} className="flex min-h-[72px] w-full items-center gap-3 py-3 text-left">
              <span className="grid h-[42px] w-[42px] shrink-0 place-items-center rounded-full bg-accent/14">
                <Ico icon={Add} size={22} color="var(--accent-ink)" variant="Linear" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[15px] font-medium text-ink">Add your first bill</span>
                <span className="block text-[12px] text-ink-3">Rent, electricity, internet, subscriptions, instalments</span>
              </span>
            </button>
          )}
        </div>
      </div>
    </Sheet>
  )
}

const ordinal = (n: number) => `${n}${n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th'}`
export const paydayLabel = (day: number) => (day > 1 ? `${ordinal(day)} of the month` : 'Not set')

/** Pick the day the salary arrives. 1 = calendar months. */
export function PaydaySheet({ open, value, onClose }: { open: boolean; value: number; onClose: () => void }) {
  const pick = (d: number) => {
    void setSetting('paydayDay', d)
    onClose()
  }
  return (
    <Sheet open={open} onClose={onClose} label="Payday" header={<SheetHeader left={<SheetTextButton onClick={onClose}>Cancel</SheetTextButton>} title="When do you get paid?" />}>
      <div className="space-y-4 px-5 pt-2 pb-8">
        <p className="px-1 text-[14px] leading-relaxed text-ink-2">
          Arus then counts your month from payday to payday, and tells you how much is safe to spend each day until the next one.
        </p>
        <div className="glass grid grid-cols-7 gap-1.5 rounded-[14px] p-2.5">
          {Array.from({ length: 31 }, (_, i) => i + 1).map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => pick(d)}
              className={`num grid aspect-square place-items-center rounded-[10px] text-[15px] ${
                d === value && value > 1 ? 'bg-accent-ink font-semibold text-on-accent' : 'text-ink'
              }`}
            >
              {d}
            </button>
          ))}
        </div>
        <button type="button" onClick={() => pick(1)} className="flex min-h-11 w-full items-center gap-2 px-1 text-left text-[14px] text-ink-2">
          {value <= 1 && <Ico icon={TickCircle} size={18} color="var(--accent-ink)" />}
          No fixed payday: use calendar months
        </button>
        <p className="px-1 text-[12px] text-ink-3">29–31 use the last day of shorter months.</p>
      </div>
    </Sheet>
  )
}

const BUDGET_PRESETS = [1_000_000, 2_000_000, 3_000_000, 5_000_000]

/** How much may be spent from one payday to the next (bills not included). */
export function BudgetSheet({ open, value, onClose }: { open: boolean; value: number; onClose: () => void }) {
  const [amount, setAmount] = useState(value)
  useEffect(() => {
    if (open) setAmount(value)
  }, [open, value])
  const save = (n: number) => {
    void setSetting('spendBudget', Math.max(n, 0))
    onClose()
  }
  return (
    <Sheet
      open={open}
      onClose={onClose}
      label="Spending budget"
      header={
        <SheetHeader
          left={<SheetTextButton onClick={onClose}>Cancel</SheetTextButton>}
          title="Spending budget"
          right={
            <SheetTextButton strong onClick={() => save(amount)}>
              Save
            </SheetTextButton>
          }
        />
      }
    >
      <div className="space-y-4 px-5 pt-2 pb-8">
        <p className="px-1 text-[14px] leading-relaxed text-ink-2">
          How much you allow yourself to spend from one payday to the next. Arus splits what's left over the remaining days, so a day you spend
          less gives the next days more. Bill payments don't count.
        </p>
        <FieldGroup>
          <FieldRow label="Per period">
            <MoneyInput value={amount} onChange={setAmount} />
          </FieldRow>
        </FieldGroup>
        <div className="flex flex-wrap gap-2">
          {BUDGET_PRESETS.map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => setAmount(n)}
              className={`num min-h-9 rounded-full px-3.5 text-[13px] ${amount === n ? 'bg-accent-ink font-semibold text-on-accent' : 'glass text-ink-2'}`}
            >
              {formatRp(n)}
            </button>
          ))}
        </div>
        {value > 0 && (
          <button type="button" onClick={() => save(0)} className="flex min-h-11 items-center px-1 text-left text-[14px] text-ink-2">
            No budget: use what's free in my accounts
          </button>
        )}
      </div>
    </Sheet>
  )
}
