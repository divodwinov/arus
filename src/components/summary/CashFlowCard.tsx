import { useMemo, useState } from 'react'
import { Bar, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis, type TooltipContentProps } from 'recharts'
import { db, type Transaction } from '../../db/db'
import { useCachedLiveQuery } from '../../hooks/data'
import { formatPercent } from '../../lib/format'
import { cashFlowMonths, type CashFlowMonth } from '../../lib/stats'
import { GlassCard, SectionTitle } from '../ui/GlassCard'
import { useMoney } from '../ui/Hideable'
import { SegmentedControl } from '../ui/SegmentedControl'

const FONT = { fontFamily: 'Figtree Variable', fontSize: 11 }
const EMPTY: Transaction[] = []
type View = 'chart' | 'table'
const VIEW_KEY = 'arus-cashflow-view'

/** Last 6 months of income, expenses and net — independent of the period picked above. */
export function CashFlowCard() {
  const money = useMoney()
  const now = new Date()
  const from = new Date(now.getFullYear(), now.getMonth() - 5, 1).getTime()
  const txs = useCachedLiveQuery(`cashflow:${from}`, () => db.transactions.where('date').aboveOrEqual(from).toArray(), [from], EMPTY)
  const months = useMemo(() => cashFlowMonths(txs, new Date()), [txs])
  const [view, setView] = useState<View>(() => (localStorage.getItem(VIEW_KEY) === 'table' ? 'table' : 'chart'))
  const pick = (v: View) => {
    setView(v)
    localStorage.setItem(VIEW_KEY, v)
  }
  const total = months.reduce((t, m) => ({ income: t.income + m.income, expense: t.expense + m.expense }), { income: 0, expense: 0 })
  const net = total.income - total.expense
  const avg = { income: total.income / 6, expense: total.expense / 6, net: net / 6 }
  const empty = months.every((m) => !m.income && !m.expense)

  return (
    <GlassCard>
      <SectionTitle
        eye="Cash flow"
        action={
          <SegmentedControl<View>
            size="sm"
            value={view}
            onChange={pick}
            options={[
              { value: 'chart', label: 'Chart' },
              { value: 'table', label: 'Table' },
            ]}
          />
        }
      >
        Cash flow · 6 mo
      </SectionTitle>
      <p className="-mt-1.5 mb-3 text-[13px] text-ink-2">
        Net <span className={`num font-bold ${net >= 0 ? 'text-income-ink' : 'text-expense-ink'}`}>{money.rp(net, { sign: true })}</span>
        <span className="text-ink-3"> · avg {money.rpShort(avg.net)}/month</span>
      </p>

      {empty ? (
        <div className="grid h-[180px] place-items-center text-[14px] text-ink-3">No income or expenses in the last 6 months</div>
      ) : view === 'chart' ? (
        <>
          <div className="-mx-1 h-[200px]">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={months} margin={{ top: 10, right: 4, bottom: 0, left: 0 }} barGap={2} barCategoryGap="28%">
                <CartesianGrid vertical={false} stroke="var(--hairline)" />
                <XAxis dataKey="label" tick={FONT} tickLine={false} axisLine={false} tickMargin={6} interval={0} />
                <YAxis tick={FONT} tickLine={false} axisLine={false} width={44} tickFormatter={money.axis} tickCount={4} />
                <Tooltip
                  content={(p) => <FlowTooltip {...(p as TooltipContentProps<number, string>)} />}
                  cursor={{ fill: 'var(--fill-soft)', radius: 10 } as object}
                  isAnimationActive={false}
                />
                <Bar dataKey="income" fill="var(--income)" radius={[4, 4, 0, 0]} maxBarSize={20} />
                <Bar dataKey="expense" fill="var(--expense)" radius={[4, 4, 0, 0]} maxBarSize={20} />
                <Line dataKey="net" stroke="var(--accent-ink)" strokeWidth={2} dot={{ r: 4, strokeWidth: 2, stroke: 'var(--bg)', fill: 'var(--accent-ink)' }} type="monotone" isAnimationActive={false} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-2 flex items-center gap-4 text-[12px] text-ink-2">
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-income" />
              In
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-[3px] bg-expense" />
              Out
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-0.5 w-4 rounded-full bg-accent-ink" />
              Net
            </span>
            <span className="ml-auto text-ink-3">{months[5].label} so far</span>
          </div>
        </>
      ) : (
        <FlowTable months={months} total={total} avg={avg} />
      )}
    </GlassCard>
  )
}

function FlowTooltip({ active, payload }: TooltipContentProps<number, string>) {
  const money = useMoney()
  if (!active || !payload?.length) return null
  const m = payload[0].payload as CashFlowMonth
  const row = (label: string, v: string, dot: string, cls = 'text-ink') => (
    <p className={`num mt-0.5 flex justify-between gap-4 ${cls}`}>
      <span className="flex items-center gap-1.5 text-ink-2">
        <span className={dot} />
        {label}
      </span>
      <span className="font-semibold">{v}</span>
    </p>
  )
  return (
    <div className="glass-strong min-w-[170px] rounded-[12px] px-3 py-2.5 text-[12px]">
      <p className="mb-1 font-medium text-ink-2">
        {m.label} {m.start.getFullYear()}
        {m.current ? ' · so far' : ''}
      </p>
      {row('In', money.rp(m.income), 'h-2 w-2 rounded-full bg-income')}
      {row('Out', money.rp(m.expense), 'h-2 w-2 rounded-[2px] bg-expense')}
      {row('Net', money.rp(m.net, { sign: true }), 'h-0.5 w-2.5 rounded-full bg-accent-ink', m.net >= 0 ? 'text-income-ink' : 'text-expense-ink')}
      {m.rate != null && <p className="mt-1 text-ink-3">{m.rate >= 0 ? 'Saved' : 'Overspent'} {formatPercent(m.rate)} of income</p>}
    </div>
  )
}

function FlowTable({ months, total, avg }: { months: CashFlowMonth[]; total: { income: number; expense: number }; avg: { income: number; expense: number; net: number } }) {
  const money = useMoney()
  const net = total.income - total.expense
  const cell = 'num py-2 text-right text-[13px]'
  const signed = (n: number) => <span className={n > 0 ? 'text-income-ink' : n < 0 ? 'text-expense-ink' : 'text-ink-3'}>{n > 0 && !money.hidden ? '+' : ''}{money.rpShort(n)}</span>
  return (
    <table className="w-full table-fixed border-collapse">
      <thead>
        <tr className="border-b border-hairline text-[11px] text-ink-3">
          <th className="w-[24%] py-1.5 text-left font-medium">Month</th>
          <th className="py-1.5 text-right font-medium">In</th>
          <th className="py-1.5 text-right font-medium">Out</th>
          <th className="py-1.5 text-right font-medium">Net</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-hairline">
        {[...months].reverse().map((m) => (
          <tr key={m.label}>
            <td className="py-2 text-[13px] text-ink">
              {m.label}
              {m.current && <span className="ml-1 text-[11px] text-ink-3">so far</span>}
              {m.rate != null && <span className="block text-[11px] text-ink-3">{m.rate >= 0 ? `saved ${formatPercent(m.rate)}` : `over ${formatPercent(m.rate)}`}</span>}
            </td>
            {!m.income && !m.expense ? (
              <td colSpan={3} className={`${cell} text-ink-3`}>—</td>
            ) : (
              <>
                <td className={`${cell} text-ink`}>{money.rpShort(m.income)}</td>
                <td className={`${cell} text-ink`}>{money.rpShort(m.expense)}</td>
                <td className={`${cell} font-semibold`}>{signed(m.net)}</td>
              </>
            )}
          </tr>
        ))}
      </tbody>
      <tfoot>
        <tr className="border-t border-ink/15 text-ink-2">
          <td className="py-2 text-[13px]">Average</td>
          <td className={cell}>{money.rpShort(avg.income)}</td>
          <td className={cell}>{money.rpShort(avg.expense)}</td>
          <td className={`${cell} font-semibold`}>{signed(avg.net)}</td>
        </tr>
        <tr className="text-ink">
          <td className="py-2 text-[13px] font-semibold">Total</td>
          <td className={`${cell} font-semibold`}>{money.rpShort(total.income)}</td>
          <td className={`${cell} font-semibold`}>{money.rpShort(total.expense)}</td>
          <td className={`${cell} font-bold`}>{signed(net)}</td>
        </tr>
      </tfoot>
    </table>
  )
}
