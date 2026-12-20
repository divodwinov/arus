import { Add } from 'iconsax-react'
import type { Account } from '../db/db'
import { AccountLogo } from './ui/AccountLogo'
import { formatRp } from '../lib/format'
import { Ico } from '../lib/icons'

/** Chips to pick a bank / e-wallet / cash account, with its balance. */
export function AccountPicker({
  label,
  accounts,
  balances,
  value,
  onChange,
  onNew,
  allowNone,
}: {
  label: string
  accounts: Account[]
  balances: Map<number, number>
  value: number | null
  onChange: (id: number | null) => void
  onNew: () => void
  allowNone?: boolean
}) {
  return (
    <section>
      <p className="mb-2 px-1 text-[13px] text-ink-2">{label}</p>
      <div className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none]">
        {accounts.map((a) => (
          <button
            key={a.id}
            type="button"
            aria-pressed={value === a.id}
            onClick={() => onChange(allowNone && value === a.id ? null : a.id)}
            className={`flex min-h-12 shrink-0 items-center gap-2 rounded-[12px] border-[0.5px] py-1.5 pr-3.5 pl-2.5 text-left transition-colors ${
              value === a.id ? '' : 'glass border-transparent'
            }`}
            style={value === a.id ? { background: `${a.color}1F`, borderColor: `${a.color}80` } : undefined}
          >
            <AccountLogo account={a} size={28} />
            <span className="leading-tight">
              <span className={`block text-[14px] font-medium ${value === a.id ? 'text-ink' : 'text-ink-2'}`}>{a.name}</span>
              <span className="num block text-[11px] text-ink-3">{formatRp(balances.get(a.id) ?? a.openingBalance)}</span>
            </span>
          </button>
        ))}
        <button
          type="button"
          onClick={onNew}
          className="flex min-h-12 shrink-0 items-center gap-1.5 rounded-[12px] border border-dashed border-accent/50 px-3.5 text-[14px] font-medium text-accent-ink"
        >
          <Ico icon={Add} size={18} variant="Linear" />
          {accounts.length ? 'New' : 'Add account'}
        </button>
      </div>
      {allowNone && accounts.length > 0 && value === null && (
        <p className="mt-1.5 px-1 text-[12px] text-ink-3">Not linked to an account — tap one to link it.</p>
      )}
    </section>
  )
}
