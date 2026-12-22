import { Trash } from 'iconsax-react'
import { useState } from 'react'
import type { Category, CategoryKind } from '../db/db'
import { deleteCategory, saveCategory } from '../db/ops'
import { CategoryBadge } from '../components/ui/CategoryBadge'
import { FieldGroup, FieldRow, MoneyInput, PillButton, TextArea, TextInput } from '../components/ui/Form'
import { SegmentedControl } from '../components/ui/SegmentedControl'
import { Sheet, SheetHeader, SheetTextButton } from '../components/ui/Sheet'
import { useToast } from '../components/ui/Toast'
import { CATEGORY_ICONS, Ico, PALETTE } from '../lib/icons'

export interface CategoryOpenOpts {
  category?: Category
  type?: CategoryKind
  onCreated?: (id: number) => void
}

const TYPE_LABEL: Record<CategoryKind, string> = { expense: 'Expense', income: 'Income', asset: 'Asset' }

export function CategoryForm({ open, opts, onClose }: { open: boolean; opts: CategoryOpenOpts; onClose: () => void }) {
  const toast = useToast()
  const editing = opts.category
  const [type, setType] = useState<CategoryKind>(editing?.type ?? opts.type ?? 'expense')
  const [name, setName] = useState(editing?.name ?? '')
  const [icon, setIcon] = useState(editing?.icon ?? 'Category')
  const [color, setColor] = useState(editing?.color ?? PALETTE[9])
  const [keywords, setKeywords] = useState((editing?.keywords ?? []).join(', '))
  const [budget, setBudget] = useState(editing?.budget ?? 0)
  const [confirmDelete, setConfirmDelete] = useState(false)

  const valid = name.trim().length > 0

  const save = async () => {
    if (!valid) return
    const id = await saveCategory({
      id: editing?.id,
      order: editing?.order,
      name: name.trim(),
      icon,
      color,
      type,
      budget: type === 'expense' && budget > 0 ? budget : undefined,
      keywords: keywords
        .split(',')
        .map((k) => k.trim().toLowerCase())
        .filter(Boolean),
    })
    onClose()
    if (!editing) opts.onCreated?.(id)
    toast({ message: `${editing ? 'Updated' : 'Created'} · ${name.trim()}` })
  }

  const remove = async () => {
    if (!editing) return
    if (!confirmDelete) return setConfirmDelete(true)
    await deleteCategory(editing.id)
    onClose()
    toast({ message: `Deleted · ${editing.name}` })
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      label={editing ? 'Edit category' : 'New category'}
      header={
        <SheetHeader
          left={<SheetTextButton onClick={onClose}>Cancel</SheetTextButton>}
          title={editing ? 'Edit category' : 'New category'}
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
          <TextInput value={name} onChange={(e) => setName(e.target.value)} placeholder="Category name" className="text-[18px]! font-semibold" />
        </div>

        {!editing && (
          <SegmentedControl
            value={type}
            onChange={setType}
            options={(['expense', 'income', 'asset'] as CategoryKind[]).map((t) => ({ value: t, label: TYPE_LABEL[t] }))}
          />
        )}

        {type === 'expense' && (
          <section>
            <FieldGroup>
              <FieldRow label="Budget per pay period">
                <MoneyInput value={budget} onChange={setBudget} />
              </FieldRow>
            </FieldGroup>
            <p className="mt-2 px-1 text-[12px] leading-relaxed text-ink-3">
              Optional. Shows how much is left in this category until payday (or the end of the month if no payday is set). Leave at 0 for no limit.
            </p>
          </section>
        )}

        <section>
          <p className="mb-2 px-1 text-[13px] text-ink-2">Color</p>
          <div className="grid grid-cols-7 gap-2.5">
            {PALETTE.map((c) => (
              <button
                key={c}
                type="button"
                aria-label={`Color ${c}`}
                onClick={() => setColor(c)}
                className="grid aspect-square place-items-center rounded-full"
                style={{ background: c, boxShadow: color.toUpperCase() === c ? `0 0 0 3px var(--bg), 0 0 0 5px ${c}` : undefined }}
              />
            ))}
            {/* custom color picker */}
            <label
              className="relative grid aspect-square cursor-pointer place-items-center overflow-hidden rounded-full"
              style={{
                background: 'conic-gradient(#FF7A85, #F6C453, #34D399, #4CC9F0, #7C8CFF, #F472B6, #FF7A85)',
                boxShadow: !PALETTE.includes(color.toUpperCase()) ? `0 0 0 3px var(--bg), 0 0 0 5px ${color}` : undefined,
              }}
              aria-label="Custom color"
            >
              <input type="color" value={color} onChange={(e) => setColor(e.target.value.toUpperCase())} className="absolute inset-0 opacity-0" />
            </label>
          </div>
        </section>

        <section>
          <p className="mb-2 px-1 text-[13px] text-ink-2">Icon</p>
          <div className="glass grid grid-cols-6 gap-1.5 rounded-[14px] p-2.5">
            {Object.entries(CATEGORY_ICONS).map(([key, I]) => (
              <button
                key={key}
                type="button"
                aria-label={key}
                onClick={() => setIcon(key)}
                className="grid aspect-square place-items-center rounded-[10px] transition-colors"
                style={icon === key ? { background: `${color}26`, boxShadow: `inset 0 0 0 1.5px ${color}` } : undefined}
              >
                <Ico icon={I} size={24} color={icon === key ? color : 'var(--ink-2)'} variant={icon === key ? 'Bulk' : 'Linear'} />
              </button>
            ))}
          </div>
        </section>

        <section>
          <p className="mb-2 px-1 text-[13px] text-ink-2">Detection keywords</p>
          <div className="glass rounded-[14px] px-4">
            <TextArea rows={3} value={keywords} onChange={(e) => setKeywords(e.target.value)} placeholder="e.g. indomaret, alfamart, superindo" />
          </div>
          <p className="mt-2 px-1 text-[12px] leading-relaxed text-ink-3">Comma-separated. Used to pick this category automatically when a receipt mentions one of these words.</p>
        </section>

        {editing && (
          <div>
            <PillButton tone="danger" onClick={remove}>
              <Ico icon={Trash} size={20} />
              {confirmDelete ? 'Tap again to delete' : 'Delete category'}
            </PillButton>
            <p className="mt-2 px-1 text-center text-[12px] text-ink-3">Its transactions are kept and become Uncategorized.</p>
          </div>
        )}
      </div>
    </Sheet>
  )
}
