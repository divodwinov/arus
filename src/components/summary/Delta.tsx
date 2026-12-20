import { formatPercent } from '../../lib/format'

function Triangle({ up }: { up: boolean }) {
  return (
    <svg width="8" height="7" viewBox="0 0 8 7" aria-hidden className={up ? '' : 'rotate-180'}>
      <path d="M4 0.5 7.6 6.5H0.4z" fill="currentColor" />
    </svg>
  )
}

/**
 * Perubahan % vs periode lalu.
 * `invert` = true untuk pengeluaran: naik itu buruk (merah).
 */
export function Delta({ pct, invert = false, suffix = 'vs prev.' }: { pct: number | null; invert?: boolean; suffix?: string }) {
  if (pct === null || !isFinite(pct)) {
    return <span className="text-[12px] text-ink-3">No prior data</span>
  }
  const up = pct > 0.05
  const flat = Math.abs(pct) <= 0.05
  const good = flat ? null : invert ? !up : up
  const color = good === null ? 'text-ink-2' : good ? 'text-income-ink' : 'text-expense-ink'
  return (
    <span className={`num inline-flex items-center gap-1 text-[12px] font-medium ${color}`}>
      {!flat && <Triangle up={up} />}
      {flat ? 'Same' : formatPercent(pct, Math.abs(pct) < 10 ? 1 : 0)}
      <span className="font-normal text-ink-3">{suffix}</span>
    </span>
  )
}
