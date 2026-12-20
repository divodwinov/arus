import type { Account } from '../../db/db'
import { KIND_ICON } from '../../lib/accounts'
import { brandOf, type Brand } from '../../lib/brands'
import { CategoryBadge } from './CategoryBadge'

/** The real bank / e-wallet logo in a circle; falls back to the account-type icon. */
export function AccountLogo({ account, size = 42 }: { account: Pick<Account, 'name' | 'kind' | 'color' | 'brand'>; size?: number }) {
  const brand = brandOf(account)
  if (!brand) return <CategoryBadge icon={KIND_ICON[account.kind]} color={account.color} size={size} />
  return <BrandLogo brand={brand} size={size} />
}

export function BrandLogo({ brand, size = 42 }: { brand: Brand; size?: number }) {
  const pad = Math.round(size * (brand.pad ?? 0))
  return (
    <span
      className="grid shrink-0 place-items-center overflow-hidden rounded-full shadow-[inset_0_0_0_0.5px_var(--hairline)]"
      style={{ width: size, height: size, background: brand.bg ?? '#fff', padding: pad }}
    >
      <img
        src={brand.logo}
        alt=""
        draggable={false}
        className={`h-full w-full ${pad ? 'object-contain' : 'object-cover'}`}
        style={brand.scale ? { transform: `scale(${brand.scale})` } : undefined}
      />
    </span>
  )
}
