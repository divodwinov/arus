import { useLiveQuery } from 'dexie-react-hooks'
import { Add, ArrowRight, Camera, CloseCircle, ScanBarcode, Trash } from 'iconsax-react'
import { useEffect, useMemo, useState } from 'react'
import { db, setSetting, type Account, type Asset, type Transaction, type TxType } from '../db/db'
import { deleteTransaction, saveTransaction } from '../db/ops'
import { Chip } from '../components/ui/Chip'
import { FieldGroup, FieldRow, PillButton, TextArea, TextInput } from '../components/ui/Form'
import { applyKey, Keypad } from '../components/ui/Keypad'
import { SegmentedControl } from '../components/ui/SegmentedControl'
import { Sheet, SheetHeader, SheetTextButton } from '../components/ui/Sheet'
import { useToast } from '../components/ui/Toast'
import { useAccounts, useBalances, useCategories, useSetting } from '../hooks/data'
import { KIND_ICON } from '../lib/accounts'
import { compressImage, pickFile } from '../lib/files'
import { formatRp } from '../lib/format'
import { categoryIcon, Ico } from '../lib/icons'

export interface TxOpenOpts {
  tx?: Transaction
  prefill?: Partial<Transaction>
  /** shows the "Filled from receipt" banner */
  fromReceipt?: boolean
  /** fields the scanner couldn't find */
  missing?: string[]
  /** the amount was a guess (no "total" line found) */
  lowConfidence?: boolean
}

type Mode = 'expense' | 'income' | 'invest' | 'transfer'

const pad = (n: number) => String(n).padStart(2, '0')
const dateStr = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
const timeStr = (d: Date) => `${pad(d.getHours())}:${pad(d.getMinutes())}`
const EMPTY_ASSETS: Asset[] = []

interface Props {
  open: boolean
  opts: TxOpenOpts
  onClose: () => void
  onNewCategory: (type: 'expense' | 'income' | 'asset', onCreated: (id: number) => void) => void
  onNewAsset: (onCreated: (id: number) => void) => void
  onNewAccount: (onCreated: (id: number) => void) => void
}

export function TxForm({ open, opts, onClose, onNewCategory, onNewAsset, onNewAccount }: Props) {
  const toast = useToast()
  const editing = opts.tx
  const init: Partial<Transaction> = { ...opts.prefill, ...opts.tx }
  const initDate = new Date(init.date ?? Date.now())
  const initType: TxType = init.type ?? 'expense'

  const [mode, setMode] = useState<Mode>(initType === 'invest' || initType === 'withdraw' ? 'invest' : initType)
  const [dir, setDir] = useState<'invest' | 'withdraw'>(initType === 'withdraw' ? 'withdraw' : 'invest')
  const [digits, setDigits] = useState(init.amount ? String(Math.round(init.amount)) : '')
  const [categoryId, setCategoryId] = useState<number | null>(init.categoryId ?? null)
  const [assetId, setAssetId] = useState<number | null>(init.assetId ?? null)
  const [merchant, setMerchant] = useState(init.merchant ?? '')
  const [date, setDate] = useState(dateStr(initDate))
  const [time, setTime] = useState(timeStr(initDate))
  const [note, setNote] = useState(init.note ?? '')
  const [photo, setPhoto] = useState<Blob | undefined>(init.photo)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const accounts = useAccounts()
  const balances = useBalances()
  const lastAccountId = useSetting<number | null>('lastAccountId', null)
  // undefined = not chosen yet → falls back to the last-used account for new transactions
  const [accountPick, setAccountId] = useState<number | null | undefined>(init.accountId ?? (editing ? null : undefined))
  const [toAccountId, setToAccountId] = useState<number | null>(init.toAccountId ?? null)
  const fallbackAccount = accounts.find((a) => a.id === lastAccountId)?.id ?? accounts[0]?.id ?? null
  const accountId = accountPick === undefined ? fallbackAccount : accountPick

  const categories = useCategories()
  const assets = useLiveQuery(() => db.assets.toArray(), [], EMPTY_ASSETS)
  const cats = useMemo(() => categories.filter((c) => c.type === mode), [categories, mode])

  const photoUrl = useMemo(() => (photo ? URL.createObjectURL(photo) : null), [photo])
  useEffect(() => () => void (photoUrl && URL.revokeObjectURL(photoUrl)), [photoUrl])

  const amount = Number(digits) || 0
  const asset = assets.find((a) => a.id === assetId)
  const fromAcc = accounts.find((a) => a.id === accountId)
  const toAcc = accounts.find((a) => a.id === toAccountId)
  const valid =
    amount > 0 && (mode !== 'invest' || !!asset) && (mode !== 'transfer' || (!!fromAcc && !!toAcc && fromAcc.id !== toAcc.id)) && !!date
  const tone = mode === 'income' ? 'text-income-ink' : mode === 'invest' || mode === 'transfer' ? 'text-accent-ink' : 'text-ink'
  /** money flows into the account (income, withdraw) or out of it */
  const inflow = mode === 'income' || (mode === 'invest' && dir === 'withdraw')

  const switchMode = (m: Mode) => {
    setMode(m)
    if (!categories.some((c) => c.id === categoryId && c.type === m)) setCategoryId(null)
  }

  const save = async () => {
    if (!valid) return
    const type: TxType = mode === 'invest' ? dir : mode
    const when = new Date(`${date}T${time || '12:00'}`).getTime()
    const name = mode === 'invest' ? asset!.name : mode === 'transfer' ? `${fromAcc!.name} → ${toAcc!.name}` : merchant.trim()
    await saveTransaction({
      id: editing?.id,
      amount,
      type,
      date: when,
      merchant: name,
      note: note.trim(),
      categoryId: mode === 'invest' ? (asset?.categoryId ?? null) : mode === 'transfer' ? null : categoryId,
      assetId: mode === 'invest' ? assetId : undefined,
      accountId: fromAcc ? fromAcc.id : null,
      toAccountId: mode === 'transfer' ? toAcc!.id : undefined,
      photo,
      ocrText: init.ocrText,
      source: init.source ?? 'manual',
      createdAt: editing?.createdAt ?? Date.now(),
      sample: editing?.sample,
    })
    if (fromAcc && mode !== 'transfer') void setSetting('lastAccountId', fromAcc.id)
    onClose()
    toast({ message: `${editing ? 'Updated' : 'Saved'}${name ? ` · ${name}` : ''} · ${formatRp(amount)}` })
  }

  const remove = async () => {
    if (!editing) return
    if (!confirmDelete) return setConfirmDelete(true)
    const old = await deleteTransaction(editing.id)
    onClose()
    if (old) toast({ message: 'Transaction deleted', action: { label: 'Undo', onClick: () => void saveTransaction(old) } }, 5000)
  }

  const attach = async () => {
    const f = await pickFile('image/*')
    if (f) setPhoto(await compressImage(f))
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      label={editing ? 'Edit transaction' : 'New transaction'}
      header={
        <SheetHeader
          left={<SheetTextButton onClick={onClose}>Cancel</SheetTextButton>}
          title={editing ? 'Edit' : 'New transaction'}
          right={
            <SheetTextButton strong disabled={!valid} onClick={save}>
              Save
            </SheetTextButton>
          }
        />
      }
    >
      <div className="space-y-4 px-5 pt-2 pb-8">
        <SegmentedControl
          value={mode}
          onChange={switchMode}
          options={[
            { value: 'expense', label: 'Expense' },
            { value: 'income', label: 'Income', activeClass: 'text-income-ink' },
            { value: 'invest', label: 'Invest', activeClass: 'text-accent-ink' },
            { value: 'transfer', label: 'Transfer', activeClass: 'text-accent-ink' },
          ]}
        />

        {opts.fromReceipt && (
          <div className="flex items-start gap-3 rounded-[18px] bg-accent/10 px-4 py-3">
            <Ico icon={ScanBarcode} size={22} color="var(--accent-ink)" className="mt-0.5 shrink-0" />
            <p className="text-[13px] leading-snug text-ink-2">
              <span className="font-semibold text-accent-ink">Filled from receipt.</span> Check the details before saving.
              {!!opts.missing?.length && <span className="mt-0.5 block text-ink">Couldn't find: {opts.missing.join(', ')}.</span>}
              {opts.lowConfidence && !opts.missing?.includes('amount') && (
                <span className="mt-0.5 block text-ink">No "Total" line — the amount is a best guess.</span>
              )}
            </p>
          </div>
        )}

        {mode === 'invest' && (
          <SegmentedControl
            size="sm"
            value={dir}
            onChange={setDir}
            options={[
              { value: 'invest', label: 'Deposit into asset' },
              { value: 'withdraw', label: 'Withdraw to cash' },
            ]}
          />
        )}

        {/* amount */}
        <div className="py-2 text-center">
          <p className={`num flex items-baseline justify-center gap-2 font-semibold tracking-[-0.02em] ${tone}`}>
            <span className="text-[22px] opacity-60">Rp</span>
            <span className={`text-[44px] leading-none ${amount ? '' : 'opacity-30'}`}>{amount.toLocaleString('en-US')}</span>
          </p>
          {mode === 'invest' && asset && (
            <p className="num mt-1.5 text-[12px] text-ink-3">
              {asset.name} {formatRp(asset.value)} → {formatRp(asset.value + (dir === 'invest' ? amount : -amount) - (editing && editing.assetId === asset.id ? (editing.type === 'invest' ? editing.amount : -editing.amount) : 0))}
            </p>
          )}
        </div>
        <Keypad onKey={(k) => setDigits((d) => applyKey(d, k))} />

        {/* account(s) */}
        {mode === 'transfer' ? (
          <>
            <AccountPicker
              label="From"
              accounts={accounts}
              balances={balances.byAccount}
              value={fromAcc?.id ?? null}
              onChange={(id) => {
                setAccountId(id)
                if (id === toAccountId) setToAccountId(null)
              }}
              onNew={() => onNewAccount((id) => setAccountId(id))}
            />
            <AccountPicker
              label="To"
              accounts={accounts.filter((a) => a.id !== fromAcc?.id)}
              balances={balances.byAccount}
              value={toAcc?.id ?? null}
              onChange={setToAccountId}
              onNew={() => onNewAccount(setToAccountId)}
            />
            {fromAcc && toAcc && amount > 0 && (
              <p className="num -mt-1 flex items-center justify-center gap-1.5 text-[12px] text-ink-3">
                {fromAcc.name} {formatRp(balances.byAccount.get(fromAcc.id) ?? 0)}
                <Ico icon={ArrowRight} size={12} variant="Linear" color="var(--ink-3)" />
                {formatRp((balances.byAccount.get(fromAcc.id) ?? 0) - amount + (editing?.type === 'transfer' && editing.accountId === fromAcc.id ? editing.amount : 0))}
              </p>
            )}
          </>
        ) : (
          <AccountPicker
            label={inflow ? 'Received in' : 'Paid from'}
            accounts={accounts}
            balances={balances.byAccount}
            value={fromAcc?.id ?? null}
            allowNone
            onChange={setAccountId}
            onNew={() => onNewAccount((id) => setAccountId(id))}
          />
        )}

        {/* category / asset */}
        {mode !== 'transfer' && (
        <section>
          <p className="mb-2 px-1 text-[13px] font-medium text-ink-2">{mode === 'invest' ? 'Asset' : 'Category'}</p>
          <div className="flex flex-wrap gap-2">
            {mode === 'invest'
              ? assets.map((a) => {
                  const c = categories.find((x) => x.id === a.categoryId)
                  return (
                    <Chip
                      key={a.id}
                      label={a.name}
                      icon={categoryIcon(c?.icon)}
                      color={c?.color ?? '#94A3B8'}
                      selected={assetId === a.id}
                      onClick={() => setAssetId(a.id)}
                    />
                  )
                })
              : cats.map((c) => (
                  <Chip
                    key={c.id}
                    label={c.name}
                    icon={categoryIcon(c.icon)}
                    color={c.color}
                    selected={categoryId === c.id}
                    onClick={() => setCategoryId(categoryId === c.id ? null : c.id)}
                  />
                ))}
            <button
              type="button"
              onClick={() => (mode === 'invest' ? onNewAsset(setAssetId) : onNewCategory(mode, setCategoryId))}
              className="flex min-h-11 items-center gap-1.5 rounded-full border border-dashed border-accent/50 px-3.5 text-[14px] font-medium text-accent-ink"
            >
              <Ico icon={Add} size={18} variant="Linear" />
              {mode === 'invest' ? 'New asset' : 'New'}
            </button>
          </div>
        </section>
        )}

        <FieldGroup>
          {(mode === 'expense' || mode === 'income') && (
            <FieldRow label={mode === 'income' ? 'From' : 'Merchant'}>
              <TextInput value={merchant} onChange={(e) => setMerchant(e.target.value)} placeholder={mode === 'income' ? 'e.g. PT Nusantara' : 'e.g. Indomaret'} />
            </FieldRow>
          )}
          <FieldRow label="Date">
            <TextInput type="date" value={date} max={dateStr(new Date())} onChange={(e) => setDate(e.target.value)} className="num" />
          </FieldRow>
          <FieldRow label="Time">
            <TextInput type="time" value={time} onChange={(e) => setTime(e.target.value)} className="num" />
          </FieldRow>
          <FieldRow label="Note">
            <TextArea value={note} onChange={(e) => setNote(e.target.value)} placeholder="Optional" />
          </FieldRow>
        </FieldGroup>

        {/* receipt photo */}
        <section className="flex items-center gap-3">
          {photoUrl ? (
            <div className="relative">
              <img src={photoUrl} alt="Receipt" className="h-[72px] w-[72px] rounded-[16px] object-cover shadow-[0_6px_16px_-8px_rgba(16,20,43,0.4)]" />
              <button
                type="button"
                aria-label="Remove photo"
                onClick={() => setPhoto(undefined)}
                className="glass-strong absolute -top-2 -right-2 grid h-7 w-7 place-items-center rounded-full text-ink-2"
              >
                <Ico icon={CloseCircle} size={20} />
              </button>
            </div>
          ) : null}
          <button type="button" onClick={attach} className="glass flex min-h-12 items-center gap-2 rounded-full px-4 text-[14px] font-medium text-ink">
            <Ico icon={Camera} size={20} color="var(--accent-ink)" />
            {photoUrl ? 'Replace photo' : 'Attach receipt photo'}
          </button>
        </section>

        {init.ocrText && (
          <details className="glass rounded-[18px] px-4 py-3 text-[13px] text-ink-2">
            <summary className="cursor-pointer font-medium text-ink">Scanned text</summary>
            <pre className="mt-2 max-h-56 overflow-auto font-[inherit] text-[12px] leading-relaxed whitespace-pre-wrap text-ink-2">{init.ocrText.trim()}</pre>
          </details>
        )}

        {editing && (
          <PillButton tone="danger" onClick={remove}>
            <Ico icon={Trash} size={20} />
            {confirmDelete ? 'Tap again to delete' : 'Delete transaction'}
          </PillButton>
        )}
      </div>
    </Sheet>
  )
}

/** Chips to pick a bank / e-wallet / cash account, with its balance. */
function AccountPicker({
  label,
  accounts,
  balances,
  value,
  onChange,
  onNew,
  allowNone,
}: {
  label: string
  accounts: Account[]
  balances: Map<number, number>
  value: number | null
  onChange: (id: number | null) => void
  onNew: () => void
  allowNone?: boolean
}) {
  return (
    <section>
      <p className="mb-2 px-1 text-[13px] font-medium text-ink-2">{label}</p>
      <div className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none]">
        {accounts.map((a) => (
          <button
            key={a.id}
            type="button"
            aria-pressed={value === a.id}
            onClick={() => onChange(allowNone && value === a.id ? null : a.id)}
            className={`flex min-h-12 shrink-0 items-center gap-2 rounded-[16px] border-[0.5px] py-1.5 pr-3.5 pl-2.5 text-left transition-colors ${
              value === a.id ? '' : 'glass border-transparent'
            }`}
            style={value === a.id ? { background: `${a.color}1F`, borderColor: `${a.color}80` } : undefined}
          >
            <Ico icon={categoryIcon(KIND_ICON[a.kind])} size={20} color={a.color} />
            <span className="leading-tight">
              <span className={`block text-[14px] font-medium ${value === a.id ? 'text-ink' : 'text-ink-2'}`}>{a.name}</span>
              <span className="num block text-[11px] text-ink-3">{formatRp(balances.get(a.id) ?? a.openingBalance)}</span>
            </span>
          </button>
        ))}
        <button
          type="button"
          onClick={onNew}
          className="flex min-h-12 shrink-0 items-center gap-1.5 rounded-[16px] border border-dashed border-accent/50 px-3.5 text-[14px] font-medium text-accent-ink"
        >
          <Ico icon={Add} size={18} variant="Linear" />
          {accounts.length ? 'New' : 'Add account'}
        </button>
      </div>
      {allowNone && accounts.length > 0 && value === null && (
        <p className="mt-1.5 px-1 text-[12px] text-ink-3">Not linked to an account — tap one to link it.</p>
      )}
    </section>
  )
}
