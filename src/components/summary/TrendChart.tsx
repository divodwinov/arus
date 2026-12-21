import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis,
  type TooltipContentProps,
} from 'recharts'
import type { DailyPoint, MonthlyPoint } from '../../lib/stats'
import { GlassCard, SectionTitle } from '../ui/GlassCard'
import { useMoney } from '../ui/Hideable'

const FONT = { fontFamily: 'Figtree Variable', fontSize: 11 }
const INCOME = 'var(--income-ink)'
const EXPENSE = 'var(--expense-ink)'

interface Props {
  mode: 'daily' | 'monthly'
  daily: DailyPoint[]
  monthly: MonthlyPoint[]
}

export function TrendChart({ mode, daily, monthly }: Props) {
  const empty = mode === 'daily' ? daily.every((d) => !d.income && !d.expense) : monthly.every((d) => !d.income && !d.expense)
  return (
    <GlassCard>
      <SectionTitle eye="Trend" action={<Legend />}>{mode === 'daily' ? 'Cumulative trend' : 'By month'}</SectionTitle>
      <div className="-mx-1 h-[210px]">
        {empty ? (
          <div className="grid h-full place-items-center text-[14px] text-ink-3">No transactions in this period</div>
        ) : mode === 'daily' ? (
          <DailyArea data={daily} />
        ) : (
          <MonthlyBars data={monthly} />
        )}
      </div>
    </GlassCard>
  )
}

function Legend() {
  return (
    <div className="flex items-center gap-3 text-[12px] text-ink-2">
      <span className="flex items-center gap-1.5">
        <span className="h-2.5 w-2.5 rounded-full bg-income" />
        In
      </span>
      <span className="flex items-center gap-1.5">
        <span className="h-2.5 w-2.5 rounded-[3px] bg-expense" />
        Out
      </span>
    </div>
  )
}

function GlassTooltip({ active, payload, label }: TooltipContentProps<number, string>) {
  const money = useMoney()
  if (!active || !payload?.length) return null
  const row = payload[0].payload as { label: string; income: number; expense: number }
  return (
    <div className="glass-strong min-w-[150px] rounded-[12px] px-3 py-2.5 text-[12px]">
      <p className="mb-1 font-medium text-ink-2">{row.label ?? label}</p>
      <p className="num flex justify-between gap-4 text-ink">
        <span className="flex items-center gap-1.5 text-ink-2">
          <span className="h-2 w-2 rounded-full bg-income" />
          In
        </span>
        <span className="font-semibold">{money.rp(row.income)}</span>
      </p>
      <p className="num mt-0.5 flex justify-between gap-4 text-ink">
        <span className="flex items-center gap-1.5 text-ink-2">
          <span className="h-2 w-2 rounded-[2px] bg-expense" />
          Out
        </span>
        <span className="font-semibold">{money.rp(row.expense)}</span>
      </p>
    </div>
  )
}

/** Label langsung di ujung garis (pengkodean sekunder selain warna). */
function EndLabel(props: { x?: number; y?: number; index?: number; text: string; last: number; color: string; dy: number }) {
  const { x, y, index, text, last, color, dy } = props
  if (index !== last || x == null || y == null) return null
  return (
    <g>
      <circle cx={x} cy={y} r={4} fill={color} stroke="var(--bg)" strokeWidth={2} />
      <text x={x - 8} y={y + dy} textAnchor="end" style={{ ...FONT, fontWeight: 600, fill: 'var(--ink-2)' }}>
        {text}
      </text>
    </g>
  )
}

function DailyArea({ data }: { data: DailyPoint[] }) {
  const { axis } = useMoney()
  const last = data.length - 1
  const incAbove = (data[last]?.income ?? 0) >= (data[last]?.expense ?? 0)
  return (
    <ResponsiveContainer width="100%" height="100%">
      <AreaChart data={data} margin={{ top: 16, right: 10, bottom: 0, left: 0 }}>
        <defs>
          <linearGradient id="gInc" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--income)" stopOpacity={0.32} />
            <stop offset="100%" stopColor="var(--income)" stopOpacity={0} />
          </linearGradient>
          <linearGradient id="gExp" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--expense)" stopOpacity={0.26} />
            <stop offset="100%" stopColor="var(--expense)" stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid vertical={false} stroke="var(--hairline)" />
        <XAxis
          dataKey="tick"
          tick={FONT}
          tickLine={false}
          axisLine={false}
          interval="preserveStartEnd"
          minTickGap={24}
          tickMargin={6}
        />
        <YAxis tick={FONT} tickLine={false} axisLine={false} width={44} tickFormatter={axis} tickCount={4} />
        <Tooltip
          content={(p) => <GlassTooltip {...(p as TooltipContentProps<number, string>)} />}
          cursor={{ stroke: 'var(--ink-3)', strokeWidth: 1, strokeDasharray: '3 3' }}
          isAnimationActive={false}
        />
        <Area
          type="monotone"
          dataKey="income"
          stroke={INCOME}
          strokeWidth={2}
          fill="url(#gInc)"
          activeDot={{ r: 5, strokeWidth: 2, stroke: 'var(--bg)' }}
          label={(p: object) => <EndLabel {...p} text="In" last={last} color={INCOME} dy={incAbove ? -8 : 16} />}
        />
        <Area
          type="monotone"
          dataKey="expense"
          stroke={EXPENSE}
          strokeWidth={2}
          fill="url(#gExp)"
          activeDot={{ r: 5, strokeWidth: 2, stroke: 'var(--bg)' }}
          label={(p: object) => <EndLabel {...p} text="Out" last={last} color={EXPENSE} dy={incAbove ? 16 : -8} />}
        />
      </AreaChart>
    </ResponsiveContainer>
  )
}

function MonthlyBars({ data }: { data: MonthlyPoint[] }) {
  const { axis } = useMoney()
  const thin = data.length > 6
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={data} margin={{ top: 10, right: 4, bottom: 0, left: 0 }} barGap={2} barCategoryGap={thin ? '22%' : '30%'}>
        <CartesianGrid vertical={false} stroke="var(--hairline)" />
        <XAxis dataKey="label" tick={FONT} tickLine={false} axisLine={false} tickMargin={6} interval={0} />
        <YAxis tick={FONT} tickLine={false} axisLine={false} width={44} tickFormatter={axis} tickCount={4} />
        <Tooltip
          content={(p) => <GlassTooltip {...(p as TooltipContentProps<number, string>)} />}
          cursor={{ fill: 'var(--fill-soft)', radius: 10 } as object}
          isAnimationActive={false}
        />
        <Bar dataKey="income" fill="var(--income)" radius={[4, 4, 0, 0]} maxBarSize={22} />
        <Bar dataKey="expense" fill="var(--expense)" radius={[4, 4, 0, 0]} maxBarSize={22} />
      </BarChart>
    </ResponsiveContainer>
  )
}
