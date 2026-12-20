import { Add, MoneyRecive, MoneySend, Trash } from 'iconsax-react'
import { useState } from 'react'
import type { Asset } from '../db/db'
import { deleteAsset, saveAsset } from '../db/ops'
import { Chip } from '../components/ui/Chip'
import { FieldGroup, FieldRow, MoneyInput, PillButton, TextInput } from '../components/ui/Form'
import { Sheet, SheetHeader, SheetTextButton } from '../components/ui/Sheet'
import { useToast } from '../components/ui/Toast'
import { useCategories } from '../hooks/data'
import { formatPercent, formatRp } from '../lib/format'
import { categoryIcon, Ico } from '../lib/icons'

export interface AssetOpenOpts {
  asset?: Asset
  onCreated?: (id: number) => void
}

interface Props {
  open: boolean
  opts: AssetOpenOpts
  onClose: () => void
  onMove: (asset: Asset, dir: 'invest' | 'withdraw') => void
  onNewCategory: (onCreated: (id: number) => void) => void
}

export function AssetForm({ open, opts, onClose, onMove, onNewCategory }: Props) {
  const toast = useToast()
  const editing = opts.asset
  const cats = useCategories().filter((c) => c.type === 'asset')
  const [name, setName] = useState(editing?.name ?? '')
  const [categoryId, setCategoryId] = useState<number | null>(editing?.categoryId ?? null)
  const [value, setValue] = useState(editing?.value ?? 0)
  const [invested, setInvested] = useState(editing?.invested ?? 0)
  const [costTouched, setCostTouched] = useState(!!editing)
  const [note, setNote] = useState(editing?.note ?? '')
  const [confirmDelete, setConfirmDelete] = useState(false)

  const valid = name.trim().length > 0
  const gain = value - invested

  const save = async () => {
    if (!valid) return
    const id = await saveAsset({
      id: editing?.id,
      name: name.trim(),
      categoryId,
      value,
      invested,
      note: note.trim() || undefined,
      updatedAt: Date.now(),
      sample: editing?.sample,
    })
    onClose()
    if (!editing) opts.onCreated?.(id)
    toast({ message: `${editing ? 'Updated' : 'Added'} · ${name.trim()} · ${formatRp(value)}` })
  }

  const remove = async () => {
    if (!editing) return
    if (!confirmDelete) return setConfirmDelete(true)
    await deleteAsset(editing.id)
    onClose()
    toast({ message: `Deleted · ${editing.name}` })
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      label={editing ? 'Edit asset' : 'New asset'}
      header={
        <SheetHeader
          left={<SheetTextButton onClick={onClose}>Cancel</SheetTextButton>}
          title={editing ? 'Asset' : 'New asset'}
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
            <p className="text-[13px] text-ink-2">{editing.name}</p>
            <p className="num mt-1 text-[30px] leading-tight font-semibold">{formatRp(editing.value)}</p>
            <p className="num mt-0.5 text-[13px] text-ink-2">
              Cost {formatRp(editing.invested)}
              {editing.invested ? ` · ${gain >= 0 ? '+' : '−'}${formatPercent((Math.abs(editing.value - editing.invested) / editing.invested) * 100, 1)}` : ''}
            </p>
            <div className="mt-4 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => onMove(editing, 'invest')}
                className="flex min-h-11 items-center justify-center gap-1.5 rounded-full bg-accent-ink text-[14px] font-semibold text-on-accent"
              >
                <Ico icon={MoneyRecive} size={18} />
                Deposit
              </button>
              <button
                type="button"
                onClick={() => onMove(editing, 'withdraw')}
                className="flex min-h-11 items-center justify-center gap-1.5 hero-tile rounded-full text-[14px] font-semibold text-ink"
              >
                <Ico icon={MoneySend} size={18} />
                Withdraw
              </button>
            </div>
          </div>
        )}

        <FieldGroup>
          <FieldRow label="Name">
            <TextInput value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Bitcoin, BBCA, BCA Savings" />
          </FieldRow>
          <FieldRow label={editing ? 'Value now' : 'Value'}>
            <MoneyInput
              value={value}
              onChange={(v) => {
                setValue(v)
                if (!costTouched) setInvested(v)
              }}
            />
          </FieldRow>
          <FieldRow label="Cost">
            <MoneyInput
              value={invested}
              onChange={(v) => {
                setCostTouched(true)
                setInvested(v)
              }}
            />
          </FieldRow>
          <FieldRow label="Note">
            <TextInput value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Indodax, 10 grams" />
          </FieldRow>
        </FieldGroup>
        <p className="-mt-3 px-1 text-[12px] leading-relaxed text-ink-3">
          Update "Value now" whenever the market price changes. Deposits and withdrawals adjust value and cost automatically.
        </p>

        <section>
          <p className="mb-2 px-1 text-[13px] font-medium text-ink-2">Type</p>
          <div className="flex flex-wrap gap-2">
            {cats.map((c) => (
              <Chip key={c.id} label={c.name} icon={categoryIcon(c.icon)} color={c.color} selected={categoryId === c.id} onClick={() => setCategoryId(c.id)} />
            ))}
            <button
              type="button"
              onClick={() => onNewCategory(setCategoryId)}
              className="flex min-h-11 items-center gap-1.5 rounded-full border border-dashed border-accent/50 px-3.5 text-[14px] font-medium text-accent-ink"
            >
              <Ico icon={Add} size={18} variant="Linear" />
              New
            </button>
          </div>
        </section>

        {editing && (
          <div>
            <PillButton tone="danger" onClick={remove}>
              <Ico icon={Trash} size={20} />
              {confirmDelete ? 'Tap again to delete' : 'Delete asset'}
            </PillButton>
            <p className="mt-2 px-1 text-center text-[12px] text-ink-3">Its deposit and withdrawal history is kept.</p>
          </div>
        )}
      </div>
    </Sheet>
  )
}
