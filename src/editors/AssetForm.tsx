import { Add, MoneyRecive, MoneySend, Trash } from 'iconsax-react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { db, type Asset, type Transaction } from '../db/db'
import { deleteAsset, saveAsset } from '../db/ops'
import { Chip } from '../components/ui/Chip'
import { FieldGroup, FieldRow, MoneyInput, PillButton, TextInput, Toggle } from '../components/ui/Form'
import { Sheet, SheetHeader, SheetTextButton } from '../components/ui/Sheet'
import { useToast } from '../components/ui/Toast'
import { useCategories } from '../hooks/data'
import { formatPercent, formatRp, relativeDay } from '../lib/format'
import { formatGrams, holdings, isByGram, lotGrams, parseGrams, round3 } from '../lib/gold'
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
  /** open one of its deposits / withdrawals */
  onOpenTx: (tx: Transaction) => void
}

const NO_TXS: Transaction[] = []

export function AssetForm({ open, opts, onClose, onMove, onNewCategory, onOpenTx }: Props) {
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
  // gold by gram
  const txs = useLiveQuery(() => (editing ? db.transactions.where('assetId').equals(editing.id).toArray() : NO_TXS), [editing?.id], NO_TXS)
  const live = useLiveQuery(() => (editing ? db.assets.get(editing.id) : undefined), [editing?.id]) ?? editing
  const [byGram, setByGram] = useState(isByGram(editing))
  const [gramTouched, setGramTouched] = useState(!!editing)
  const lots = editing ? lotGrams(editing.id, txs) : 0
  const [gramsText, setGramsText] = useState(editing && isByGram(editing) ? String(round3((editing.units ?? 0) + 0)) : '')
  const [gramsInit, setGramsInit] = useState(false)
  if (editing && isByGram(editing) && !gramsInit && txs !== NO_TXS) {
    // show the total held (before Arus + bought − sold) once the history has loaded
    setGramsInit(true)
    setGramsText(String(round3((editing.units ?? 0) + lots)))
  }
  const [price, setPrice] = useState(editing?.unitPrice ?? 0)
  const grams = parseGrams(gramsText)
  const gramValue = Math.round(grams * price)
  const pickCategory = (id: number) => {
    setCategoryId(id)
    if (!gramTouched) setByGram(cats.find((c) => c.id === id)?.name.toLowerCase() === 'gold')
  }

  const valid = name.trim().length > 0 && (!byGram || grams > 0 || lots > 0)
  const shown = live ?? editing
  const gain = (shown?.value ?? value) - (shown?.invested ?? invested)
  const h = live && isByGram(live) ? holdings(live, txs) : null

  const save = async () => {
    if (!valid) return
    const id = await saveAsset({
      id: editing?.id,
      name: name.trim(),
      categoryId,
      value: byGram ? gramValue : value,
      invested: byGram && !costTouched ? gramValue : invested,
      note: note.trim() || undefined,
      unit: byGram ? 'gram' : undefined,
      units: byGram ? round3(grams - lots) : undefined,
      unitPrice: byGram ? price : undefined,
      updatedAt: Date.now(),
      sample: editing?.sample,
    })
    onClose()
    if (!editing) opts.onCreated?.(id)
    toast({ message: `${editing ? 'Updated' : 'Added'} · ${name.trim()} · ${formatRp(byGram ? gramValue : value)}` })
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
          <div className="hero rounded-[18px] p-5">
            <p className="text-[13px] text-ink-2">{editing.name}</p>
            <p className="num mt-1 text-[30px] leading-tight font-bold">{formatRp(shown!.value)}</p>
            <p className="num mt-0.5 text-[13px] text-ink-2">
              Cost {formatRp(shown!.invested)}
              {shown!.invested ? ` · ${gain >= 0 ? '+' : '−'}${formatPercent((Math.abs(gain) / shown!.invested) * 100, 1)}` : ''}
            </p>
            {h && (
              <p className="num mt-0.5 text-[13px] text-ink-2">
                {formatGrams(h.grams)} × {formatRp(h.price)}/g · avg buy {formatRp(h.avgCost)}/g
              </p>
            )}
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
          {byGram ? (
            <>
              <FieldRow label="Grams owned">
                <span className="flex items-center gap-1.5">
                  <TextInput inputMode="decimal" value={gramsText} onChange={(e) => setGramsText(e.target.value.replace(/[^\d.,]/g, ''))} placeholder="0" className="num" />
                  <span className="text-[16px] text-ink-3">g</span>
                </span>
              </FieldRow>
              <FieldRow label="Price / gram">
                <MoneyInput value={price} onChange={setPrice} />
              </FieldRow>
              <FieldRow label="Value now">
                <p className="num py-2.5 text-[16px] text-ink">
                  {formatRp(gramValue)}
                  <span className="block text-[12px] text-ink-3">
                    {formatGrams(grams)} × {formatRp(price)}
                  </span>
                </p>
              </FieldRow>
            </>
          ) : (
            <FieldRow label={editing ? 'Value now' : 'Value'}>
              <MoneyInput
                value={value}
                onChange={(v) => {
                  setValue(v)
                  if (!costTouched) setInvested(v)
                }}
              />
            </FieldRow>
          )}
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
          {byGram
            ? `Update "Price / gram" when the gold price changes (e.g. the buyback price). Each deposit records the grams you bought${lots ? ` — ${formatGrams(lots)} so far` : ''}.`
            : 'Update "Value now" whenever the market price changes. Deposits and withdrawals adjust value and cost automatically.'}
        </p>

        <div className="glass flex items-center gap-3 rounded-[14px] px-4 py-2.5">
          <div className="min-w-0 flex-1">
            <p className="text-[15px] text-ink">Track in grams</p>
            <p className="text-[12px] text-ink-3">For gold: value = grams × price per gram</p>
          </div>
          <Toggle
            checked={byGram}
            label="Track in grams"
            onChange={(v) => {
              setGramTouched(true)
              setByGram(v)
              if (v && !price && grams === 0 && value) setGramsText('')
            }}
          />
        </div>

        {h && h.lots.length > 0 && (
          <section>
            <p className="mb-1 px-1 text-[13px] text-ink-2">Purchases & sales</p>
            <div className="glass divide-y divide-hairline rounded-[14px] px-4">
              {h.lots.map((l) => (
                <button key={l.tx.id} type="button" onClick={() => onOpenTx(txs.find((t) => t.id === l.tx.id)!)} className="flex min-h-[56px] w-full items-center gap-3 py-2 text-left">
                  <div className="min-w-0 flex-1">
                    <p className="num truncate text-[14px] font-medium text-ink">
                      {l.tx.type === 'invest' ? 'Bought' : 'Sold'} {formatGrams(l.grams)} · {formatRp(l.pricePerGram)}/g
                    </p>
                    <p className="num truncate text-[12px] text-ink-3">
                      {relativeDay(l.tx.date)} · {formatRp(l.tx.amount)}
                    </p>
                  </div>
                  {l.tx.type === 'invest' && (
                    <div className="shrink-0 text-right">
                      <p className="num text-[14px] font-bold text-ink">{formatRp(l.valueNow)}</p>
                      <p className={`num text-[12px] font-medium ${l.gain >= 0 ? 'text-income-ink' : 'text-expense-ink'}`}>
                        {l.gain >= 0 ? '+' : '−'}
                        {formatPercent(Math.abs(l.gainPct), 1)}
                      </p>
                    </div>
                  )}
                </button>
              ))}
              {h.openingGrams > 0 && (
                <div className="flex min-h-[48px] items-center justify-between py-2 text-[14px]">
                  <span className="text-ink-2">Held before Arus</span>
                  <span className="num font-medium text-ink">{formatGrams(h.openingGrams)}</span>
                </div>
              )}
            </div>
          </section>
        )}

        <section>
          <p className="mb-2 px-1 text-[13px] text-ink-2">Type</p>
          <div className="flex flex-wrap gap-2">
            {cats.map((c) => (
              <Chip key={c.id} label={c.name} icon={categoryIcon(c.icon)} color={c.color} selected={categoryId === c.id} onClick={() => pickCategory(c.id)} />
            ))}
            <button
              type="button"
              onClick={() => onNewCategory(pickCategory)}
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
