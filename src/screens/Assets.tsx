import { Add, ArrowSwapHorizontal, EmptyWallet, Warning2 } from 'iconsax-react'
import { useMemo, useState } from 'react'
import { db, type Asset } from '../db/db'
import { assignUnlinked } from '../db/ops'
import { AccountLogo } from '../components/ui/AccountLogo'
import { CategoryBadge } from '../components/ui/CategoryBadge'
import { Chip } from '../components/ui/Chip'
import { GlassCard } from '../components/ui/GlassCard'
import { EyeButton, Hideable, Rp } from '../components/ui/Hideable'
import { Sheet, SheetHeader, SheetTextButton } from '../components/ui/Sheet'
import { useToast } from '../components/ui/Toast'
import { useAccounts, useBalances, useCachedLiveQuery, useCategories, useDebts, useDebtTxs, useGoals, useGoalTxs } from '../hooks/data'
import { debtsRemaining } from '../lib/debts'
import { GoalRow } from '../components/GoalRow'
import { WealthCard } from '../components/WealthCard'
import { DebtsSection } from '../components/DebtsSection'
import { goalProgress, goalSaved } from '../lib/goals'
import { useEditors } from '../editors/context'
import { AddButton } from './Activity'
import { KIND_ICON, KIND_LABEL } from '../lib/accounts'
import { formatPercent } from '../lib/format'
import { categoryIcon, Ico } from '../lib/icons'
import { assetSummary, CASH_ASSET_ID, GOALS_ASSET_ID } from '../lib/stats'

const EMPTY: Asset[] = []

export function Assets() {
  const { openAsset, openAccount, openTx, openGoal, openGoalForm } = useEditors()
  const toast = useToast()
  const assets = useCachedLiveQuery('assets', () => db.assets.toArray(), [], EMPTY)
  const categories = useCategories()
  const accounts = useAccounts()
  const balances = useBalances()
  const cash = balances.total
  const goals = useGoals()
  const goalTxs = useGoalTxs()
  const goalsSaved = useMemo(() => goals.reduce((n, g) => n + goalSaved(g, goalTxs), 0), [goals, goalTxs])
  const s = useMemo(() => assetSummary(assets, categories, cash, goalsSaved), [assets, categories, cash, goalsSaved])
  const investGroups = s.groups.filter((g) => g.category.id !== CASH_ASSET_ID && g.category.id !== GOALS_ASSET_ID)
  const investValue = investGroups.reduce((n, g) => n + g.value, 0)
  const investCost = investGroups.reduce((n, g) => n + g.invested, 0)
  const debts = useDebts()
  const debtTxs = useDebtTxs()
  const owed = useMemo(() => debtsRemaining(debts, debtTxs), [debts, debtTxs])
  const [assignOpen, setAssignOpen] = useState(false)

  return (
    <div className="space-y-5">
      <header className="flex items-end justify-between gap-3 pt-6">
        <h1 className="text-[34px] leading-tight font-bold tracking-[-0.025em] text-ink">Assets</h1>
        <AddButton label="Add asset" onClick={() => openAsset()} />
      </header>

      <Hideable id="wealth">
        <WealthCard
          cash={cash}
          goals={goalsSaved}
          investValue={investValue}
          investCost={investCost}
          debts={owed}
          counts={{ accounts: accounts.length, goals: goals.length, assets: assets.length }}
        />
      </Hideable>

      {/* accounts */}
      <Hideable id="accounts">
        <section>
          <div className="mb-2 flex items-center gap-2 px-1">
            <h2 className="text-[17px] font-semibold text-ink">Bank & e-wallet</h2>
            {accounts.length > 0 && <EyeButton label="Bank & e-wallet" className="-ml-3!" />}
            <span className="flex-1" />
            {accounts.length >= 2 && (
              <button
                type="button"
                onClick={() => openTx({ prefill: { type: 'transfer' } })}
                className="glass flex min-h-9 items-center gap-1 rounded-full px-3 text-[13px] font-medium text-accent-ink"
              >
                <Ico icon={ArrowSwapHorizontal} size={16} variant="Linear" />
                Transfer
              </button>
            )}
            <button
              type="button"
              onClick={() => openAccount()}
              className="glass flex min-h-9 items-center gap-1 rounded-full px-3 text-[13px] font-medium text-accent-ink"
            >
              <Ico icon={Add} size={16} variant="Linear" />
              Add
            </button>
          </div>
          <GlassCard padded={false} className="divide-y divide-hairline px-4">
            {accounts.length === 0 && (
              <button type="button" onClick={() => openAccount()} className="flex w-full items-center gap-3 py-4 text-left">
                <CategoryBadge icon="Bank" color="#22B5C9" />
                <div className="min-w-0 flex-1">
                  <p className="text-[15px] font-medium text-ink">Add your first account</p>
                  <p className="text-[12px] text-ink-3">BCA, Jago, GoPay, cash… each with its own balance</p>
                </div>
              </button>
            )}
            {accounts.map((a) => {
              const bal = balances.byAccount.get(a.id) ?? a.openingBalance
              return (
                <button
                  type="button"
                  key={a.id}
                  onClick={() => openAccount({ account: a })}
                  className="flex min-h-[64px] w-full items-center gap-3 py-2.5 text-left"
                >
                  <AccountLogo account={a} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[15px] font-medium text-ink">{a.name}</p>
                    <p className="truncate text-[12px] text-ink-3">{KIND_LABEL[a.kind]}</p>
                  </div>
                  <p className={`num shrink-0 text-[15px] font-bold ${bal < 0 ? 'text-expense-ink' : 'text-ink'}`}><Rp n={bal} /></p>
                </button>
              )
            })}
            {balances.unlinkedCount > 0 && (
              <button
                type="button"
                onClick={() => (accounts.length ? setAssignOpen(true) : openAccount())}
                className="flex min-h-[64px] w-full items-center gap-3 py-2.5 text-left"
              >
                <span className="grid h-[42px] w-[42px] shrink-0 place-items-center rounded-full bg-[#F2A20C1F]">
                  <Ico icon={Warning2} size={22} color="#D98E04" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[15px] font-medium text-ink">Not in an account</p>
                  <p className="truncate text-[12px] text-ink-3">
                    {balances.unlinkedCount} transaction{balances.unlinkedCount === 1 ? '' : 's'} · tap to assign
                  </p>
                </div>
                <p className={`num shrink-0 text-[15px] font-bold ${balances.unlinked < 0 ? 'text-expense-ink' : 'text-ink'}`}>
                  <Rp n={balances.unlinked} />
                </p>
              </button>
            )}
          </GlassCard>
        </section>
      </Hideable>

      {/* savings goals */}
      <Hideable id="goals">
        <section>
          <div className="mb-2 flex items-center gap-2 px-1">
            <h2 className="text-[17px] font-semibold text-ink">Savings goals</h2>
            {goals.length > 0 && <EyeButton label="Savings goals" className="-ml-3!" />}
            <span className="flex-1" />
            <button
              type="button"
              onClick={() => openGoalForm({ onCreated: openGoal })}
              className="glass flex min-h-9 items-center gap-1 rounded-full px-3 text-[13px] font-medium text-accent-ink"
            >
              <Ico icon={Add} size={16} variant="Linear" />
              New
            </button>
          </div>
          <GlassCard padded={false} className="divide-y divide-hairline px-4">
            {goals.map((g) => (
              <GoalRow key={g.id} goal={g} progress={goalProgress(g, goalTxs)} onClick={() => openGoal(g.id)} />
            ))}
            {goals.length === 0 && (
              <button type="button" onClick={() => openGoalForm({ onCreated: openGoal })} className="flex w-full items-center gap-3 py-4 text-left">
                <CategoryBadge icon="Strongbox" color="#34D399" />
                <div className="min-w-0 flex-1">
                  <p className="text-[15px] font-medium text-ink">Start a savings goal</p>
                  <p className="text-[12px] text-ink-3">Set a target and date, then deposit from your accounts</p>
                </div>
              </button>
            )}
          </GlassCard>
        </section>
      </Hideable>

      {/* debts */}
      <Hideable id="debts">
        <DebtsSection />
      </Hideable>

      {/* investments */}
      <Hideable id="investments">
        <div className="flex items-center px-1 pt-2">
          <h2 className="text-[17px] font-semibold text-ink">Investments</h2>
          {investGroups.length > 0 && <EyeButton label="Investments" />}
        </div>
        {investGroups.length === 0 ? (
          <GlassCard className="flex flex-col items-center gap-2 py-10 text-ink-3">
            <Ico icon={EmptyWallet} size={30} color="var(--ink-3)" />
            <p className="text-[14px]">No investments yet</p>
          </GlassCard>
        ) : (
          investGroups.map((g) => (
            <section key={String(g.category.id)}>
              <div className="mb-2 flex items-center gap-2.5 px-1">
                <CategoryBadge icon={g.category.icon} color={g.category.color} size={30} />
                <h3 className="flex-1 text-[15px] font-semibold text-ink">{g.category.name}</h3>
                <span className="num text-[14px] text-ink-2"><Rp n={g.value} /></span>
              </div>
              <GlassCard padded={false} className="divide-y divide-hairline px-4">
                {g.assets.map((a) => {
                  const gain = a.value - a.invested
                  const pct = a.invested ? (gain / a.invested) * 100 : null
                  const good = gain >= 0
                  return (
                    <button
                      type="button"
                      key={a.id}
                      onClick={() => openAsset({ asset: assets.find((x) => x.id === a.id) })}
                      className="flex min-h-[64px] w-full items-center gap-3 py-2.5 text-left"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[15px] font-medium text-ink">{a.name}</p>
                        <p className="num truncate text-[12px] text-ink-3">
                          Cost <Rp n={a.invested} />
                          {a.note ? ` · ${a.note}` : ''}
                        </p>
                      </div>
                      <div className="shrink-0 text-right">
                        <p className="num text-[15px] font-bold text-ink"><Rp n={a.value} /></p>
                        {pct !== null && gain !== 0 && (
                          <p className={`num text-[12px] font-medium ${good ? 'text-income-ink' : 'text-expense-ink'}`}>
                            {good ? '+' : '−'}
                            {formatPercent(pct, 1)}
                          </p>
                        )}
                      </div>
                    </button>
                  )
                })}
              </GlassCard>
            </section>
          ))
        )}
      </Hideable>

      <p className="px-1 text-[13px] leading-relaxed text-ink-3">
        Account balances update automatically from every transaction linked to them. Tap an investment to deposit, withdraw or
        update its market value.
      </p>

      <Sheet
        open={assignOpen}
        onClose={() => setAssignOpen(false)}
        label="Assign transactions"
        header={<SheetHeader left={<SheetTextButton onClick={() => setAssignOpen(false)}>Cancel</SheetTextButton>} title="Not in an account" />}
      >
        <div className="space-y-4 px-5 pt-2 pb-8">
          <p className="text-[14px] leading-relaxed text-ink-2">
            {balances.unlinkedCount === 1
              ? '1 transaction isn’t linked to an account yet. Move it to:'
              : `${balances.unlinkedCount} transactions aren’t linked to an account yet. Move them all to:`}
          </p>
          <div className="flex flex-wrap gap-2">
            {accounts.map((a) => (
              <Chip
                key={a.id}
                label={a.name}
                icon={categoryIcon(KIND_ICON[a.kind])}
                color={a.color}
                onClick={async () => {
                  const n = await assignUnlinked(a.id)
                  setAssignOpen(false)
                  toast({ message: `${n} transaction${n === 1 ? '' : 's'} moved to ${a.name}` })
                }}
              />
            ))}
          </div>
          <p className="text-[12px] leading-relaxed text-ink-3">You can also open any transaction and pick its account one by one.</p>
        </div>
      </Sheet>
    </div>
  )
}
