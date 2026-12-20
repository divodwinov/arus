/* Arus: Web Push in the service worker (loaded via workbox importScripts).
 * The server only knows a reminder's kind and a bill's number; the name and amount are
 * filled in here from the data on this phone. */

function readBill(id) {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open('arus')
    // never create the database from here
    req.onupgradeneeded = () => req.transaction.abort()
    req.onerror = () => reject(req.error)
    req.onsuccess = () => {
      const db = req.result
      try {
        const get = db.transaction('bills').objectStore('bills').get(id)
        get.onsuccess = () => {
          resolve(get.result)
          db.close()
        }
        get.onerror = () => {
          reject(get.error)
          db.close()
        }
      } catch (e) {
        db.close()
        reject(e)
      }
    }
  })
}

const rp = (n) => 'Rp ' + Math.round(n).toLocaleString('en-US')

self.addEventListener('push', (event) => {
  event.waitUntil(
    (async () => {
      let data = {}
      try {
        data = event.data ? event.data.json() : {}
      } catch (e) {
        data = {}
      }
      let title = data.title || 'Arus'
      let body = data.body || ''
      if (data.billId != null) {
        const bill = await readBill(data.billId).catch(() => null)
        if (bill && bill.name) {
          const when = data.kind === 'bill-tomorrow' ? 'is due tomorrow' : data.kind === 'bill-today' ? 'is due today' : 'is overdue'
          title = bill.name + ' ' + when
          body = rp(bill.amount) + (data.kind === 'bill-late' ? ' · still unpaid.' : ' · tap Paid in Arus when it’s done.')
        }
      }
      await self.registration.showNotification(title, {
        body,
        tag: data.tag || data.kind || 'arus',
        icon: '/pwa-192x192.png',
        badge: '/pwa-64x64.png',
        data: { open: data.open || 'chat' },
      })
    })(),
  )
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const open = (event.notification.data && event.notification.data.open) || 'chat'
  event.waitUntil(
    (async () => {
      const wins = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
      for (const w of wins) {
        w.postMessage({ type: 'arus-open', open })
        if ('focus' in w) return w.focus()
      }
      return self.clients.openWindow('/?open=' + open)
    })(),
  )
})
