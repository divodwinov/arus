import { animate, motion, useMotionValue, useTransform, type PanInfo } from 'framer-motion'
import { Add, CloseCircle, Note, SearchNormal1, Trash } from 'iconsax-react'
import { useMemo, useRef, useState } from 'react'
import { db, type Account, type Category, type Transaction } from '../db/db'
import { deleteTransaction, saveTransaction } from '../db/ops'
import { TxRow } from '../components/TxRow'
import { GlassCard } from '../components/ui/GlassCard'
import { useToast } from '../components/ui/Toast'
import { useEditors } from '../editors/context'
import { useAccounts, useCategories, useCachedLiveQuery } from '../hooks/data'
import { formatDayHeading, formatRp, relativeDay } from '../lib/format'
import { Ico } from '../lib/icons'
import { spring } from '../lib/motion'

type Filter = 'all' | 'expense' | 'income' | 'invest' | 'transfer'
const FILTERS: { value: Filter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'expense', label: 'Expenses' },
  { value: 'income', label: 'Income' },
  { value: 'invest', label: 'Investments' },
  { value: 'transfer', label: 'Transfers' },
]
const EMPTY: Transaction[] = []
const PAGE = 40

export function Activity() {
  const toast = useToast()
  const { openTx } = useEditors()
  const txs = useCachedLiveQuery('all-txs', () => db.transactions.orderBy('date').reverse().toArray(), [], EMPTY)
  const categories = useCategories()
  const catMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories])
  const accounts = useAccounts()
  const accMap = useMemo(() => new Map(accounts.map((a) => [a.id, a])), [accounts])
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<Filter>('all')
  const [limit, setLimit] = useState(PAGE)

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    const qDigits = q.replace(/\D/g, '')
    return txs.filter((t) => {
      if (filter === 'invest' ? t.type !== 'invest' && t.type !== 'withdraw' : filter !== 'all' && t.type !== filter) return false
      if (!q) return true
      const cat = t.categoryId != null ? catMap.get(t.categoryId)?.name : 'uncategorized'
      const acc = [t.accountId, t.toAccountId].map((id) => (id != null ? (accMap.get(id)?.name ?? '') : '')).join(' ')
      return (
        acc.toLowerCase().includes(q) ||
        t.merchant.toLowerCase().includes(q) ||
        (cat ?? '').toLowerCase().includes(q) ||
        t.note.toLowerCase().includes(q) ||
        (qDigits.length >= 2 && String(Math.round(t.amount)).includes(qDigits))
      )
    })
  }, [txs, query, filter, catMap, accMap])

  const groups = useMemo(() => groupByDay(filtered.slice(0, limit)), [filtered, limit])

  const remove = async (t: Transaction) => {
    const old = await deleteTransaction(t.id)
    if (old) toast({ message: `Deleted · ${old.merchant || 'Transaction'}`, action: { label: 'Undo', onClick: () => void saveTransaction(old) } }, 5000)
  }

  return (
    <div className="space-y-4">
      <header className="flex items-end justify-between gap-3 pt-6">
        <h1 className="text-[34px] leading-tight font-bold tracking-[-0.025em] text-ink">Activity</h1>
        <AddButton label="Add transaction" onClick={() => openTx()} />
      </header>

      <div className="glass flex min-h-12 items-center gap-2 rounded-full px-4">
        <Ico icon={SearchNormal1} size={19} variant="Linear" className="shrink-0 text-ink-3" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search transactions"
          className="min-w-0 flex-1 bg-transparent py-2.5 text-[16px] text-ink outline-none placeholder:text-ink-3"
          enterKeyHint="search"
        />
        {query && (
          <button type="button" aria-label="Clear search" onClick={() => setQuery('')} className="grid h-9 w-9 place-items-center text-ink-3">
            <Ico icon={CloseCircle} size={20} />
          </button>
        )}
      </div>

      <div className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none]">
        {FILTERS.map((f) => (
          <button
            key={f.value}
            type="button"
            onClick={() => setFilter(f.value)}
            className={`min-h-10 shrink-0 rounded-full px-4 text-[14px] font-medium transition-colors ${
              filter === f.value ? 'bg-accent-ink text-on-accent shadow-[0_8px_18px_-10px_var(--accent-glow)]' : 'glass text-ink-2'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {groups.length === 0 ? (
        <GlassCard className="flex flex-col items-center gap-2 py-12 text-ink-3">
          <Ico icon={Note} size={30} color="var(--ink-3)" />
          <p className="text-[14px]">{query || filter !== 'all' ? 'Nothing matches' : 'No transactions yet'}</p>
        </GlassCard>
      ) : (
        groups.map((g) => (
          <section key={g.key}>
            <div className="mb-2 flex items-baseline justify-between px-1">
              <h2 className="text-[14px] font-semibold text-ink">{g.title}</h2>
              <span className={`num text-[13px] font-medium ${g.net > 0 ? 'text-income-ink' : g.net < 0 ? 'text-ink-2' : 'text-ink-3'}`}>
                {g.net > 0 ? '+' : ''}
                {formatRp(g.net)}
              </span>
            </div>
            <GlassCard padded={false} className="overflow-hidden">
              <ul className="divide-y divide-hairline">
                {g.items.map((t) => (
                  <li key={t.id}>
                    <SwipeRow
                      tx={t}
                      category={t.categoryId != null ? catMap.get(t.categoryId) : undefined}
                      accounts={accMap}
                      onOpen={() => openTx({ tx: t })}
                      onDelete={() => remove(t)}
                    />
                  </li>
                ))}
              </ul>
            </GlassCard>
          </section>
        ))
      )}

      {filtered.length > limit && (
        <button
          type="button"
          onClick={() => setLimit((l) => l + PAGE)}
          className="glass flex min-h-11 w-full items-center justify-center rounded-full text-[14px] font-medium text-accent-ink"
        >
          Show more ({filtered.length - limit} left)
        </button>
      )}
      {filtered.length > 0 && <p className="px-1 text-center text-[12px] text-ink-3">Swipe a row left to delete · tap to edit</p>}
    </div>
  )
}

export function AddButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <motion.button
      type="button"
      aria-label={label}
      title={label}
      whileTap={{ scale: 0.9 }}
      transition={spring}
      onClick={onClick}
      className="mb-1 grid h-11 w-11 shrink-0 place-items-center rounded-full bg-accent-ink text-on-accent shadow-[0_10px_24px_-12px_var(--accent-glow)]"
    >
      <Ico icon={Add} size={24} variant="Linear" />
    </motion.button>
  )
}

const ACTION_W = 88

/** Row that reveals a Delete button when swiped left. */
function SwipeRow({
  tx,
  category,
  accounts,
  onOpen,
  onDelete,
}: {
  tx: Transaction
  category?: Category
  accounts: Map<number, Account>
  onOpen: () => void
  onDelete: () => void
}) {
  const x = useMotionValue(0)
  const actionW = useTransform(x, (v) => Math.max(0, -v))
  const isOpen = useRef(false)
  const dragged = useRef(false)

  const settle = (open: boolean) => {
    isOpen.current = open
    animate(x, open ? -ACTION_W : 0, spring)
  }
  const onDragEnd = (_: unknown, info: PanInfo) => {
    settle(info.offset.x < -ACTION_W / 2 || info.velocity.x < -400)
    setTimeout(() => (dragged.current = false), 0)
  }

  return (
    <div className="relative">
      <motion.button
        type="button"
        onClick={onDelete}
        className="absolute inset-y-0 right-0 flex items-center justify-center gap-1 overflow-hidden bg-[#E5484D] text-[13px] font-semibold whitespace-nowrap text-white"
        style={{ width: actionW }}
        tabIndex={-1}
      >
        <Ico icon={Trash} size={18} />
        Delete
      </motion.button>
      <motion.div
        className="relative px-4"
        style={{ x, touchAction: 'pan-y' }}
        drag="x"
        dragConstraints={{ left: -ACTION_W, right: 0 }}
        dragElastic={{ left: 0.2, right: 0 }}
        dragMomentum={false}
        onDragStart={() => (dragged.current = true)}
        onDragEnd={onDragEnd}
        onClickCapture={(e) => {
          if (dragged.current) e.stopPropagation()
          else if (isOpen.current) {
            e.stopPropagation()
            settle(false)
          }
        }}
      >
        <TxRow tx={tx} category={category} accounts={accounts} onClick={onOpen} showDay={false} />
      </motion.div>
    </div>
  )
}

interface DayGroup {
  key: string
  title: string
  net: number
  items: Transaction[]
}

function groupByDay(list: Transaction[]): DayGroup[] {
  const out: DayGroup[] = []
  const now = new Date()
  for (const t of list) {
    const d = new Date(t.date)
    const key = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`
    let g = out[out.length - 1]
    if (!g || g.key !== key) {
      const rel = relativeDay(t.date, now)
      g = { key, title: rel === 'Today' || rel === 'Yesterday' ? rel : formatDayHeading(d), net: 0, items: [] }
      out.push(g)
    }
    g.items.push(t)
    if (t.type === 'income') g.net += t.amount
    else if (t.type === 'expense') g.net -= t.amount
  }
  return out
}
