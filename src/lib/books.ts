import Dexie from 'dexie'
import { useLiveQuery } from 'dexie-react-hooks'
import { ACTIVE_BOOK_KEY, activeBookId, ArusDB, bookDbName, MAIN_BOOK, mainDb } from '../db/db'

export interface Book {
  id: string
  name: string
  /** icon name from lib/icons */
  icon: string
  color: string
}

const KEY = 'books'
export const DEFAULT_BOOKS: Book[] = [{ id: MAIN_BOOK, name: 'Personal', icon: 'Wallet', color: '#22B5C9' }]
export const BOOK_ICONS = ['Wallet', 'Briefcase', 'Shop', 'Home2', 'Profile2User', 'Heart', 'Car', 'Airplane']

async function readBooks(): Promise<Book[]> {
  const v = (await mainDb.settings.get(KEY))?.value as Book[] | undefined
  return Array.isArray(v) && v.some((b) => b.id === MAIN_BOOK) ? v : DEFAULT_BOOKS
}

const saveBooks = (books: Book[]) => mainDb.settings.put({ key: KEY, value: books })

/** All books, the main one first. */
export function useBooks(): Book[] {
  return useLiveQuery(readBooks, [], DEFAULT_BOOKS)
}

export const useActiveBook = (): Book => {
  const books = useBooks()
  return books.find((b) => b.id === activeBookId) ?? books[0]
}

/** Open another book: the app reloads with its data. */
export function switchBook(id: string) {
  if (id === activeBookId) return
  localStorage.setItem(ACTIVE_BOOK_KEY, id)
  location.reload()
}

/** A new, empty book (default categories, no sample data). Returns its id. */
export async function addBook(input: Omit<Book, 'id'>): Promise<string> {
  const id = Date.now().toString(36)
  const d = new ArusDB(bookDbName(id))
  await d.open()
  await d.settings.put({ key: 'initialized', value: true })
  d.close()
  await saveBooks([...(await readBooks()), { ...input, id }])
  return id
}

export async function updateBook(id: string, patch: Partial<Omit<Book, 'id'>>) {
  await saveBooks((await readBooks()).map((b) => (b.id === id ? { ...b, ...patch } : b)))
}

/** Delete a book and everything in it. The main book can't be deleted. */
export async function deleteBook(id: string) {
  if (id === MAIN_BOOK) return
  await saveBooks((await readBooks()).filter((b) => b.id !== id))
  if (id === activeBookId) {
    localStorage.setItem(ACTIVE_BOOK_KEY, MAIN_BOOK)
    // this tab still has the book open; delete it after the reload
    localStorage.setItem('arus-delete-book', id)
    location.reload()
    return
  }
  await Dexie.delete(bookDbName(id))
}

/** Finish deleting a book that was open when it was deleted. Call at start-up. */
export async function finishPendingDelete() {
  const id = localStorage.getItem('arus-delete-book')
  if (!id || id === MAIN_BOOK || id === activeBookId) return
  localStorage.removeItem('arus-delete-book')
  await Dexie.delete(bookDbName(id)).catch(() => undefined)
}

/** False when the saved book no longer exists; the app then reloads into the main book. */
export async function ensureActiveBook(): Promise<boolean> {
  if (activeBookId === MAIN_BOOK) return true
  if ((await readBooks()).some((b) => b.id === activeBookId)) return true
  localStorage.setItem(ACTIVE_BOOK_KEY, MAIN_BOOK)
  location.reload()
  return false
}
