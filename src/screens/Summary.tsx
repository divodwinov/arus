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
import { CapturesCard } from '../components/Captures'
import { ChatBar } from '../components/ChatBar'
import { CashFlowCard } from '../components/summary/CashFlowCard'
import { ReportSheet } from '../components/ReportSheet'
import { IconButton } from '../components/ui/IconButton'
import { GoalsCard } from '../components/GoalRow'
import { TxRow } from '../components/TxRow'
import { GlassCard, SectionTitle } from '../components/ui/GlassCard'
import { EyeAllButton, Hideable } from '../components/ui/Hideable'
import { useEditors } from '../editors/context'
import { AddButton } from './Activity'
import { useAccounts, useBalances, useCachedLiveQuery, useCategories, useDebts, useDebtTxs, useGoalsSaved, useSetting } from '../hooks/data'
import { debtsRemaining } from '../lib/debts'
import { formatDayHeading } from '../lib/format'
import { Ico } from '../lib/icons'
import { defaultSpec, previousRange, resolvePeriod, setPaydayDay, type PeriodSpec } from '../lib/period'
import { SafeToSpendCard } from '../components/summary/SafeToSpendCard'
import { BudgetsCard } from '../components/summary/BudgetsCard'
import { HealthCard } from '../components/summary/HealthCard'
import { AlertsButton } from '../components/AlertsButton'
import { BookSwitcher } from '../components/Books'
import { BillsCard } from '../components/summary/BillsCard'
import {
  assetSummary, avgDailyExpense, byCategory, cumulativeDaily, inRange, isDailyRange, largestExpense, monthlyBars,
  savingsRate, totals,
} from '../lib/stats'

const EMPTY: Transaction[] = []
const EMPTY_ASSETS: Asset[] = []

export function Summary({ onSeeAll, onOpenAssets, onOpenCategories }: { onSeeAll: () => void; onOpenAssets: () => void; onOpenCategories: () => void }) {
  const payday = useSetting<number>('paydayDay', 1)
  const budget = useSetting<number>('spendBudget', 0)
  setPaydayDay(payday)
  // null = the default period (since payday, or month to date)
  const [chosen, setSpec] = useState<PeriodSpec | null>(null)
  const spec = useMemo(() => chosen ?? defaultSpec(), [chosen, payday])
  const [picker, setPicker] = useState(false)
  const [report, setReport] = useState(false)
  const [donutType, setDonutType] = useState<'expense' | 'income'>('expense')
  const { openTx, openAccount, scan, openPayday, openBudget } = useEditors()

  const now = new Date()
  const period = useMemo(() => resolvePeriod(spec), [spec])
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
  const debts = useDebts()
  const debtTxs = useDebtTxs()
  const owed = useMemo(() => debtsRemaining(debts, debtTxs), [debts, debtTxs])

  const onQuick = (a: QuickAction) => {
    if (a === 'manual') openTx()
    else scan(a === 'scan' ? 'receipt' : 'screenshot')
  }

  return (
    <div className="space-y-4">
      <header className="pt-1">
        <BookSwitcher />
        {/* Its own full-width line: beside the four buttons a long date would wrap. */}
        <p className="text-[13px] text-ink-2">{formatDayHeading(now)}</p>
        <div className="flex items-end justify-between gap-3 max-[389px]:gap-2">
          <h1 className="text-[34px] leading-tight font-bold tracking-[-0.025em] text-ink max-[389px]:text-[32px] max-[374px]:text-[29px] max-[359px]:text-[21px]">Summary</h1>
          <div className="flex shrink-0 items-end gap-1.5 max-[389px]:gap-1 max-[359px]:gap-0.5">
            <EyeAllButton className="mb-1" />
            <AlertsButton className="mb-1" />
            <IconButton icon={DocumentText} label="PDF report" onClick={() => setReport(true)} className="mb-1" />
            <AddButton label="Add transaction" onClick={() => openTx()} />
          </div>
        </div>
      </header>

      <PeriodButton period={period} onOpen={() => setPicker(true)} onReset={() => setSpec(null)} />

      <Hideable id="recent">
        <CapturesCard />
      </Hideable>

      <motion.div key={period.label} initial={{ opacity: 0.4 }} animate={{ opacity: 1 }} transition={{ duration: 0.3 }} className="space-y-4">
        <Hideable id="accounts">
          <BalanceCard
            cash={cash}
            curr={data.t}
            prev={data.tPrev}
            accounts={accounts}
            balances={balances}
            onOpenAccount={(a) => openAccount({ account: a })}
            onOpenAccounts={onOpenAssets}
          />
        </Hideable>
        <Hideable id="safe-to-spend">
          <SafeToSpendCard payday={payday} budget={budget} onSetPayday={openPayday} onSetBudget={openBudget} />
        </Hideable>
        <ChatBar />
        <QuickActions onAction={onQuick} />
        <Hideable id="budgets">
          <BudgetsCard onSeeAll={onOpenCategories} />
        </Hideable>
        <Hideable id="bills">
          <BillsCard />
        </Hideable>
        <Hideable id="wealth">
          <AssetCard summary={assetSum} debts={owed} onOpen={onOpenAssets} />
        </Hideable>
        <HealthCard liquid={cash} assets={assetSum.value} debts={owed} />
        <Hideable id="goals">
          <GoalsCard onSeeAll={onOpenAssets} />
        </Hideable>
        <Hideable id="trend">
          <TrendChart mode={data.daily ? 'daily' : 'monthly'} daily={data.dailyPoints} monthly={data.monthly} />
        </Hideable>
        <Hideable id="cash-flow">
          <CashFlowCard />
        </Hideable>
        <Hideable id="categories">
          <CategoryDonut type={donutType} onTypeChange={setDonutType} slices={slices} />
        </Hideable>
        <StatGrid
          avgDaily={avgDailyExpense(data.t, period, now)}
          count={data.t.count}
          largest={largestExpense(data.curr)}
          savings={savingsRate(data.t)}
        />

        <Hideable id="recent">
          <section className="pt-2">
            <SectionTitle
              eye={data.recent.length > 0 ? 'Recent' : undefined}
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
        </Hideable>
      </motion.div>

      <PeriodPicker open={picker} current={spec} onClose={() => setPicker(false)} onApply={setSpec} />
      <ReportSheet open={report} period={period} onClose={() => setReport(false)} />
    </div>
  )
}
