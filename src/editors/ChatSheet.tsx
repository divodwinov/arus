import { useLiveQuery } from 'dexie-react-hooks'
import { AnimatePresence, motion } from 'framer-motion'
import { ArrowRight, ArrowUp, Edit2, MagicStar, TickCircle, Warning2 } from 'iconsax-react'
import { useMemo, useRef, useState } from 'react'
import { db, setSetting, type Asset, type Transaction } from '../db/db'
import { deleteTransaction, saveTransaction } from '../db/ops'
import { AccountLogo } from '../components/ui/AccountLogo'
import { CategoryBadge } from '../components/ui/CategoryBadge'
import { Sheet, SheetHeader, SheetTextButton } from '../components/ui/Sheet'
import { useToast } from '../components/ui/Toast'
import { useAccounts, useCategories, useGoals, useSetting } from '../hooks/data'
import { useEditors } from './context'
import type { Goal } from '../db/db'
import { parseChat, splitChat, type ChatDraft } from '../lib/chat/parse'
import { formatRp, formatTime } from '../lib/format'
import { Ico, UNCATEGORIZED } from '../lib/icons'
import { hapticSuccess } from '../lib/native'
import { spring } from '../lib/motion'

const EXAMPLES = ['kopi 22rb pake gopay', 'gaji 8jt masuk bca', 'top up gopay 100rb dari bca', 'parkir 5rb kemarin', 'makan siang 35rb, es teh 5rb']
const EMPTY_ASSETS: Asset[] = []

type Status = 'pending' | 'saved' | 'edited'
interface Item {
  key: number
  draft: ChatDraft
  status: Status
  savedId?: number
}
interface Entry {
  key: number
  text: string
  items: Item[]
}

let seq = 0

interface Props {
  open: boolean
  onClose: () => void
  /** open the full form with this draft */
  onEdit: (prefill: Partial<Transaction>) => void
}

export function ChatSheet({ open, onClose, onEdit }: Props) {
  const toast = useToast()
  const categories = useCategories()
  const accounts = useAccounts()
  const assets = useLiveQuery(() => db.assets.toArray(), [], EMPTY_ASSETS)
  const lastAccountId = useSetting<number | null>('lastAccountId', null)
  const goals = useGoals()
  const { openGoalMoney } = useEditors()
  const [text, setText] = useState('')
  const [entries, setEntries] = useState<Entry[]>([])
  const inputRef = useRef<HTMLTextAreaElement>(null)

  const catMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories])
  const accMap = useMemo(() => new Map(accounts.map((a) => [a.id, a])), [accounts])
  const assetMap = useMemo(() => new Map(assets.map((a) => [a.id, a])), [assets])
  const goalMap = useMemo(() => new Map(goals.map((g) => [g.id, g])), [goals])

  const send = (raw = text) => {
    const msg = raw.trim()
    if (!msg) return
    const ctx = { categories, accounts, assets, goals, now: new Date(), lastAccountId }
    const items = splitChat(msg).map((piece) => ({ key: ++seq, draft: parseChat(piece, ctx), status: 'pending' as Status }))
    setEntries((e) => [{ key: ++seq, text: msg, items }, ...e])
    setText('')
    inputRef.current?.focus()
  }

  const setItem = (entryKey: number, itemKey: number, patch: Partial<Item>) =>
    setEntries((es) => es.map((e) => (e.key !== entryKey ? e : { ...e, items: e.items.map((i) => (i.key === itemKey ? { ...i, ...patch } : i)) })))

  /** the transaction a draft would save */
  const toTx = (d: ChatDraft): Omit<Transaction, 'id'> => {
    const asset = d.assetId != null ? assetMap.get(d.assetId) : undefined
    const goal = d.goalId != null ? goalMap.get(d.goalId) : undefined
    const from = d.accountId != null ? accMap.get(d.accountId) : undefined
    const to = d.toAccountId != null ? accMap.get(d.toAccountId) : undefined
    const merchant =
      d.type === 'transfer'
        ? `${from?.name ?? '?'} → ${to?.name ?? '?'}`
        : asset || goal
          ? (asset ?? goal)!.name
          : d.title || (d.categoryId != null ? (catMap.get(d.categoryId)?.name ?? '') : '')
    return {
      amount: d.amount ?? 0,
      type: d.type,
      date: d.date,
      merchant,
      note: d.type === 'transfer' || asset ? (d.title && d.title !== 'Top up' ? d.title : '') : '',
      goalId: goal ? goal.id : undefined,
      units: asset && d.units ? d.units : undefined,
      categoryId: d.type === 'transfer' || goal ? null : d.categoryId,
      assetId: asset ? asset.id : undefined,
      accountId: d.accountId,
      toAccountId: d.type === 'transfer' ? d.toAccountId : undefined,
      source: 'chat',
      createdAt: Date.now(),
    }
  }

  const canSave = (d: ChatDraft) => !!d.amount && !d.missing.includes('account') && !d.missing.includes('to account')

  const save = async (entryKey: number, item: Item, quiet = false) => {
    const tx = toTx(item.draft)
    const id = await saveTransaction(tx)
    if (tx.accountId != null && tx.type !== 'transfer') void setSetting('lastAccountId', tx.accountId)
    setItem(entryKey, item.key, { status: 'saved', savedId: id })
    if (!quiet) toast({ message: `Saved · ${tx.merchant || 'Transaction'} · ${formatRp(tx.amount)}` })
    hapticSuccess()
  }

  const undo = async (entryKey: number, item: Item) => {
    if (item.savedId != null) await deleteTransaction(item.savedId)
    setItem(entryKey, item.key, { status: 'pending', savedId: undefined })
  }

  const edit = (entryKey: number, item: Item) => {
    const tx = toTx(item.draft)
    setItem(entryKey, item.key, { status: 'edited' })
    const goal = item.draft.goalId != null ? goalMap.get(item.draft.goalId) : undefined
    if (goal) return openGoalMoney({ goal, dir: item.draft.type === 'withdraw' ? 'withdraw' : 'invest', amount: tx.amount || undefined })
    onEdit({ ...tx, amount: tx.amount || undefined })
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      label="Quick add"
      header={<SheetHeader left={<SheetTextButton onClick={onClose}>Close</SheetTextButton>} title="Quick add" />}
    >
      <div className="min-h-[58dvh] space-y-4 px-5 pt-1 pb-8">
        {/* composer */}
        <form
          onSubmit={(e) => {
            e.preventDefault()
            send()
          }}
          className="glass flex items-end gap-2 rounded-[18px] p-1.5 pl-4"
        >
          <textarea
            ref={inputRef}
            value={text}
            rows={1}
            autoFocus
            enterKeyHint="send"
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault()
                send()
              }
            }}
            placeholder="e.g. kopi 22rb pake gopay"
            aria-label="Describe a transaction"
            className="max-h-32 min-h-10 min-w-0 flex-1 resize-none bg-transparent py-2 text-[16px] leading-snug text-ink outline-none [field-sizing:content] placeholder:text-ink-3"
          />
          <motion.button
            type="submit"
            aria-label="Send"
            disabled={!text.trim()}
            whileTap={{ scale: 0.9 }}
            transition={spring}
            className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-accent-ink text-on-accent transition-opacity disabled:opacity-35"
          >
            <Ico icon={ArrowUp} size={20} variant="Linear" />
          </motion.button>
        </form>

        {entries.length === 0 && (
          <section className="space-y-3">
            <div className="flex items-start gap-2.5 px-1">
              <Ico icon={MagicStar} size={20} color="var(--accent-ink)" className="mt-0.5 shrink-0" />
              <p className="text-[13px] leading-relaxed text-ink-2">
                Type it like a chat message. Arus fills in the amount, category, account and date, then asks you to confirm. Works offline,
                in Indonesian or English: <span className="text-ink">rb, jt, goceng · kemarin, tgl 15 · pake / dari / ke &lt;account&gt; · nabung 500rb buat &lt;goal&gt;</span>.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {EXAMPLES.map((ex) => (
                <button key={ex} type="button" onClick={() => send(ex)} className="glass min-h-9 rounded-full px-3.5 text-[13px] text-ink-2">
                  {ex}
                </button>
              ))}
            </div>
          </section>
        )}

        <AnimatePresence initial={false}>
          {entries.map((e) => {
            const pending = e.items.filter((i) => i.status === 'pending' && canSave(i.draft))
            return (
              <motion.section
                key={e.key}
                layout
                initial={{ opacity: 0, y: -12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={spring}
                className="space-y-2"
              >
                <div className="flex justify-end">
                  <p className="max-w-[85%] rounded-[18px] rounded-br-[6px] bg-accent-ink px-3.5 py-2 text-[15px] whitespace-pre-wrap text-on-accent">{e.text}</p>
                </div>
                {e.items.map((item) => (
                  <ConfirmCard
                    key={item.key}
                    item={item}
                    tx={toTx(item.draft)}
                    canSave={canSave(item.draft)}
                    category={item.draft.categoryId != null ? catMap.get(item.draft.categoryId) : undefined}
                    from={item.draft.accountId != null ? accMap.get(item.draft.accountId) : undefined}
                    to={item.draft.toAccountId != null ? accMap.get(item.draft.toAccountId) : undefined}
                    asset={item.draft.assetId != null ? assetMap.get(item.draft.assetId) : undefined}
                    goal={item.draft.goalId != null ? goalMap.get(item.draft.goalId) : undefined}
                    onSave={() => void save(e.key, item)}
                    onEdit={() => edit(e.key, item)}
                    onUndo={() => void undo(e.key, item)}
                  />
                ))}
                {pending.length > 1 && (
                  <button
                    type="button"
                    onClick={async () => {
                      for (const i of pending) await save(e.key, i, true)
                      toast({ message: `Saved ${pending.length} transactions` })
                      hapticSuccess()
                    }}
                    className="flex min-h-11 w-full items-center justify-center rounded-full bg-accent-ink text-[14px] font-semibold text-on-accent"
                  >
                    Save all {pending.length}
                  </button>
                )}
              </motion.section>
            )
          })}
        </AnimatePresence>
      </div>
    </Sheet>
  )
}

const TYPE_LABEL: Record<Transaction['type'], string> = {
  expense: 'Expense',
  income: 'Income',
  invest: 'Deposit',
  withdraw: 'Withdraw',
  transfer: 'Transfer',
}

function ConfirmCard({
  item,
  tx,
  canSave,
  category,
  from,
  to,
  asset,
  goal,
  onSave,
  onEdit,
  onUndo,
}: {
  item: Item
  tx: Omit<Transaction, 'id'>
  canSave: boolean
  category?: { name: string; icon: string; color: string }
  from?: Parameters<typeof AccountLogo>[0]['account']
  to?: Parameters<typeof AccountLogo>[0]['account']
  asset?: Asset
  goal?: Goal
  onSave: () => void
  onEdit: () => void
  onUndo: () => void
}) {
  const d = item.draft
  const transfer = d.type === 'transfer'
  const cat = transfer ? { name: 'Transfer', icon: 'ArrowSwapHorizontal', color: '#22B5C9' } : goal ? goal : (category ?? UNCATEGORIZED)
  const tone = d.type === 'income' || d.type === 'withdraw' ? 'text-income-ink' : transfer || d.type === 'invest' ? 'text-accent-ink' : 'text-ink'
  const sign = d.type === 'income' || d.type === 'withdraw' ? '+' : d.type === 'expense' ? '−' : ''
  const when = `${d.dateLabel ?? 'Today'} · ${formatTime(d.date)}`

  if (item.status === 'saved') {
    return (
      <div className="glass flex items-center gap-2.5 rounded-[16px] px-3.5 py-3">
        <Ico icon={TickCircle} size={22} color="var(--income-ink)" variant="Bold" />
        <p className="min-w-0 flex-1 truncate text-[14px] text-ink">
          Saved · {tx.merchant || cat.name} · <span className="num font-bold">{formatRp(tx.amount)}</span>
        </p>
        <button type="button" onClick={onUndo} className="min-h-9 px-1 text-[14px] font-medium text-accent-ink">
          Undo
        </button>
      </div>
    )
  }

  return (
    <div className="glass rounded-[16px] p-3.5">
      <div className="flex items-center gap-3">
        <CategoryBadge icon={cat.icon} color={cat.color} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-[15px] font-semibold text-ink">{transfer ? `${from?.name ?? '?'} → ${to?.name ?? '?'}` : tx.merchant || cat.name}</p>
          <p className="truncate text-[12px] text-ink-3">
            {TYPE_LABEL[d.type]}
            {goal ? ' · Savings goal' : asset ? ` · ${asset.name}${d.units ? ` · ${d.units} g` : ''}` : !transfer ? ` · ${cat.name}` : ''}
          </p>
        </div>
        <p className={`num shrink-0 text-[17px] font-bold ${tone} ${d.amount ? '' : 'opacity-40'}`}>
          {d.amount ? `${sign}${formatRp(d.amount)}` : 'Rp ?'}
        </p>
      </div>

      <dl className="mt-3 space-y-1.5 border-t border-hairline pt-3 text-[13px]">
        <div className="flex items-center justify-between gap-3">
          <dt className="text-ink-3">{transfer ? 'From → to' : d.type === 'income' || d.type === 'withdraw' ? 'Received in' : 'Paid from'}</dt>
          <dd className="flex min-w-0 items-center gap-1.5 text-ink">
            {transfer ? (
              <>
                {from ? <AccountChip a={from} /> : <span className="text-expense-ink">pick</span>}
                <Ico icon={ArrowRight} size={14} variant="Linear" color="var(--ink-3)" />
                {to ? <AccountChip a={to} /> : <span className="text-expense-ink">pick</span>}
              </>
            ) : from ? (
              <>
                <AccountChip a={from} />
                {d.accountGuessed && <span className="text-[11px] text-ink-3">(last used)</span>}
              </>
            ) : (
              <span className="text-ink-3">Not in an account</span>
            )}
          </dd>
        </div>
        <div className="flex items-center justify-between gap-3">
          <dt className="text-ink-3">Date</dt>
          <dd className="num text-ink">{when}</dd>
        </div>
      </dl>

      {(d.missing.length > 0 || (!transfer && !asset && !goal && d.categoryId === null)) && (
        <p className="mt-2.5 flex items-start gap-1.5 rounded-[10px] bg-[#F2A20C1A] px-2.5 py-2 text-[12px] leading-snug text-ink-2">
          <Ico icon={Warning2} size={15} color="#D98E04" className="mt-px shrink-0" />
          {d.missing.length > 0
            ? `Couldn't find the ${d.missing.join(' and ')} — tap Edit to fill ${d.missing.length > 1 ? 'them' : 'it'} in.`
            : 'No category matched — it will be saved as Uncategorized, or tap Edit to pick one.'}
        </p>
      )}

      {item.status === 'edited' ? (
        <div className="mt-3 flex items-center gap-3">
          <p className="min-w-0 flex-1 text-[12px] leading-snug text-ink-3">Opened in the full form — saving there adds it once.</p>
          <button
            type="button"
            onClick={onEdit}
            className="flex min-h-10 shrink-0 items-center gap-1.5 rounded-full border-[0.5px] border-hairline px-3.5 text-[13px] font-medium text-ink"
          >
            <Ico icon={Edit2} size={16} />
            Open again
          </button>
        </div>
      ) : (
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={onEdit}
            className="flex min-h-11 items-center justify-center gap-1.5 rounded-full border-[0.5px] border-hairline text-[14px] font-medium text-ink"
          >
            <Ico icon={Edit2} size={17} />
            Edit
          </button>
          <button
            type="button"
            disabled={!canSave}
            onClick={onSave}
            className="flex min-h-11 items-center justify-center gap-1.5 rounded-full bg-accent-ink text-[14px] font-semibold text-on-accent disabled:opacity-35"
          >
            <Ico icon={TickCircle} size={17} />
            Save
          </button>
        </div>
      )}
    </div>
  )
}

function AccountChip({ a }: { a: Parameters<typeof AccountLogo>[0]['account'] }) {
  return (
    <span className="flex min-w-0 items-center gap-1.5">
      <AccountLogo account={a} size={20} />
      <span className="truncate font-medium">{a.name}</span>
    </span>
  )
}
