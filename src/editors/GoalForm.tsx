import { Calendar, Trash } from 'iconsax-react'
import { useMemo, useState } from 'react'
import type { Goal } from '../db/db'
import { deleteGoal, saveGoal } from '../db/ops'
import { CategoryBadge } from '../components/ui/CategoryBadge'
import { FieldGroup, FieldRow, MoneyInput, PillButton, TextInput } from '../components/ui/Form'
import { Sheet, SheetHeader, SheetTextButton } from '../components/ui/Sheet'
import { useToast } from '../components/ui/Toast'
import { useGoalTxs } from '../hooks/data'
import { formatRp } from '../lib/format'
import { endOfMonth, GOAL_TEMPLATES, goalProgress, goalSaved } from '../lib/goals'
import { CATEGORY_ICONS, Ico, PALETTE } from '../lib/icons'

export interface GoalFormOpts {
  goal?: Goal
  onCreated?: (id: number) => void
  onDeleted?: () => void
}

const GOAL_ICONS = [
  'SecuritySafe', 'Strongbox', 'Airplane', 'Ship', 'Mobile', 'Monitor', 'Car', 'Driving', 'Home2', 'Building', 'Heart', 'Teacher',
  'Gift', 'Cake', 'Game', 'Music', 'Pet', 'Health', 'Weight', 'Bag2', 'Briefcase', 'Global', 'Happyemoji', 'Award',
]

const pad = (n: number) => String(n).padStart(2, '0')
const toMonth = (ms: number | null) => (ms == null ? '' : `${new Date(ms).getFullYear()}-${pad(new Date(ms).getMonth() + 1)}`)
const fromMonth = (v: string) => {
  const [y, m] = v.split('-').map(Number)
  return y && m ? endOfMonth(new Date(y, m - 1, 1)) : null
}
const PRESETS: [string, number][] = [
  ['6 months', 6],
  ['1 year', 12],
  ['2 years', 24],
]

export function GoalForm({ open, opts, onClose }: { open: boolean; opts: GoalFormOpts; onClose: () => void }) {
  const toast = useToast()
  const txs = useGoalTxs()
  const editing = opts.goal
  const [name, setName] = useState(editing?.name ?? '')
  const [icon, setIcon] = useState(editing?.icon ?? 'Strongbox')
  const [color, setColor] = useState(editing?.color ?? '#34D399')
  const [target, setTarget] = useState(editing?.target ?? 0)
  const [startAmount, setStartAmount] = useState(editing?.startAmount ?? 0)
  const [month, setMonth] = useState(toMonth(editing?.deadline ?? null))
  const [confirmDelete, setConfirmDelete] = useState(false)

  const now = new Date()
  const minMonth = toMonth(now.getTime())
  const deadline = fromMonth(month)
  const valid = name.trim().length > 0 && target > 0 && (deadline == null || month >= minMonth)
  const deposits = editing ? goalSaved({ id: editing.id, startAmount: 0 }, txs) : 0

  const preview = useMemo(() => {
    if (!target) return null
    const g: Goal = { id: editing?.id ?? -1, name, icon, color, target, deadline, startAmount, order: 0, createdAt: editing?.createdAt ?? Date.now() }
    return goalProgress(g, txs, now)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target, deadline, startAmount, txs, editing?.id])

  const save = async () => {
    if (!valid) return
    const id = await saveGoal({ id: editing?.id, name: name.trim(), icon, color, target, deadline, startAmount, sample: editing?.sample })
    onClose()
    if (!editing) opts.onCreated?.(id)
    toast({ message: `${editing ? 'Updated' : 'Created'} · ${name.trim()}` })
  }

  const remove = async () => {
    if (!editing) return
    if (!confirmDelete) return setConfirmDelete(true)
    await deleteGoal(editing.id)
    onClose()
    opts.onDeleted?.()
    toast({ message: `Deleted · ${editing.name}` })
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      label={editing ? 'Edit goal' : 'New goal'}
      header={
        <SheetHeader
          left={<SheetTextButton onClick={onClose}>Cancel</SheetTextButton>}
          title={editing ? 'Edit goal' : 'New goal'}
          right={
            <SheetTextButton strong disabled={!valid} onClick={save}>
              Save
            </SheetTextButton>
          }
        />
      }
    >
      <div className="space-y-5 px-5 pt-2 pb-8">
        <div className="glass flex items-center gap-3 rounded-[14px] px-4 py-3">
          <CategoryBadge icon={icon} color={color} size={48} />
          <TextInput value={name} onChange={(e) => setName(e.target.value)} placeholder="What are you saving for?" className="text-[18px]! font-semibold" />
        </div>

        {!editing && (
          <div className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none]">
            {GOAL_TEMPLATES.map((t) => (
              <button
                key={t.name}
                type="button"
                onClick={() => {
                  setName(t.name)
                  setIcon(t.icon)
                  setColor(t.color)
                }}
                className="glass flex min-h-10 shrink-0 items-center gap-1.5 rounded-full py-1 pr-3.5 pl-1.5 text-[13px] text-ink-2"
              >
                <CategoryBadge icon={t.icon} color={t.color} size={28} />
                {t.name}
              </button>
            ))}
          </div>
        )}

        <FieldGroup>
          <FieldRow label="Target">
            <MoneyInput value={target} onChange={setTarget} />
          </FieldRow>
          <FieldRow label="Saved so far">
            <MoneyInput value={startAmount} onChange={setStartAmount} />
          </FieldRow>
          <FieldRow label="Target date">
            <span className="flex items-center gap-2">
              <input
                type="month"
                value={month}
                min={minMonth}
                onChange={(e) => setMonth(e.target.value)}
                aria-label="Target month"
                className={`num min-w-0 flex-1 bg-transparent py-3 text-[16px] outline-none ${month ? 'text-ink' : 'text-ink-3'}`}
              />
              {!month && <Ico icon={Calendar} size={18} color="var(--ink-3)" />}
            </span>
          </FieldRow>
        </FieldGroup>
        <div className="-mx-5 -mt-3 flex gap-2 overflow-x-auto px-5 [scrollbar-width:none]">
          {PRESETS.map(([label, n]) => {
            const v = toMonth(new Date(now.getFullYear(), now.getMonth() + n - 1, 1).getTime())
            return (
              <button
                key={label}
                type="button"
                onClick={() => setMonth(v)}
                className={`min-h-9 shrink-0 rounded-full px-3.5 text-[13px] ${month === v ? 'bg-accent-ink text-on-accent' : 'glass text-ink-2'}`}
              >
                {label}
              </button>
            )
          })}
          <button
            type="button"
            onClick={() => setMonth('')}
            className={`min-h-9 shrink-0 rounded-full px-3.5 text-[13px] ${!month ? 'bg-accent-ink text-on-accent' : 'glass text-ink-2'}`}
          >
            No deadline
          </button>
        </div>
        <p className="-mt-2 px-1 text-[12px] leading-relaxed text-ink-3">
          “Saved so far” is money you'd already put aside before using Arus{editing && deposits ? ` — deposits made here (${formatRp(deposits)}) are added on top` : ''}.
        </p>

        {preview && preview.status !== 'done' && (
          <div className="rounded-[14px] px-4 py-3" style={{ background: `color-mix(in srgb, ${color} 14%, transparent)` }}>
            {preview.perMonth != null ? (
              <p className="text-[14px] text-ink">
                Set aside <span className="num font-bold">{formatRp(preview.perMonth)}</span> a month for {preview.monthsLeft} month
                {preview.monthsLeft === 1 ? '' : 's'} to reach {formatRp(target)}.
              </p>
            ) : (
              <p className="text-[14px] text-ink">
                <span className="num font-bold">{formatRp(preview.remaining)}</span> to go. Add a target date to see how much to save each month.
              </p>
            )}
          </div>
        )}

        <section>
          <p className="mb-2 px-1 text-[13px] text-ink-2">Color</p>
          <div className="flex flex-wrap gap-2.5">
            {PALETTE.map((c) => (
              <button
                key={c}
                type="button"
                aria-label={`Color ${c}`}
                onClick={() => setColor(c)}
                className="h-9 w-9 rounded-full"
                style={{ background: c, boxShadow: color.toUpperCase() === c ? `0 0 0 3px var(--bg), 0 0 0 5px ${c}` : undefined }}
              />
            ))}
          </div>
        </section>

        <section>
          <p className="mb-2 px-1 text-[13px] text-ink-2">Icon</p>
          <div className="glass grid grid-cols-6 gap-1.5 rounded-[14px] p-2.5">
            {GOAL_ICONS.filter((k) => CATEGORY_ICONS[k]).map((key) => (
              <button
                key={key}
                type="button"
                aria-label={key}
                onClick={() => setIcon(key)}
                className="grid aspect-square place-items-center rounded-[10px] transition-colors"
                style={icon === key ? { background: `${color}26`, boxShadow: `inset 0 0 0 1.5px ${color}` } : undefined}
              >
                <Ico icon={CATEGORY_ICONS[key]} size={24} color={icon === key ? color : 'var(--ink-2)'} variant={icon === key ? 'Bulk' : 'Linear'} />
              </button>
            ))}
          </div>
        </section>

        {editing && (
          <div>
            <PillButton tone="danger" onClick={remove}>
              <Ico icon={Trash} size={20} />
              {confirmDelete ? 'Tap again to delete' : 'Delete goal'}
            </PillButton>
            <p className="mt-2 px-1 text-center text-[12px] text-ink-3">
              {deposits > 0 ? `Its deposits are removed, so ${formatRp(deposits)} goes back to the accounts it came from.` : 'Nothing has been deposited yet.'}
            </p>
          </div>
        )}
      </div>
    </Sheet>
  )
}
