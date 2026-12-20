import { Add, ArrowRight2, Edit } from 'iconsax-react'
import { useMemo } from 'react'
import { BillRow, usePayBill } from '../../editors/BillsSheet'
import { useEditors } from '../../editors/context'
import { useBills } from '../../hooks/data'
import { billStatus, sortBills } from '../../lib/bills'
import { Ico } from '../../lib/icons'
import { GlassCard, SectionTitle } from '../ui/GlassCard'

/** Bills due within a week (or the next one), with a one-tap Paid. */
export function BillsCard() {
  const bills = useBills()
  const pay = usePayBill()
  const { openBills, openBillForm } = useEditors()
  const shown = useMemo(() => {
    const active = sortBills(bills.filter((b) => b.active))
    const soon = active.filter((b) => billStatus(b).daysUntil <= 7)
    return (soon.length ? soon : active).slice(0, 3)
  }, [bills])

  return (
    <section className="pt-2">
      <SectionTitle
        action={
          bills.length > 0 ? (
            <button type="button" onClick={openBills} className="flex min-h-11 items-center gap-0.5 pl-3 text-[14px] font-medium text-accent-ink">
              All bills
              <Ico icon={ArrowRight2} size={16} variant="Linear" />
            </button>
          ) : undefined
        }
      >
        Upcoming bills
      </SectionTitle>
      <GlassCard padded={false} className="divide-y divide-hairline px-4">
        {shown.map((b) => (
          <BillRow key={b.id} bill={b} onOpen={() => openBillForm({ bill: b })} onPay={() => void pay(b)} />
        ))}
        {bills.length === 0 && (
          <button type="button" onClick={() => openBillForm()} className="flex min-h-[72px] w-full items-center gap-3 py-3 text-left">
            <span className="grid h-[42px] w-[42px] shrink-0 place-items-center rounded-full bg-accent/14">
              <Ico icon={Add} size={22} color="var(--accent-ink)" variant="Linear" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[15px] font-medium text-ink">Add your monthly bills</span>
              <span className="block text-[12px] text-ink-3">Rent, electricity, subscriptions… get a reminder and mark them paid in one tap</span>
            </span>
          </button>
        )}
      </GlassCard>
    </section>
  )
}

/** Shown after the daily reminder time when nothing has been logged today. */
export function LogNudge({ onLog }: { onLog: () => void }) {
  return (
    <GlassCard className="flex items-center gap-3">
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-accent/14">
        <Ico icon={Edit} size={20} color="var(--accent-ink)" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[15px] font-semibold text-ink">Anything to log today?</p>
        <p className="text-[12px] text-ink-3">Nothing recorded yet. It takes a few seconds.</p>
      </div>
      <button type="button" onClick={onLog} className="min-h-9 shrink-0 rounded-full bg-accent-ink px-3.5 text-[13px] font-semibold text-on-accent">
        Log now
      </button>
    </GlassCard>
  )
}
