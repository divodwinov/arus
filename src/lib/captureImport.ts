import { mainDb } from '../db/db'
import { NOTIF_APPS, readNotif } from './moneyNotifs'
import { ArusNotifs } from './native'

/** unrecognized notifications kept for a look, newest first */
const KEEP_UNREAD = 30

export const setNotifReading = (on: boolean) => ArusNotifs.configure({ on, packages: on ? Object.keys(NOTIF_APPS) : [] })

let running: Promise<void> | null = null
let again = false

async function collect() {
  const { list } = await ArusNotifs.read()
  if (!list.length) return
  await mainDb.transaction('rw', mainDb.captures, async () => {
    const have = new Set((await mainDb.captures.where('key').anyOf(list.map((n) => n.key)).toArray()).map((c) => c.key))
    await mainDb.captures.bulkAdd(list.filter((n) => !have.has(n.key)).map(({ key, pkg, title, text, at }) => ({ key, pkg, title, text, at })))
    const unread = (await mainDb.captures.toArray()).filter((c) => !readNotif(c)).sort((a, b) => b.at - a.at)
    await mainDb.captures.bulkDelete(unread.slice(KEEP_UNREAD).map((c) => c.id))
  })
  // only once they are safely stored
  await ArusNotifs.remove({ keys: list.map((n) => n.key) })
}

/** Moves what Android collected into the review list. */
export function importNotifs(): Promise<void> {
  if (running) {
    again = true
    return running
  }
  running = (async () => {
    do {
      again = false
      await collect()
    } while (again)
  })().finally(() => (running = null))
  return running
}
