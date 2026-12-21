import { MoneyRecive, MoneySend, Strongbox } from 'iconsax-react'
import type { ReactNode } from 'react'
import type { Account } from '../../db/db'
import type { Balances } from '../../lib/accounts'
import { AccountLogo } from '../ui/AccountLogo'
import { formatPercent } from '../../lib/format'
import { Ico } from '../../lib/icons'
import { pctChange, savingsRate, type Totals } from '../../lib/stats'
import { GlassCard } from '../ui/GlassCard'
import { EyeButton, useMoney } from '../ui/Hideable'
import { RollingNumber } from '../ui/RollingNumber'
import { Delta } from './Delta'

/** Hero: liquid cash on hand (all time) + this period's income, expenses and savings. */
export function BalanceCard({
  cash,
  curr,
  prev,
  accounts = [],
  balances,
  onOpenAccount,
  onOpenAccounts,
}: {
  cash: number
  curr: Totals
  prev: Totals
  accounts?: Account[]
  balances?: Balances
  onOpenAccount?: (a: Account) => void
  onOpenAccounts?: () => void
}) {
  const money = useMoney()
  const rate = savingsRate(curr)
  const neg = cash < 0 && !money.hidden
  const abs = Math.abs(Math.round(cash)).toLocaleString('en-US')
  const netUp = curr.net >= 0
  const investShare = curr.income ? (curr.invested / curr.income) * 100 : null

  return (
    <GlassCard hero>
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center">
          <p className="text-[14px] text-ink-2">Cash balance</p>
          <EyeButton label="Cash balance" />
        </div>
        {rate !== null && (
          <span
            className={`num rounded-full px-2.5 py-1 text-[12px] font-bold ${
              rate >= 0 ? 'bg-accent-ink text-on-accent' : 'bg-expense text-white'
            }`}
          >
            {rate >= 0 ? 'Saved' : 'Deficit'} {formatPercent(rate)}
          </span>
        )}
      </div>

      <p className="num mt-1.5 flex items-baseline gap-1.5 font-bold tracking-[-0.02em] text-ink">
        <span className="text-[22px] font-normal text-ink-2">{neg ? '−Rp' : 'Rp'}</span>
        <RollingNumber className="text-[38px] leading-tight" text={money.mask(abs)} />
      </p>
      <p className="num mt-0.5 text-[13px] text-ink-2">
        <span className={`font-semibold ${netUp ? 'text-income-ink' : 'text-expense-ink'}`}>
          {money.rp(curr.net, { sign: true })}
        </span>{' '}
        net this period
      </p>

      {/* every account at a glance */}
      {(accounts.length > 0 || !!balances?.unlinkedCount) && (
        <div className="-mx-5 mt-3.5 flex gap-2 overflow-x-auto px-5 [scrollbar-width:none]">
          {accounts.map((a) => (
            <button
              key={a.id}
              type="button"
              onClick={() => onOpenAccount?.(a)}
              className="hero-tile flex shrink-0 items-center gap-2 rounded-[12px] py-2 pr-3.5 pl-2.5 text-left"
            >
              <AccountLogo account={a} size={28} />
              <span className="leading-tight">
                <span className="block text-[12px] text-ink-2">{a.name}</span>
                <span className="num block text-[13px] font-bold text-ink">{money.rp(balances?.byAccount.get(a.id) ?? a.openingBalance)}</span>
              </span>
            </button>
          ))}
          {!!balances?.unlinkedCount && (
            <button
              type="button"
              onClick={onOpenAccounts}
              className="hero-tile flex shrink-0 items-center rounded-[12px] px-3.5 py-2 text-left leading-tight"
            >
              <span>
                <span className="block text-[12px] text-ink-2">Not in an account</span>
                <span className="num block text-[13px] font-bold text-ink">{money.rp(balances.unlinked)}</span>
              </span>
            </button>
          )}
        </div>
      )}

      <div className="mt-4 grid grid-cols-2 gap-2.5">
        <Pill
          label="Income"
          amount={curr.income}
          icon={<Ico icon={MoneyRecive} size={18} color="var(--income-ink)" />}
          delta={<Delta pct={pctChange(curr.income, prev.income)} />}
        />
        <Pill
          label="Expenses"
          amount={curr.expense}
          icon={<Ico icon={MoneySend} size={18} color="var(--expense-ink)" />}
          delta={<Delta pct={pctChange(curr.expense, prev.expense)} invert />}
        />
      </div>

      <div className="hero-tile mt-2.5 flex items-center gap-3 rounded-[14px] p-3">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-accent-ink/15">
          <Ico icon={Strongbox} size={19} color="var(--accent-ink)" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[13px] text-ink-2">Saved & invested</p>
          <p className="num truncate text-[15px] font-bold text-ink">
            <RollingNumber text={`${curr.invested < 0 && !money.hidden ? '−' : ''}${money.rp(Math.abs(curr.invested))}`} />
            {investShare !== null && curr.invested > 0 && (
              <span className="font-normal text-[12px] text-ink-3"> · {formatPercent(investShare)} of income</span>
            )}
          </p>
        </div>
      </div>
    </GlassCard>
  )
}

function Pill({ label, amount, icon, delta }: { label: string; amount: number; icon: ReactNode; delta: ReactNode }) {
  const money = useMoney()
  return (
    <div className="hero-tile rounded-[14px] p-3">
      <div className="flex items-center gap-2">
        {icon}
        <span className="text-[13px] text-ink-2">{label}</span>
      </div>
      <p className="num mt-2 truncate text-[16px] font-bold text-ink">
        <RollingNumber text={money.rp(amount)} />
      </p>
      <div className="mt-0.5">{delta}</div>
    </div>
  )
}
