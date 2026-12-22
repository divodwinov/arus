import { Trash } from 'iconsax-react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useMemo, useState } from 'react'
import { db, type Debt, type DebtKind } from '../db/db'
import { deleteBill, deleteDebt, saveBill, saveDebt } from '../db/ops'
import { AccountPicker } from '../components/AccountPicker'
import { Chip } from '../components/ui/Chip'
import { FieldGroup, FieldRow, MoneyInput, PillButton, TextInput } from '../components/ui/Form'
import { SegmentedControl } from '../components/ui/SegmentedControl'
import { Sheet, SheetHeader, SheetTextButton } from '../components/ui/Sheet'
import { useToast } from '../components/ui/Toast'
import { useAccounts, useBalances, useCategories, useDebtTxs } from '../hooks/data'
import { initialPaidThrough } from '../lib/bills'
import { debtProgress, DEBT_KIND_LABEL } from '../lib/debts'
import { formatRp } from '../lib/format'
import { categoryIcon, Ico } from '../lib/icons'

export interface DebtFormOpts {
  debt?: Debt
}

const KINDS: DebtKind[] = ['loan', 'card', 'paylater', 'personal']
const ordinal = (n: number) => `${n}${n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th'}`

/** New / edit a debt, with an optional monthly instalment that becomes a bill (reminder + one-tap Paid). */
export function DebtForm({ open, opts, onClose, onNewAccount }: { open: boolean; opts: DebtFormOpts; onClose: () => void; onNewAccount: (cb: (id: number) => void) => void }) {
  const toast = useToast()
  const categories = useCategories()
  const accounts = useAccounts()
  const balances = useBalances()
  const debtTxs = useDebtTxs()
  const editing = opts.debt
  const bill = useLiveQuery(async () => (editing ? ((await db.bills.filter((b) => b.debtId === editing.id).first()) ?? null) : null), [editing?.id])
  const cats = useMemo(() => categories.filter((c) => c.type === 'expense'), [categories])

  const [name, setName] = useState(editing?.name ?? '')
  const [kind, setKind] = useState<DebtKind>(editing?.kind ?? 'loan')
  const [total, setTotal] = useState(editing?.total ?? 0)
  const [startPaid, setStartPaid] = useState(editing?.startPaid ?? 0)
  const [categoryId, setCategoryId] = useState<number | null>(editing ? editing.categoryId : null)
  const [accountId, setAccountId] = useState<number | null>(editing?.accountId ?? null)
  const [monthly, setMonthly] = useState(0)
  const [dueDay, setDueDay] = useState(new Date().getDate())
  const [confirmDelete, setConfirmDelete] = useState(false)

  // a new debt goes to "Installments & Cards" when that category exists
  useEffect(() => {
    if (!editing && categoryId == null) setCategoryId(cats.find((c) => /instal|cicil/i.test(c.name))?.id ?? null)
  }, [cats, editing, categoryId])
  // the instalment comes from its bill
  useEffect(() => {
    if (bill) {
      setMonthly(bill.amount)
      setDueDay(bill.dueDay)
    }
  }, [bill])

  const paidInArus = editing ? debtProgress({ ...editing, startPaid: 0 }, debtTxs).paid : 0
  const left = Math.max(0, total - startPaid - paidInArus)
  const valid = name.trim().length > 0 && total > 0

  const save = async () => {
    if (!valid) return
    const id = await saveDebt({ id: editing?.id, name: name.trim(), kind, total, startPaid, categoryId, accountId, sample: editing?.sample })
    if (monthly > 0) {
      await saveBill({
        id: bill?.id,
        name: name.trim(),
        amount: monthly,
        dueDay,
        categoryId,
        accountId,
        paidThrough: bill && bill.dueDay === dueDay ? bill.paidThrough : initialPaidThrough(dueDay),
        active: left > 0,
        debtId: id,
        sample: editing?.sample,
      })
    } else if (bill) await deleteBill(bill.id)
    onClose()
    toast({ message: `${editing ? 'Updated' : 'Added'} · ${name.trim()}` })
  }

  const remove = async () => {
    if (!editing) return
    if (!confirmDelete) return setConfirmDelete(true)
    await deleteDebt(editing.id)
    onClose()
    toast({ message: `Deleted · ${editing.name}` })
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      label={editing ? 'Edit debt' : 'New debt'}
      header={
        <SheetHeader
          left={<SheetTextButton onClick={onClose}>Cancel</SheetTextButton>}
          title={editing ? 'Edit debt' : 'New debt'}
          right={
            <SheetTextButton strong disabled={!valid} onClick={save}>
              Save
            </SheetTextButton>
          }
        />
      }
    >
      <div className="space-y-5 px-5 pt-2 pb-8">
        <div className="glass rounded-[14px] px-4 py-1">
          <TextInput value={name} onChange={(e) => setName(e.target.value)} placeholder="KPR, motor loan, credit card…" className="text-[18px]! font-semibold" />
        </div>

        <SegmentedControl
          value={kind}
          onChange={setKind}
          options={KINDS.map((k) => ({ value: k, label: DEBT_KIND_LABEL[k] }))}
          className="[&_button]:px-1.5 [&_button]:text-[13px] [&_button]:whitespace-nowrap"
        />

        <section>
          <FieldGroup>
            <FieldRow label="Total owed">
              <MoneyInput value={total} onChange={setTotal} />
            </FieldRow>
            <FieldRow label="Already repaid">
              <MoneyInput value={startPaid} onChange={setStartPaid} />
            </FieldRow>
          </FieldGroup>
          <p className="mt-2 px-1 text-[12px] leading-relaxed text-ink-3">
            {total > 0 ? (
              <>
                <span className="font-medium text-ink-2">{formatRp(left)}</span> left to pay
                {paidInArus > 0 ? ` (${formatRp(paidInArus)} paid in Arus)` : ''}.{' '}
              </>
            ) : null}
            Payments recorded as an expense on this debt lower what's left.
          </p>
        </section>

        <section>
          <FieldGroup>
            <FieldRow label="Instalment">
              <MoneyInput value={monthly} onChange={setMonthly} />
            </FieldRow>
            {monthly > 0 && (
              <FieldRow label="Due every">
                <select
                  value={dueDay}
                  onChange={(e) => setDueDay(Number(e.target.value))}
                  aria-label="Due day of the month"
                  className="num w-full appearance-none bg-transparent py-3 text-[16px] text-ink outline-none"
                >
                  {Array.from({ length: 31 }, (_, i) => i + 1).map((d) => (
                    <option key={d} value={d}>
                      {ordinal(d)} of the month{d > 28 ? ' (or last day)' : ''}
                    </option>
                  ))}
                </select>
              </FieldRow>
            )}
          </FieldGroup>
          <p className="mt-2 px-1 text-[12px] leading-relaxed text-ink-3">
            Optional, per month. Adds it to Monthly bills: a reminder before it's due and one tap to mark it paid. It stops once the debt is paid off.
          </p>
        </section>

        <section>
          <p className="mb-2 px-1 text-[13px] text-ink-2">Payments go to category</p>
          <div className="flex flex-wrap gap-2">
            {cats.map((c) => (
              <Chip
                key={c.id}
                label={c.name}
                icon={categoryIcon(c.icon)}
                color={c.color}
                selected={categoryId === c.id}
                onClick={() => setCategoryId(categoryId === c.id ? null : c.id)}
              />
            ))}
          </div>
        </section>

        <AccountPicker
          label="Usually paid from"
          accounts={accounts}
          balances={balances.byAccount}
          value={accountId}
          onChange={setAccountId}
          onNew={() => onNewAccount(setAccountId)}
          allowNone
        />

        {editing && (
          <div>
            <PillButton tone="danger" onClick={remove}>
              <Ico icon={Trash} size={20} />
              {confirmDelete ? 'Tap again to delete' : 'Delete debt'}
            </PillButton>
            <p className="mt-2 px-1 text-center text-[12px] text-ink-3">Payments already recorded stay in Activity.</p>
          </div>
        )}
      </div>
    </Sheet>
  )
}
