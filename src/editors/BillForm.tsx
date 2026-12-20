import { Trash } from 'iconsax-react'
import { useMemo, useState } from 'react'
import type { Bill } from '../db/db'
import { deleteBill, saveBill } from '../db/ops'
import { AccountPicker } from '../components/AccountPicker'
import { Chip } from '../components/ui/Chip'
import { FieldGroup, FieldRow, MoneyInput, PillButton, TextInput, Toggle } from '../components/ui/Form'
import { Sheet, SheetHeader, SheetTextButton } from '../components/ui/Sheet'
import { useToast } from '../components/ui/Toast'
import { useAccounts, useBalances, useCategories } from '../hooks/data'
import { billStatus, dueLabel, initialPaidThrough } from '../lib/bills'
import { categoryIcon, Ico } from '../lib/icons'

export interface BillFormOpts {
  bill?: Bill
}

const TEMPLATES: [string, string][] = [
  ['Rent', 'Home & Living'],
  ['PLN Electricity', 'Bills & Utilities'],
  ['Internet', 'Bills & Utilities'],
  ['Phone plan', 'Bills & Utilities'],
  ['BPJS Health', 'Health'],
  ['Netflix', 'Entertainment'],
  ['Spotify', 'Entertainment'],
  ['Instalment', 'Installments & Cards'],
]

const ordinal = (n: number) => `${n}${n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th'}`

export function BillForm({ open, opts, onClose, onNewAccount }: { open: boolean; opts: BillFormOpts; onClose: () => void; onNewAccount: (cb: (id: number) => void) => void }) {
  const toast = useToast()
  const categories = useCategories()
  const accounts = useAccounts()
  const balances = useBalances()
  const editing = opts.bill
  const [name, setName] = useState(editing?.name ?? '')
  const [amount, setAmount] = useState(editing?.amount ?? 0)
  const [dueDay, setDueDay] = useState(editing?.dueDay ?? new Date().getDate())
  const [categoryId, setCategoryId] = useState<number | null>(editing?.categoryId ?? null)
  const [accountId, setAccountId] = useState<number | null>(editing?.accountId ?? null)
  const [active, setActive] = useState(editing?.active ?? true)
  const [confirmDelete, setConfirmDelete] = useState(false)

  const cats = useMemo(() => categories.filter((c) => c.type === 'expense'), [categories])
  const valid = name.trim().length > 0 && amount > 0
  // a changed due day keeps the months already paid
  const paidThrough = editing?.paidThrough ?? initialPaidThrough(dueDay)
  const status = billStatus({ paidThrough, dueDay })

  const save = async () => {
    if (!valid) return
    await saveBill({ id: editing?.id, name: name.trim(), amount, dueDay, categoryId, accountId, paidThrough, active, sample: editing?.sample })
    onClose()
    toast({ message: `${editing ? 'Updated' : 'Added'} · ${name.trim()}` })
  }

  const remove = async () => {
    if (!editing) return
    if (!confirmDelete) return setConfirmDelete(true)
    await deleteBill(editing.id)
    onClose()
    toast({ message: `Deleted · ${editing.name}` })
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      label={editing ? 'Edit bill' : 'New bill'}
      header={
        <SheetHeader
          left={<SheetTextButton onClick={onClose}>Cancel</SheetTextButton>}
          title={editing ? 'Edit bill' : 'New monthly bill'}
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
          <TextInput value={name} onChange={(e) => setName(e.target.value)} placeholder="Rent, electricity, Netflix…" className="text-[18px]! font-semibold" />
        </div>

        {!editing && (
          <div className="-mx-5 -mt-2 flex gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none]">
            {TEMPLATES.map(([t, cat]) => (
              <button
                key={t}
                type="button"
                onClick={() => {
                  setName(t)
                  setCategoryId(cats.find((c) => c.name === cat)?.id ?? null)
                }}
                className="glass min-h-9 shrink-0 rounded-full px-3.5 text-[13px] text-ink-2"
              >
                {t}
              </button>
            ))}
          </div>
        )}

        <FieldGroup>
          <FieldRow label="Amount">
            <MoneyInput value={amount} onChange={setAmount} />
          </FieldRow>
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
        </FieldGroup>
        {active && <p className="-mt-3 px-1 text-[12px] text-ink-3">Next: {dueLabel(status).replace(/^Due /, '')}</p>}

        <section>
          <p className="mb-2 px-1 text-[13px] text-ink-2">Category</p>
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
          <FieldGroup>
            <div className="flex min-h-[56px] items-center gap-3">
              <span className="flex-1 text-[15px] text-ink">Remind me & count it</span>
              <Toggle checked={active} onChange={setActive} label="Active" />
            </div>
          </FieldGroup>
        )}

        {editing && (
          <div>
            <PillButton tone="danger" onClick={remove}>
              <Ico icon={Trash} size={20} />
              {confirmDelete ? 'Tap again to delete' : 'Delete bill'}
            </PillButton>
            <p className="mt-2 px-1 text-center text-[12px] text-ink-3">Payments already recorded stay in Activity.</p>
          </div>
        )}
      </div>
    </Sheet>
  )
}
