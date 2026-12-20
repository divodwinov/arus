import { Add, ArrowSwapHorizontal, Trash } from 'iconsax-react'
import { useState } from 'react'
import type { Account, AccountKind } from '../db/db'
import { deleteAccount, saveAccount } from '../db/ops'
import { FieldGroup, FieldRow, MoneyInput, PillButton, TextInput } from '../components/ui/Form'
import { SegmentedControl } from '../components/ui/SegmentedControl'
import { Sheet, SheetHeader, SheetTextButton } from '../components/ui/Sheet'
import { useToast } from '../components/ui/Toast'
import { useBalances } from '../hooks/data'
import { ACCOUNT_COLORS, KIND_LABEL } from '../lib/accounts'
import { formatRp } from '../lib/format'
import { Ico } from '../lib/icons'

export interface AccountOpenOpts {
  account?: Account
  /** preset for a new account */
  kind?: AccountKind
  onCreated?: (id: number) => void
}

interface Props {
  open: boolean
  opts: AccountOpenOpts
  onClose: () => void
  onTransfer: (account: Account) => void
  onNewTx: (account: Account) => void
}

export function AccountForm({ open, opts, onClose, onTransfer, onNewTx }: Props) {
  const toast = useToast()
  const editing = opts.account
  const balances = useBalances()
  const [name, setName] = useState(editing?.name ?? '')
  const [kind, setKind] = useState<AccountKind>(editing?.kind ?? opts.kind ?? 'bank')
  const [opening, setOpening] = useState(editing?.openingBalance ?? 0)
  const [color, setColor] = useState(editing?.color ?? ACCOUNT_COLORS[0])
  const [confirmDelete, setConfirmDelete] = useState(false)

  const valid = name.trim().length > 0
  const balance = editing ? (balances.byAccount.get(editing.id) ?? editing.openingBalance) : opening
  // balance after the edit = current balance shifted by the change in starting balance
  const nextBalance = editing ? balance - editing.openingBalance + opening : opening

  const save = async () => {
    if (!valid) return
    const id = await saveAccount({ id: editing?.id, name: name.trim(), kind, color, openingBalance: opening, sample: editing?.sample })
    onClose()
    if (!editing) opts.onCreated?.(id)
    toast({ message: `${editing ? 'Updated' : 'Added'} · ${name.trim()} · ${formatRp(nextBalance)}` })
  }

  const remove = async () => {
    if (!editing) return
    if (!confirmDelete) return setConfirmDelete(true)
    await deleteAccount(editing.id)
    onClose()
    toast({ message: `Deleted · ${editing.name}` })
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      label={editing ? 'Edit account' : 'New account'}
      header={
        <SheetHeader
          left={<SheetTextButton onClick={onClose}>Cancel</SheetTextButton>}
          title={editing ? 'Account' : 'New account'}
          right={
            <SheetTextButton strong disabled={!valid} onClick={save}>
              Save
            </SheetTextButton>
          }
        />
      }
    >
      <div className="space-y-5 px-5 pt-2 pb-8">
        {editing && (
          <div className="hero rounded-[26px] p-5">
            <p className="text-[13px] text-ink-2">
              {editing.name} · {KIND_LABEL[editing.kind]}
            </p>
            <p className="num mt-1 text-[30px] leading-tight font-semibold">{formatRp(balance)}</p>
            <p className="num mt-0.5 text-[13px] text-ink-2">Starting balance {formatRp(editing.openingBalance)}</p>
            <div className="mt-4 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => onTransfer(editing)}
                className="flex min-h-11 items-center justify-center gap-1.5 rounded-full bg-accent-ink text-[14px] font-semibold text-on-accent"
              >
                <Ico icon={ArrowSwapHorizontal} size={18} variant="Linear" />
                Transfer
              </button>
              <button
                type="button"
                onClick={() => onNewTx(editing)}
                className="hero-tile flex min-h-11 items-center justify-center gap-1.5 rounded-full text-[14px] font-semibold text-ink"
              >
                <Ico icon={Add} size={18} variant="Linear" />
                Transaction
              </button>
            </div>
          </div>
        )}

        <SegmentedControl<AccountKind>
          value={kind}
          onChange={setKind}
          options={[
            { value: 'bank', label: 'Bank' },
            { value: 'ewallet', label: 'E-wallet' },
            { value: 'cash', label: 'Cash' },
          ]}
        />

        <FieldGroup>
          <FieldRow label="Name">
            <TextInput
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={kind === 'bank' ? 'e.g. BCA, Jago, Mandiri' : kind === 'ewallet' ? 'e.g. GoPay, OVO, DANA' : 'e.g. Wallet'}
            />
          </FieldRow>
          <FieldRow label="Starting">
            <MoneyInput value={opening} onChange={setOpening} />
          </FieldRow>
        </FieldGroup>
        <p className="-mt-3 px-1 text-[12px] leading-relaxed text-ink-3">
          The balance before you started recording in Arus. After that, every transaction you link to this account updates it
          automatically.
          {editing && opening !== editing.openingBalance && (
            <span className="num mt-1 block font-medium text-ink-2">New balance: {formatRp(nextBalance)}</span>
          )}
        </p>

        <section>
          <p className="mb-2 px-1 text-[13px] font-medium text-ink-2">Color</p>
          <div className="flex flex-wrap gap-2.5">
            {ACCOUNT_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                aria-label={`Color ${c}`}
                aria-pressed={color === c}
                onClick={() => setColor(c)}
                className="h-8 w-8 rounded-full"
                style={{ background: c, boxShadow: color === c ? `0 0 0 3px var(--bg), 0 0 0 5px ${c}` : undefined }}
              />
            ))}
          </div>
        </section>

        {editing && (
          <>
            <PillButton tone="danger" onClick={remove}>
              <Ico icon={Trash} size={20} />
              {confirmDelete ? 'Tap again to delete' : 'Delete account'}
            </PillButton>
            {confirmDelete && (
              <p className="-mt-3 px-1 text-center text-[12px] text-ink-3">Its transactions are kept, but no longer linked to an account.</p>
            )}
          </>
        )}
      </div>
    </Sheet>
  )
}
