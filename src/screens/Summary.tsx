import { motion } from 'framer-motion'
import { ArrowRight2, Note, DocumentText } from 'iconsax-react'
import { useMemo, useState } from 'react'
import { db, type Asset, type Transaction } from '../db/db'
import { AssetCard } from '../components/summary/AssetCard'
import { BalanceCard } from '../components/summary/BalanceCard'
import { CategoryDonut } from '../components/summary/CategoryDonut'
import { PeriodButton, PeriodPicker } from '../components/summary/PeriodPicker'
import { QuickActions, type QuickAction } from '../components/summary/QuickActions'
import { StatGrid } from '../components/summary/StatGrid'
import { TrendChart } from '../components/summary/TrendChart'
import { ChatBar } from '../components/ChatBar'
import { CashFlowCard } from '../components/summary/CashFlowCard'
import { ReportSheet } from '../components/ReportSheet'
import { IconButton } from '../components/ui/IconButton'
import { GoalsCard } from '../components/GoalRow'
import { TxRow } from '../components/TxRow'
import { GlassCard, SectionTitle } from '../components/ui/GlassCard'
import { useEditors } from '../editors/context'
import { AddButton } from './Activity'
import { useAccounts, useBalances, useCachedLiveQuery, useCategories, useGoalsSaved, useSetting } from '../hooks/data'
import { formatDayHeading } from '../lib/format'
import { Ico } from '../lib/icons'
import { defaultSpec, previousRange, resolvePeriod, setPaydayDay, type PeriodSpec } from '../lib/period'
import { SafeToSpendCard } from '../components/summary/SafeToSpendCard'
import { BillsCard, LogNudge } from '../components/summary/BillsCard'
import {
  assetSummary, avgDailyExpense, byCategory, cumulativeDaily, inRange, isDailyRange, largestExpense, monthlyBars,
  savingsRate, totals,
} from '../lib/stats'

const EMPTY: Transaction[] = []
const EMPTY_ASSETS: Asset[] = []

export function Summary({ onSeeAll, onOpenAssets }: { onSeeAll: () => void; onOpenAssets: () => void }) {
  const payday = useSetting<number>('paydayDay', 1)
  setPaydayDay(payday)
  // null = the default period (since payday, or month to date)
  const [chosen, setSpec] = useState<PeriodSpec | null>(null)
  const spec = useMemo(() => chosen ?? defaultSpec(), [chosen, payday])
  const [picker, setPicker] = useState(false)
  const [report, setReport] = useState(false)
  const [donutType, setDonutType] = useState<'expense' | 'income'>('expense')
  const { openTx, openAccount, scan, openChat, openPayday } = useEditors()
  const dailyReminder = useSetting<boolean>('dailyReminder', true)
  const reminderTime = useSetting<string>('reminderTime', '21:00')

  const now = new Date()
  const period = useMemo(() => resolvePeriod(spec), [spec])
  const today0 = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
  const loggedToday = useCachedLiveQuery(`logged-today:${today0}`, () => db.transactions.where('date').aboveOrEqual(today0).count(), [today0], 1)
  const [rh, rm] = reminderTime.split(':').map(Number)
  const nudge = dailyReminder && loggedToday === 0 && now.getHours() * 60 + now.getMinutes() >= rh * 60 + rm
  const prev = useMemo(() => previousRange(period), [period])

  const txs = useCachedLiveQuery(
    `summary-txs:${prev.start.getTime()}-${period.end.getTime()}`,
    () => db.transactions.where('date').between(prev.start.getTime(), period.end.getTime(), true, false).toArray(),
    [prev.start.getTime(), period.end.getTime()],
    EMPTY,
  )
  const assets = useCachedLiveQuery('assets', () => db.assets.toArray(), [], EMPTY_ASSETS)
  const categories = useCategories()
  const balances = useBalances()
  const cash = balances.total
  const accounts = useAccounts()
  const accMap = useMemo(() => new Map(accounts.map((a) => [a.id, a])), [accounts])
  const catMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories])

  const data = useMemo(() => {
    const curr = inRange(txs, period)
    const daily = isDailyRange(period)
    return {
      curr,
      t: totals(curr),
      tPrev: totals(inRange(txs, prev)),
      daily,
      dailyPoints: daily ? cumulativeDaily(curr, period) : [],
      monthly: daily ? [] : monthlyBars(curr, period),
      recent: [...curr].sort((a, b) => b.date - a.date).slice(0, 5),
    }
  }, [txs, period, prev])

  const slices = useMemo(() => byCategory(data.curr, donutType, categories), [data.curr, donutType, categories])
  const goalsSaved = useGoalsSaved()
  const assetSum = useMemo(() => assetSummary(assets, categories, cash, goalsSaved), [assets, categories, cash, goalsSaved])

  const onQuick = (a: QuickAction) => {
    if (a === 'manual') openTx()
    else scan(a === 'scan' ? 'receipt' : 'screenshot')
  }

  return (
    <div className="space-y-4">
      <header className="flex items-end justify-between gap-3 pt-1">
        <div>
          <p className="text-[13px] text-ink-2">{formatDayHeading(now)}</p>
          <h1 className="text-[34px] leading-tight font-bold tracking-[-0.025em] text-ink">Summary</h1>
        </div>
        <div className="flex items-end gap-2">
          <IconButton icon={DocumentText} label="PDF report" onClick={() => setReport(true)} className="mb-1" />
          <AddButton label="Add transaction" onClick={() => openTx()} />
        </div>
      </header>

      <PeriodButton period={period} onOpen={() => setPicker(true)} onReset={() => setSpec(null)} />

      <motion.div key={period.label} initial={{ opacity: 0.4 }} animate={{ opacity: 1 }} transition={{ duration: 0.3 }} className="space-y-4">
        <BalanceCard
          cash={cash}
          curr={data.t}
          prev={data.tPrev}
          accounts={accounts}
          balances={balances}
          onOpenAccount={(a) => openAccount({ account: a })}
          onOpenAccounts={onOpenAssets}
        />
        {nudge && <LogNudge onLog={openChat} />}
        <SafeToSpendCard payday={payday} onSetPayday={openPayday} />
        <ChatBar />
        <QuickActions onAction={onQuick} />
        <BillsCard />
        <AssetCard summary={assetSum} onOpen={onOpenAssets} />
        <GoalsCard onSeeAll={onOpenAssets} />
        <TrendChart mode={data.daily ? 'daily' : 'monthly'} daily={data.dailyPoints} monthly={data.monthly} />
        <CashFlowCard />
        <CategoryDonut type={donutType} onTypeChange={setDonutType} slices={slices} />
        <StatGrid
          avgDaily={avgDailyExpense(data.t, period, now)}
          count={data.t.count}
          largest={largestExpense(data.curr)}
          savings={savingsRate(data.t)}
        />

        <section className="pt-2">
          <SectionTitle
            action={
              <button type="button" onClick={onSeeAll} className="flex min-h-11 items-center gap-0.5 pl-3 text-[14px] font-medium text-accent-ink">
                See all
                <Ico icon={ArrowRight2} size={16} variant="Linear" />
              </button>
            }
          >
            Recent
          </SectionTitle>
          <GlassCard className="py-1.5">
            {data.recent.length === 0 ? (
              <div className="flex flex-col items-center gap-2 py-8 text-ink-3">
                <Ico icon={Note} size={28} color="var(--ink-3)" />
                <p className="text-[14px]">No transactions in this period</p>
              </div>
            ) : (
              <ul className="divide-y divide-hairline">
                {data.recent.map((t) => (
                  <li key={t.id}>
                    <TxRow tx={t} category={t.categoryId != null ? catMap.get(t.categoryId) : undefined} accounts={accMap} onClick={() => openTx({ tx: t })} />
                  </li>
                ))}
              </ul>
            )}
          </GlassCard>
        </section>
      </motion.div>

      <PeriodPicker open={picker} current={spec} onClose={() => setPicker(false)} onApply={setSpec} />
      <ReportSheet open={report} period={period} onClose={() => setReport(false)} />
    </div>
  )
}
