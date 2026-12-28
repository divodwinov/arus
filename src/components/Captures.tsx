import { useLiveQuery } from 'dexie-react-hooks'
import { AnimatePresence, motion } from 'framer-motion'
import { ArrowRight, ArrowRight2, Edit2, NotificationStatus, ShieldTick, TickCircle, Trash, Warning2 } from 'iconsax-react'
import { useEffect, useMemo, useState } from 'react'
import { inMainBook, mainDb, type Account, type Capture, type Category, type Transaction } from '../db/db'
import { deleteTransaction, saveTransaction } from '../db/ops'
import { useEditors } from '../editors/context'
import { useAccounts, useCategories } from '../hooks/data'
import { brandById } from '../lib/brands'
import { importNotifs } from '../lib/captureImport'
import { formatDayHeading, formatTime } from '../lib/format'
import { Ico, UNCATEGORIZED } from '../lib/icons'
import { spring } from '../lib/motion'
import { looksLogged, readCaptures, type Captured } from '../lib/moneyNotifs'
import { ArusNotifs, hapticSuccess, isAndroid } from '../lib/native'
import { AccountLogo, BrandLogo } from './ui/AccountLogo'
import { CategoryBadge } from './ui/CategoryBadge'
import { useMoney } from './ui/Hideable'
import { Sheet, SheetHeader, SheetTextButton } from './ui/Sheet'
import { useToast } from './ui/Toast'

const NONE: Capture[] = []
const NO_TXS: Transaction[] = []

/** Collects new notifications when Arus opens, comes back to the front, or gets one while open. */
export function CaptureSync() {
  useEffect(() => {
    if (!isAndroid || !inMainBook) return
    const run = () => void importNotifs().catch(() => undefined)
    const onShow = () => document.visibilityState === 'visible' && run()
    run()
    document.addEventListener('visibilitychange', onShow)
    let gone = false
    let off: (() => void) | undefined
    void ArusNotifs.addListener('captured', run)
      .then((h) => (gone ? void h.remove() : (off = () => void h.remove())))
      .catch(() => undefined)
    return () => {
      gone = true
      off?.()
      document.removeEventListener('visibilitychange', onShow)
    }
  }, [])
  return null
}

function useCaptures() {
  const rows = useLiveQuery(() => (inMainBook ? mainDb.captures.toArray() : NONE), [], NONE)
  const accounts = useAccounts()
  const categories = useCategories()
  const oldest = rows.length ? Math.min(...rows.map((r) => r.at)) : 0
  const recent = useLiveQuery(() => (oldest ? mainDb.transactions.where('date').aboveOrEqual(oldest - 86_400_000).toArray() : NO_TXS), [oldest], NO_TXS)
  return useMemo(() => {
    const { items, skipped } = readCaptures(rows, { accounts, categories })
    const out = new Set(skipped)
    return { items: items.map((c) => ({ ...c, logged: looksLogged(c, recent) })), unread: rows.filter((r) => out.has(r.id)).sort((a, b) => b.at - a.at) }
  }, [rows, accounts, categories, recent])
}
type Item = ReturnType<typeof useCaptures>['items'][number]

/** On Summary while there's something to review. */
export function CapturesCard() {
  const { items, unread } = useCaptures()
  const [open, setOpen] = useState(false)
  return (
    <>
      {items.length > 0 && (
        <motion.button
          type="button"
          onClick={() => setOpen(true)}
          whileTap={{ scale: 0.98 }}
          transition={spring}
          className="glass flex min-h-[64px] w-full items-center gap-3 rounded-[16px] px-4 py-3 text-left"
        >
          <CategoryBadge icon="Moneys" color="#22B5C9" size={40} />
          <span className="min-w-0 flex-1">
            <span className="block text-[15px] font-semibold text-ink">
              {items.length} {items.length === 1 ? 'payment' : 'payments'} to review
            </span>
            <span className="block truncate text-[12px] text-ink-3">From your bank and e-wallet apps</span>
          </span>
          <Ico icon={ArrowRight2} size={18} variant="Linear" className="shrink-0 text-ink-3" />
        </motion.button>
      )}
      <CapturesSheet open={open} onClose={() => setOpen(false)} items={items} unread={unread} />
    </>
  )
}

/** Takes notifications off the list and returns them, for an undo. */
const take = (ids: number[]) =>
  mainDb.transaction('rw', mainDb.captures, async () => {
    const rows = (await mainDb.captures.bulkGet(ids)).filter((r): r is Capture => !!r)
    await mainDb.captures.bulkDelete(ids)
    return rows
  })

function CapturesSheet({ open, onClose, items, unread }: { open: boolean; onClose: () => void; items: Item[]; unread: Capture[] }) {
  const toast = useToast()
  const { openTx } = useEditors()
  const accounts = useAccounts()
  const categories = useCategories()
  const accMap = useMemo(() => new Map(accounts.map((a) => [a.id, a])), [accounts])
  const catMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories])
  const [showUnread, setShowUnread] = useState(false)
  // sure ones only: an account was found and it isn't logged yet
  const ready = items.filter((c) => c.accountId != null && !c.logged)

  const toTx = (c: Captured): Omit<Transaction, 'id'> => ({
    amount: c.amount,
    type: c.type,
    date: c.at,
    merchant: c.type === 'transfer' ? `${accMap.get(c.accountId!)?.name ?? '?'} → ${accMap.get(c.toAccountId!)?.name ?? '?'}` : c.title || (c.categoryId != null ? (catMap.get(c.categoryId)?.name ?? '') : ''),
    note: '',
    categoryId: c.categoryId,
    accountId: c.accountId,
    toAccountId: c.toAccountId ?? undefined,
    source: 'notification',
    createdAt: Date.now(),
  })

  /** Saves the entries and takes their notifications off the list, with an undo for both. */
  const save = async (list: Captured[]) => {
    const rows = await take(list.flatMap((c) => c.ids))
    // a quick second tap finds them already taken
    if (!rows.length) return
    const saved: number[] = []
    try {
      for (const c of list) saved.push(await saveTransaction(toTx(c)))
    } catch {
      const left = new Set(list.slice(saved.length).flatMap((c) => c.ids))
      await mainDb.captures.bulkPut(rows.filter((r) => left.has(r.id)))
      toast({ message: 'Couldn’t save. Try again.' })
      return
    }
    hapticSuccess()
    toast({
      message: list.length === 1 ? `Saved · ${toTx(list[0]).merchant || 'Transaction'}` : `Saved ${list.length} transactions`,
      action: {
        label: 'Undo',
        onClick: async () => {
          for (const id of saved) await deleteTransaction(id)
          await mainDb.captures.bulkPut(rows)
        },
      },
    }, 5000)
  }

  const dismiss = async (ids: number[]) => {
    const rows = await take(ids)
    if (!rows.length) return
    toast({ message: 'Removed from the list', action: { label: 'Undo', onClick: () => void mainDb.captures.bulkPut(rows) } }, 5000)
  }

  const edit = (c: Captured) => openTx({ prefill: toTx(c), onSaved: () => void mainDb.captures.bulkDelete(c.ids) })

  return (
    <Sheet
      open={open}
      onClose={onClose}
      label="To review"
      header={<SheetHeader left={<span />} title="To review" right={<SheetTextButton strong onClick={onClose}>Done</SheetTextButton>} />}
    >
      <div className="space-y-3 px-5 pt-2 pb-8">
        {items.length === 0 && (
          <div className="flex flex-col items-center gap-2 py-12 text-center">
            <Ico icon={TickCircle} size={40} color="#34D399" variant="Bulk" />
            <p className="text-[16px] font-semibold text-ink">All reviewed</p>
            <p className="max-w-[270px] text-[13px] text-ink-3">New payments from your bank and e-wallet notifications show up here.</p>
          </div>
        )}
        {ready.length > 1 && (
          <button type="button" onClick={() => void save(ready)} className="flex min-h-12 w-full items-center justify-center rounded-full bg-accent-ink text-[15px] font-semibold text-on-accent">
            Save all {ready.length}
          </button>
        )}
        <AnimatePresence initial={false}>
          {items.map((c) => (
            <motion.div key={c.ids[0]} layout exit={{ opacity: 0, scale: 0.96 }} transition={spring}>
              <CaptureItem
                c={c}
                category={c.categoryId != null ? catMap.get(c.categoryId) : undefined}
                from={c.accountId != null ? accMap.get(c.accountId) : undefined}
                to={c.toAccountId != null ? accMap.get(c.toAccountId) : undefined}
                onSave={() => void save([c])}
                onEdit={() => edit(c)}
                onDismiss={() => void dismiss(c.ids)}
              />
            </motion.div>
          ))}
        </AnimatePresence>

        {unread.length > 0 && (
          <section className="pt-1">
            <button type="button" onClick={() => setShowUnread((v) => !v)} aria-expanded={showUnread} className="flex min-h-11 w-full items-center justify-between px-1 text-left text-[13px] font-medium text-ink-2">
              Not recognized as a payment ({unread.length})
              <Ico icon={ArrowRight2} size={16} variant="Linear" className={`text-ink-3 transition-transform ${showUnread ? 'rotate-90' : ''}`} />
            </button>
            {showUnread && (
              <div className="glass divide-y divide-hairline rounded-[16px] px-4">
                {unread.map((r) => (
                  <p key={r.id} className="py-3 text-[12px] leading-snug break-words text-ink-2 select-text">
                    <span className="block font-semibold text-ink">{r.title}</span>
                    {r.text}
                  </p>
                ))}
                <button type="button" onClick={() => void dismiss(unread.map((r) => r.id))} className="min-h-11 w-full text-[14px] font-medium text-expense-ink">
                  Clear these
                </button>
              </div>
            )}
          </section>
        )}
      </div>
    </Sheet>
  )
}

const TYPE = { expense: 'Expense', income: 'Income', transfer: 'Transfer' } as const

function CaptureItem({ c, category, from, to, onSave, onEdit, onDismiss }: { c: Item; category?: Category; from?: Account; to?: Account; onSave: () => void; onEdit: () => void; onDismiss: () => void }) {
  const money = useMoney()
  const transfer = c.type === 'transfer'
  const cat = transfer ? { name: 'Transfer', icon: 'ArrowSwapHorizontal', color: '#22B5C9' } : (category ?? UNCATEGORIZED)
  const brand = brandById(c.brandId ?? undefined)
  const day = new Date(c.at)
  const today = day.toDateString() === new Date().toDateString()
  return (
    <article className="glass rounded-[16px] p-3.5">
      <div className="flex items-center gap-3">
        <CategoryBadge icon={cat.icon} color={cat.color} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-[15px] font-semibold text-ink">{transfer ? `${from?.name} → ${to?.name}` : c.title || cat.name}</p>
          <p className="truncate text-[12px] text-ink-3">{transfer ? 'Between your accounts' : `${TYPE[c.type]} · ${cat.name}`}</p>
        </div>
        <p className={`num shrink-0 text-[17px] font-bold ${c.type === 'income' ? 'text-income-ink' : transfer ? 'text-accent-ink' : 'text-ink'}`}>
          {c.type === 'income' ? '+' : transfer ? '' : '−'}
          {money.rp(c.amount)}
        </p>
      </div>
      <div className="mt-2.5 flex items-center gap-1.5 text-[12px] text-ink-2">
        {from ? <AccountLogo account={from} size={18} /> : brand ? <BrandLogo brand={brand} size={18} /> : null}
        {transfer && to && (
          <>
            <Ico icon={ArrowRight} size={12} variant="Linear" color="var(--ink-3)" />
            <AccountLogo account={to} size={18} />
          </>
        )}
        {!transfer && <span className="truncate font-medium">{from?.name ?? brand?.name ?? 'Unknown app'}</span>}
        <span className="num ml-auto shrink-0 text-ink-3">
          {today ? 'Today' : formatDayHeading(day)} · {formatTime(c.at)}
        </span>
      </div>
      {(c.logged || !from) && (
        <p className="mt-2.5 flex items-start gap-1.5 rounded-[10px] bg-[#F2A20C1A] px-2.5 py-2 text-[12px] leading-snug text-ink-2">
          <Ico icon={Warning2} size={15} color="#D98E04" className="mt-px shrink-0" />
          {c.logged ? 'You may have logged this already: same amount and account, within a day.' : `You have no ${brand?.name ?? 'matching'} account in Arus. Tap Edit to choose one.`}
        </p>
      )}
      <div className="mt-3 grid grid-cols-[44px_1fr_1fr] gap-2">
        <button type="button" onClick={onDismiss} aria-label="Remove from the list" className="grid min-h-11 place-items-center rounded-full border-[0.5px] border-hairline text-ink-2">
          <Ico icon={Trash} size={18} />
        </button>
        <button type="button" onClick={onEdit} className="flex min-h-11 items-center justify-center gap-1.5 rounded-full border-[0.5px] border-hairline text-[14px] font-medium text-ink">
          <Ico icon={Edit2} size={17} />
          Edit
        </button>
        <button type="button" disabled={!from} onClick={onSave} className="flex min-h-11 items-center justify-center gap-1.5 rounded-full bg-accent-ink text-[14px] font-semibold text-on-accent disabled:opacity-35">
          <Ico icon={TickCircle} size={17} />
          Save
        </button>
      </div>
    </article>
  )
}

/** Shown before Android's own permission screen: what is read, and what isn't. */
export function CaptureConsent({ open, onClose, onAgree }: { open: boolean; onClose: () => void; onAgree: () => void }) {
  return (
    <Sheet open={open} onClose={onClose} label="Read bank notifications" header={<SheetHeader left={<SheetTextButton onClick={onClose}>Cancel</SheetTextButton>} title="Read bank notifications" />}>
      <div className="space-y-4 px-5 pt-2 pb-8">
        <ul className="glass space-y-3.5 rounded-[16px] p-4 text-[14px] leading-snug text-ink-2">
          {(
            [
              [NotificationStatus, 'Arus reads notifications from bank and e-wallet apps such as BCA, Livin’, BRImo, Jago, GoPay, OVO, DANA and ShopeePay, to find payments and money received.'],
              [ShieldTick, 'It all happens on this phone. Nothing is sent anywhere, and one-time codes and other apps’ notifications are never kept.'],
              [TickCircle, 'Each payment waits in a list on Summary. Nothing changes your balance until you tap Save.'],
            ] as const
          ).map(([icon, text]) => (
            <li key={text} className="flex items-start gap-3">
              <Ico icon={icon} size={21} color="var(--accent-ink)" className="mt-0.5 shrink-0" />
              {text}
            </li>
          ))}
        </ul>
        <p className="px-1 text-[13px] leading-relaxed text-ink-3">Next, Android asks you to give Arus notification access. You can take it back at any time.</p>
        <button type="button" onClick={onAgree} className="flex min-h-12 w-full items-center justify-center rounded-full bg-accent-ink text-[15px] font-semibold text-on-accent">
          Agree and continue
        </button>
      </div>
    </Sheet>
  )
}
