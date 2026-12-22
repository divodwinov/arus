import { Add, TickCircle } from 'iconsax-react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, type Bill, type Debt } from '../db/db'
import { usePayBill } from '../editors/BillsSheet'
import { useEditors } from '../editors/context'
import { useDebts, useDebtTxs } from '../hooks/data'
import { debtProgress, DEBT_KIND_ICON } from '../lib/debts'
import { Ico } from '../lib/icons'
import { CategoryBadge } from './ui/CategoryBadge'
import { GlassCard } from './ui/GlassCard'
import { EyeButton, useMoney } from './ui/Hideable'

const DEBT_COLOR = '#FF7A85'

/** Debts on the Assets screen: what's left on each, and a Pay button. */
export function DebtsSection() {
  const debts = useDebts()
  const txs = useDebtTxs()
  const bills = useLiveQuery(() => db.bills.filter((b) => b.debtId != null).toArray(), [], [] as Bill[])
  const { openDebtForm, openTx } = useEditors()
  const pay = usePayBill()
  const money = useMoney()

  const payDebt = (d: Debt) => {
    const bill = bills.find((b) => b.debtId === d.id && b.active)
    if (bill) return void pay(bill)
    openTx({ prefill: { type: 'expense', merchant: d.name, categoryId: d.categoryId, accountId: d.accountId, debtId: d.id } })
  }

  return (
    <section>
      <div className="mb-2 flex items-center gap-2 px-1">
        <h2 className="text-[17px] font-semibold text-ink">Debts</h2>
        {debts.length > 0 && <EyeButton label="Debts" className="-ml-3!" />}
        <span className="flex-1" />
        <button type="button" onClick={() => openDebtForm()} className="glass flex min-h-9 items-center gap-1 rounded-full px-3 text-[13px] font-medium text-accent-ink">
          <Ico icon={Add} size={16} variant="Linear" />
          New
        </button>
      </div>
      <GlassCard padded={false} className="divide-y divide-hairline px-4">
        {debts.map((d) => {
          const p = debtProgress(d, txs)
          const bill = bills.find((b) => b.debtId === d.id)
          return (
            <div key={d.id} className="flex min-h-[76px] items-center gap-3 py-3">
              <button type="button" onClick={() => openDebtForm({ debt: d })} className="flex min-w-0 flex-1 items-center gap-3 text-left">
                <CategoryBadge icon={DEBT_KIND_ICON[d.kind]} color={p.done ? '#34D399' : DEBT_COLOR} size={42} />
                <span className="min-w-0 flex-1">
                  <span className="flex items-baseline justify-between gap-2">
                    <span className="truncate text-[15px] font-medium text-ink">{d.name}</span>
                    <span className="num shrink-0 text-[15px] font-bold text-ink">{p.done ? 'Paid off' : money.rp(p.remaining)}</span>
                  </span>
                  <span className="mt-1.5 block h-[6px] overflow-hidden rounded-full bg-ink/8" aria-hidden>
                    <span className="block h-full rounded-full" style={{ width: `${p.ratio * 100}%`, background: p.done ? '#34D399' : 'var(--accent)' }} />
                  </span>
                  <span className="mt-1.5 block truncate text-[12px] text-ink-3">
                    {Math.round(p.ratio * 100)}% of {money.rpShort(d.total)} paid
                    {bill && !p.done ? ` · ${money.rpShort(bill.amount)}/mo` : ''}
                  </span>
                </span>
              </button>
              {!p.done && (
                <button type="button" onClick={() => payDebt(d)} className="glass min-h-9 shrink-0 rounded-full px-3.5 text-[13px] font-semibold text-accent-ink">
                  Pay
                </button>
              )}
              {p.done && <Ico icon={TickCircle} size={22} color="#34D399" variant="Bold" />}
            </div>
          )
        })}
        {debts.length === 0 && (
          <button type="button" onClick={() => openDebtForm()} className="flex w-full items-center gap-3 py-4 text-left">
            <CategoryBadge icon="Card" color={DEBT_COLOR} />
            <div className="min-w-0 flex-1">
              <p className="text-[15px] font-medium text-ink">Track a loan or instalment</p>
              <p className="text-[12px] text-ink-3">See what's left to pay, and your net worth after debts</p>
            </div>
          </button>
        )}
      </GlassCard>
    </section>
  )
}
