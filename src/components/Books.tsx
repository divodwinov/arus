import { Add, ArrowDown2, TickCircle, Trash } from 'iconsax-react'
import { useState } from 'react'
import { activeBookId, MAIN_BOOK } from '../db/db'
import { addBook, BOOK_ICONS, deleteBook, switchBook, updateBook, useActiveBook, useBooks, type Book } from '../lib/books'
import { categoryIcon, Ico, PALETTE } from '../lib/icons'
import { CategoryBadge } from './ui/CategoryBadge'
import { PillButton, TextInput } from './ui/Form'
import { Sheet, SheetHeader, SheetTextButton } from './ui/Sheet'

/** The open book's name above the Summary title; tap to switch. Hidden while there's only one book. */
export function BookSwitcher() {
  const books = useBooks()
  const active = useActiveBook()
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState<{ book?: Book } | null>(null)
  if (books.length < 2) return null
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="-ml-1 flex min-h-8 items-center gap-1.5 rounded-full px-1 text-[13px] font-semibold"
        style={{ color: active.color }}
      >
        <Ico icon={categoryIcon(active.icon)} size={15} color={active.color} variant="Bold" />
        {active.name}
        <Ico icon={ArrowDown2} size={13} color={active.color} variant="Linear" />
      </button>
      <BooksSheet
        open={open}
        onClose={() => setOpen(false)}
        onEdit={(book) => {
          setOpen(false)
          setForm({ book })
        }}
      />
      <BookForm open={form != null} book={form?.book} onClose={() => setForm(null)} />
    </>
  )
}

/** Pick a book, or add one. */
export function BooksSheet({ open, onClose, onEdit }: { open: boolean; onClose: () => void; onEdit: (book?: Book) => void }) {
  const books = useBooks()
  return (
    <Sheet
      open={open}
      onClose={onClose}
      label="Books"
      header={
        <SheetHeader
          left={<span />}
          title="Books"
          right={
            <SheetTextButton strong onClick={onClose}>
              Done
            </SheetTextButton>
          }
        />
      }
    >
      <div className="space-y-3 px-5 pt-2 pb-8">
        <div className="glass divide-y divide-hairline rounded-[16px] px-4">
          {books.map((b) => (
            <div key={b.id} className="flex min-h-[60px] items-center gap-3">
              <button type="button" onClick={() => switchBook(b.id)} className="flex min-w-0 flex-1 items-center gap-3 py-2 text-left">
                <CategoryBadge icon={b.icon} color={b.color} size={38} />
                <span className="min-w-0 flex-1 truncate text-[15px] font-medium text-ink">{b.name}</span>
                {b.id === activeBookId && <Ico icon={TickCircle} size={22} color="var(--accent-ink)" variant="Bold" />}
              </button>
              <button type="button" onClick={() => onEdit(b)} className="min-h-9 shrink-0 px-1 text-[13px] font-medium text-accent-ink">
                Edit
              </button>
            </div>
          ))}
          <button type="button" onClick={() => onEdit()} className="flex min-h-[56px] w-full items-center gap-3 text-left text-accent-ink">
            <span className="grid h-[38px] w-[38px] place-items-center rounded-full bg-accent/14">
              <Ico icon={Add} size={20} color="var(--accent-ink)" variant="Linear" />
            </span>
            <span className="text-[15px] font-medium">Add book</span>
          </button>
        </div>
        <p className="px-1 text-[12px] leading-relaxed text-ink-3">
          Each book has its own accounts, transactions, budgets and bills, for example personal and business money. The PIN and reminders come from{' '}
          {books[0].name}.
        </p>
      </div>
    </Sheet>
  )
}

/** New / edit a book. */
export function BookForm({ open, book, onClose }: { open: boolean; book?: Book; onClose: () => void }) {
  return open ? <BookFormInner key={book?.id ?? 'new'} book={book} onClose={onClose} /> : null
}

function BookFormInner({ book, onClose }: { book?: Book; onClose: () => void }) {
  const [name, setName] = useState(book?.name ?? '')
  const [icon, setIcon] = useState(book?.icon ?? 'Briefcase')
  const [color, setColor] = useState(book?.color ?? PALETTE[4])
  const [confirm, setConfirm] = useState(false)
  const [busy, setBusy] = useState(false)
  const valid = name.trim().length > 0 && !busy

  const save = async () => {
    if (!valid) return
    setBusy(true)
    if (book) {
      await updateBook(book.id, { name: name.trim(), icon, color })
      onClose()
    } else {
      // a new book opens right away
      switchBook(await addBook({ name: name.trim(), icon, color }))
    }
  }

  const remove = async () => {
    if (!book) return
    if (!confirm) return setConfirm(true)
    await deleteBook(book.id)
    onClose()
  }

  return (
    <Sheet
      open
      onClose={onClose}
      label={book ? 'Edit book' : 'New book'}
      header={
        <SheetHeader
          left={<SheetTextButton onClick={onClose}>Cancel</SheetTextButton>}
          title={book ? 'Edit book' : 'New book'}
          right={
            <SheetTextButton strong disabled={!valid} onClick={save}>
              {book ? 'Save' : 'Create'}
            </SheetTextButton>
          }
        />
      }
    >
      <div className="space-y-5 px-5 pt-2 pb-8">
        <div className="glass flex items-center gap-3 rounded-[14px] px-4 py-3">
          <CategoryBadge icon={icon} color={color} size={44} />
          <TextInput
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Business, family, side hustle…"
            className="text-[18px]! font-semibold"
          />
        </div>
        <section>
          <p className="mb-2 px-1 text-[13px] text-ink-2">Icon</p>
          <div className="glass grid grid-cols-8 gap-1.5 rounded-[14px] p-2.5">
            {BOOK_ICONS.map((key) => (
              <button
                key={key}
                type="button"
                aria-label={key}
                onClick={() => setIcon(key)}
                className="grid aspect-square place-items-center rounded-[10px]"
                style={
                  icon === key
                    ? {
                        background: `${color}26`,
                        boxShadow: `inset 0 0 0 1.5px ${color}`,
                      }
                    : undefined
                }
              >
                <Ico icon={categoryIcon(key)} size={22} color={icon === key ? color : 'var(--ink-2)'} variant={icon === key ? 'Bulk' : 'Linear'} />
              </button>
            ))}
          </div>
        </section>
        <section>
          <p className="mb-2 px-1 text-[13px] text-ink-2">Color</p>
          <div className="grid grid-cols-7 gap-2.5">
            {PALETTE.map((c) => (
              <button
                key={c}
                type="button"
                aria-label={`Color ${c}`}
                onClick={() => setColor(c)}
                className="aspect-square rounded-full"
                style={{
                  background: c,
                  boxShadow: color.toUpperCase() === c ? `0 0 0 3px var(--bg), 0 0 0 5px ${c}` : undefined,
                }}
              />
            ))}
          </div>
        </section>
        {!book && (
          <p className="px-1 text-[12px] leading-relaxed text-ink-3">A new book starts empty, with the default categories. Arus opens it right away.</p>
        )}
        {book && book.id !== MAIN_BOOK && (
          <div>
            <PillButton tone="danger" onClick={remove}>
              <Ico icon={Trash} size={20} />
              {confirm ? 'Tap again to delete everything in it' : 'Delete book'}
            </PillButton>
            <p className="mt-2 px-1 text-center text-[12px] text-ink-3">
              Deletes its accounts, transactions and settings from this phone. Back it up first if you need it.
            </p>
          </div>
        )}
      </div>
    </Sheet>
  )
}
