import { motion } from 'framer-motion'
import { ArrowDown2, ArrowLeft2, ArrowRight2, Calendar, CloseCircle, TickCircle } from 'iconsax-react'
import { useEffect, useMemo, useState } from 'react'
import { monthShort } from '../../lib/format'
import { Ico } from '../../lib/icons'
import { spring } from '../../lib/motion'
import {
  addDays, formatMonthRange, formatRange, getPaydayDay, isDefaultSpec, resolvePeriod, startOfDay, ymIndex, ymOf,
  type Period, type PeriodSpec, type YM,
} from '../../lib/period'
import { IconButton } from '../ui/IconButton'
import { SegmentedControl } from '../ui/SegmentedControl'
import { Sheet, SheetHeader, SheetTextButton } from '../ui/Sheet'

/* ---------- Tombol di Ringkasan ---------- */

export function PeriodButton({ period, onOpen, onReset }: { period: Period; onOpen: () => void; onReset: () => void }) {
  const custom = !isDefaultSpec(period.spec)
  return (
    <div className="flex items-center gap-2">
      <motion.button
        type="button"
        onClick={onOpen}
        whileTap={{ scale: 0.98 }}
        transition={spring}
        className="glass flex min-h-[60px] min-w-0 flex-1 items-center gap-3 rounded-[14px] px-3.5 text-left"
      >
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-accent/12">
          <Ico icon={Calendar} size={19} color="var(--accent-ink)" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[16px] font-semibold text-ink">{period.label}</span>
          <span className="block truncate text-[12px] text-ink-3">{period.sublabel ?? 'Custom period'}</span>
        </span>
        <Ico icon={ArrowDown2} size={18} variant="Linear" className="shrink-0 text-ink-3" />
      </motion.button>
      {custom && <IconButton icon={CloseCircle} label="Back to this month" onClick={onReset} size={48} />}
    </div>
  )
}

/* ---------- Sheet pemilih ---------- */

type Tab = 'quick' | 'month' | 'date'

const PRESETS: { spec: PeriodSpec; name: string }[] = [
  { spec: { kind: 'today' }, name: 'Today' },
  { spec: { kind: 'last7' }, name: 'Last 7 days' },
  { spec: { kind: 'mtd' }, name: 'Month to date' },
  { spec: { kind: 'last30' }, name: 'Last 30 days' },
  { spec: { kind: 'lastMonth' }, name: 'Last month' },
  { spec: { kind: 'last3m' }, name: 'Last 3 months' },
  { spec: { kind: 'ytd' }, name: 'Year to date' },
]

const MONTHS = Array.from({ length: 12 }, (_, i) => i)
const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

interface Props {
  open: boolean
  current: PeriodSpec
  onClose: () => void
  onApply: (s: PeriodSpec) => void
}

export function PeriodPicker({ open, current, onClose, onApply }: Props) {
  const now = new Date()
  const today = startOfDay(now)
  const [tab, setTab] = useState<Tab>('quick')

  // pilihan bulan
  const [year, setYear] = useState(now.getFullYear())
  const [ma, setMa] = useState<YM | null>(null)
  const [mb, setMb] = useState<YM | null>(null)
  // pilihan tanggal
  const [cursor, setCursor] = useState<YM>(ymOf(now))
  const [da, setDa] = useState<number | null>(null)
  const [db, setDb] = useState<number | null>(null)

  // sinkronkan dengan pilihan aktif setiap kali sheet dibuka
  useEffect(() => {
    if (!open) return
    const p = resolvePeriod(current)
    if (current.kind === 'months') {
      setTab('month')
      setMa(current.from)
      setMb(ymIndex(current.from) === ymIndex(current.to) ? null : current.to)
      setYear(current.to.y)
    } else if (current.kind === 'dates') {
      setTab('date')
      setDa(current.from)
      setDb(current.to)
      setCursor(ymOf(new Date(current.to)))
    } else {
      setTab('quick')
      setMa(null)
      setMb(null)
      setDa(null)
      setDb(null)
      setYear(now.getFullYear())
      setCursor(ymOf(addDays(p.end, -1)))
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  const apply = (s: PeriodSpec) => {
    onApply(s)
    onClose()
  }

  const canApply = (tab === 'month' && ma) || (tab === 'date' && da !== null)
  const onApplyClick = () => {
    if (tab === 'month' && ma) apply({ kind: 'months', from: ma, to: mb ?? ma })
    if (tab === 'date' && da !== null) apply({ kind: 'dates', from: da, to: db ?? da })
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      label="Choose period"
      header={
        <SheetHeader
          left={<SheetTextButton onClick={onClose}>Cancel</SheetTextButton>}
          title="Period"
          right={
            tab !== 'quick' ? (
              <SheetTextButton strong disabled={!canApply} onClick={onApplyClick}>
                Apply
              </SheetTextButton>
            ) : undefined
          }
        />
      }
    >
      <div className="px-5 pt-2 pb-6">
        <SegmentedControl
          value={tab}
          onChange={setTab}
          options={[
            { value: 'quick', label: 'Quick' },
            { value: 'month', label: 'Month' },
            { value: 'date', label: 'Dates' },
          ]}
        />

        {tab === 'quick' && (
          <ul className="glass mt-4 divide-y divide-hairline rounded-[14px] px-4">
            {(getPaydayDay() > 1 ? [{ spec: { kind: 'payday' } as PeriodSpec, name: 'Since payday' }, ...PRESETS] : PRESETS).map(({ spec, name }) => {
              const p = resolvePeriod(spec, now)
              const active = spec.kind === current.kind
              return (
                <li key={spec.kind}>
                  <button type="button" onClick={() => apply(spec)} className="flex min-h-[56px] w-full items-center gap-3 text-left">
                    <span className="min-w-0 flex-1">
                      <span className={`block text-[15px] ${active ? 'font-semibold text-accent-ink' : 'font-medium text-ink'}`}>{name}</span>
                      <span className="block truncate text-[12px] text-ink-3">{p.label}</span>
                    </span>
                    {active && <Ico icon={TickCircle} size={22} color="var(--accent-ink)" />}
                  </button>
                </li>
              )
            })}
          </ul>
        )}

        {tab === 'month' && (
          <MonthGrid
            year={year}
            setYear={setYear}
            a={ma}
            b={mb}
            now={now}
            onPick={(m) => {
              if (!ma || mb) {
                setMa(m)
                setMb(null)
              } else if (ymIndex(m) === ymIndex(ma)) {
                setMb(null)
              } else {
                const [x, y] = ymIndex(m) < ymIndex(ma) ? [m, ma] : [ma, m]
                setMa(x)
                setMb(y)
              }
            }}
          />
        )}

        {tab === 'date' && (
          <DateGrid
            cursor={cursor}
            setCursor={setCursor}
            a={da}
            b={db}
            today={today}
            onPick={(t) => {
              if (da === null || db !== null) {
                setDa(t)
                setDb(null)
              } else if (t < da) {
                setDb(da)
                setDa(t)
              } else {
                setDb(t)
              }
            }}
          />
        )}
      </div>
    </Sheet>
  )
}

function Summary({ text, hint }: { text: string | null; hint: string }) {
  return (
    <div className="mt-4 min-h-[48px] rounded-[12px] bg-accent/8 px-4 py-3">
      {text ? <p className="text-[15px] font-semibold text-accent-ink">{text}</p> : <p className="text-[14px] text-ink-2">{hint}</p>}
    </div>
  )
}

function NavRow({ label, onPrev, onNext, nextDisabled }: { label: string; onPrev: () => void; onNext: () => void; nextDisabled: boolean }) {
  return (
    <div className="mt-4 flex items-center gap-3">
      <IconButton icon={ArrowLeft2} label="Previous" onClick={onPrev} />
      <p className="flex-1 text-center text-[16px] font-semibold text-ink">{label}</p>
      <IconButton icon={ArrowRight2} label="Next" onClick={onNext} disabled={nextDisabled} />
    </div>
  )
}

function MonthGrid({
  year, setYear, a, b, now, onPick,
}: {
  year: number
  setYear: (y: number) => void
  a: YM | null
  b: YM | null
  now: Date
  onPick: (m: YM) => void
}) {
  const nowIdx = ymIndex(ymOf(now))
  const ai = a ? ymIndex(a) : null
  const bi = b ? ymIndex(b) : null
  return (
    <>
      <Summary
        text={a ? formatMonthRange(a, b ?? a) : null}
        hint="Tap one month, or two months for a range."
      />
      <NavRow label={String(year)} onPrev={() => setYear(year - 1)} onNext={() => setYear(year + 1)} nextDisabled={year >= now.getFullYear()} />
      <div className="mt-3 grid grid-cols-4 gap-y-2">
        {MONTHS.map((m) => {
          const idx = year * 12 + m
          const future = idx > nowIdx
          const isEnd = idx === ai || idx === bi
          const inside = ai !== null && bi !== null && idx > ai && idx < bi
          const bandStart = ai !== null && bi !== null && idx === ai
          const bandEnd = ai !== null && bi !== null && idx === bi
          return (
            <div
              key={m}
              className={`flex justify-center ${inside ? 'bg-accent/12' : ''} ${bandStart ? 'rounded-l-full bg-linear-to-r from-transparent from-50% to-accent/12 to-50%' : ''} ${
                bandEnd ? 'rounded-r-full bg-linear-to-l from-transparent from-50% to-accent/12 to-50%' : ''
              }`}
            >
              <button
                type="button"
                disabled={future}
                onClick={() => onPick({ y: year, m })}
                className={`h-12 w-full max-w-[76px] rounded-full text-[15px] font-medium transition-colors disabled:opacity-30 ${
                  isEnd ? 'bg-accent-ink text-on-accent' : idx === nowIdx ? 'text-accent-ink' : 'text-ink'
                }`}
              >
                {monthShort(m)}
              </button>
            </div>
          )
        })}
      </div>
    </>
  )
}

function DateGrid({
  cursor, setCursor, a, b, today, onPick,
}: {
  cursor: YM
  setCursor: (c: YM) => void
  a: number | null
  b: number | null
  today: Date
  onPick: (t: number) => void
}) {
  const cells = useMemo(() => {
    const first = new Date(cursor.y, cursor.m, 1)
    const lead = (first.getDay() + 6) % 7 // Monday = 0
    const days = new Date(cursor.y, cursor.m + 1, 0).getDate()
    return [...Array(lead).fill(null), ...Array.from({ length: days }, (_, i) => new Date(cursor.y, cursor.m, i + 1).getTime())] as (number | null)[]
  }, [cursor])

  const shift = (n: number) => {
    const d = new Date(cursor.y, cursor.m + n, 1)
    setCursor(ymOf(d))
  }
  const t0 = today.getTime()
  const lo = a !== null && b !== null ? Math.min(a, b) : null
  const hi = a !== null && b !== null ? Math.max(a, b) : null

  return (
    <>
      <Summary
        text={a !== null ? formatRange(new Date(a), new Date(b ?? a)) : null}
        hint="Tap a start date, then an end date."
      />
      <NavRow
        label={`${new Intl.DateTimeFormat('en-US', { month: 'long' }).format(new Date(cursor.y, cursor.m, 1))} ${cursor.y}`}
        onPrev={() => shift(-1)}
        onNext={() => shift(1)}
        nextDisabled={ymIndex(cursor) >= ymIndex(ymOf(today))}
      />
      <div className="mt-3 grid grid-cols-7 text-center text-[12px] font-medium text-ink-3">
        {WEEKDAYS.map((w) => (
          <span key={w} className="py-1.5">
            {w}
          </span>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-y-1">
        {cells.map((t, i) => {
          if (t === null) return <span key={`x${i}`} />
          const future = t > t0
          const isEnd = t === a || t === b
          const inside = lo !== null && hi !== null && t > lo && t < hi
          const bandStart = lo !== null && hi !== null && lo !== hi && t === lo
          const bandEnd = lo !== null && hi !== null && lo !== hi && t === hi
          return (
            <div
              key={t}
              className={`flex justify-center ${inside ? 'bg-accent/12' : ''} ${bandStart ? 'bg-linear-to-r from-transparent from-50% to-accent/12 to-50%' : ''} ${
                bandEnd ? 'bg-linear-to-l from-transparent from-50% to-accent/12 to-50%' : ''
              }`}
            >
              <button
                type="button"
                disabled={future}
                onClick={() => onPick(t)}
                className={`num h-11 w-11 rounded-full text-[15px] transition-colors disabled:opacity-25 ${
                  isEnd ? 'bg-accent-ink font-bold text-on-accent' : t === t0 ? 'font-bold text-accent-ink' : 'text-ink'
                }`}
              >
                {new Date(t).getDate()}
              </button>
            </div>
          )
        })}
      </div>
    </>
  )
}
