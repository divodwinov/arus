import { EmptyWallet } from 'iconsax-react'
import { useMemo, useState } from 'react'
import { db, type Asset } from '../db/db'
import { CategoryBadge } from '../components/ui/CategoryBadge'
import { GlassCard } from '../components/ui/GlassCard'
import { useCachedLiveQuery, useCashBalance, useCategories } from '../hooks/data'
import { useEditors } from '../editors/context'
import { AddButton } from './Activity'
import { RollingNumber } from '../components/ui/RollingNumber'
import { StartingCashSheet } from '../editors/StartingCashSheet'
import { formatPercent, formatRp } from '../lib/format'
import { Ico } from '../lib/icons'
import { assetSummary, CASH_ASSET_ID } from '../lib/stats'

const EMPTY: Asset[] = []

export function Assets() {
  const { openAsset } = useEditors()
  const [startOpen, setStartOpen] = useState(false)
  const assets = useCachedLiveQuery('assets', () => db.assets.toArray(), [], EMPTY)
  const categories = useCategories()
  const cash = useCashBalance()
  const s = useMemo(() => assetSummary(assets, categories, cash), [assets, categories, cash])
  const up = s.gain >= 0

  return (
    <div className="space-y-5">
      <header className="flex items-end justify-between gap-3 pt-6">
        <h1 className="text-[34px] leading-tight font-bold tracking-[-0.025em] text-ink">Assets</h1>
        <AddButton label="Add asset" onClick={() => openAsset()} />
      </header>

      <GlassCard>
        <p className="text-[14px] font-medium text-ink-2">Total assets</p>
        <p className="num mt-1 text-[34px] leading-tight font-semibold tracking-[-0.02em] text-ink">
          <RollingNumber text={formatRp(s.value)} />
        </p>
        <div className="mt-4 grid grid-cols-2 gap-2.5">
          <div className="rounded-[20px] bg-tile p-3">
            <p className="text-[13px] text-ink-2">Cost</p>
            <p className="num mt-1 truncate text-[16px] font-semibold text-ink">
              <RollingNumber text={formatRp(s.invested)} />
            </p>
          </div>
          <div className="rounded-[20px] bg-tile p-3">
            <p className="text-[13px] text-ink-2">Gain / loss</p>
            <p className={`num mt-1 truncate text-[16px] font-semibold ${up ? 'text-income-ink' : 'text-expense-ink'}`}>
              <RollingNumber text={`${up ? '+' : '−'}${formatRp(Math.abs(s.gain))}`} />
            </p>
            {s.gainPct !== null && (
              <p className={`num text-[12px] ${up ? 'text-income-ink' : 'text-expense-ink'}`}>
                {up ? '+' : '−'}
                {formatPercent(s.gainPct, 1)}
              </p>
            )}
          </div>
        </div>
      </GlassCard>

      {s.groups.length === 0 ? (
        <GlassCard className="flex flex-col items-center gap-2 py-10 text-ink-3">
          <Ico icon={EmptyWallet} size={30} color="var(--ink-3)" />
          <p className="text-[14px]">No assets yet</p>
        </GlassCard>
      ) : (
        s.groups.map((g) => (
          <section key={String(g.category.id)}>
            <div className="mb-2 flex items-center gap-2.5 px-1">
              <CategoryBadge icon={g.category.icon} color={g.category.color} size={30} />
              <h2 className="flex-1 text-[15px] font-semibold text-ink">{g.category.name}</h2>
              <span className="num text-[14px] font-medium text-ink-2">{formatRp(g.value)}</span>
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
                    onClick={() =>
                      a.id === CASH_ASSET_ID
                        ? setStartOpen(true)
                        : openAsset({ asset: assets.find((x) => x.id === a.id) })
                    }
                    className="flex min-h-[64px] w-full items-center gap-3 py-2.5 text-left"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="flex items-center gap-1.5 truncate text-[15px] font-medium text-ink">
                        {a.name}
                        {a.id === CASH_ASSET_ID && (
                          <span className="rounded-full bg-accent/12 px-1.5 py-px text-[10px] font-semibold text-accent-ink">AUTO</span>
                        )}
                      </p>
                      <p className="num truncate text-[12px] text-ink-3">
                        {a.id === CASH_ASSET_ID ? 'Starting cash + income − expenses − investments' : `Cost ${formatRp(a.invested)}${a.note ? ` · ${a.note}` : ''}`}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="num text-[15px] font-semibold text-ink">{formatRp(a.value)}</p>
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

      <p className="px-1 text-[13px] leading-relaxed text-ink-3">
        Total assets include your cash balance, which updates automatically from every transaction. Tap Cash balance to set
        your starting cash; tap any other asset to deposit, withdraw or update its market value.
      </p>
      <StartingCashSheet open={startOpen} onClose={() => setStartOpen(false)} />
    </div>
  )
}
