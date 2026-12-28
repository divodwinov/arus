// Installs the test APK on a running emulator (or a phone with USB debugging) and uses it like a person:
// tabs, sheets, the back button, reminders, "Save as" and the camera. CI runs this on every push.
//   node android/smoke.mjs <apk> <folder for screenshots>
import { execFileSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'

const [apk, out] = process.argv.slice(2)
const PKG = 'com.divodwinov.arus.test'
mkdirSync(out, { recursive: true })
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const adb = (...a) => execFileSync('adb', a, { encoding: 'utf8', maxBuffer: 64e6, timeout: 120e3 })
const sh = (c) => adb('shell', c)
const shot = (name) => writeFileSync(`${out}/${name}.png`, execFileSync('adb', ['exec-out', 'screencap', '-p'], { maxBuffer: 64e6 }))
const top = () => sh('dumpsys activity activities').match(/(?:topResumedActivity|ResumedActivity)[=:].*? ([\w.]+)\//)?.[1] ?? ''
const launch = () => sh(`am start -W -n ${PKG}/com.divodwinov.arus.MainActivity`)
const back = async () => { sh('input keyevent 4'); await sleep(1200) }

let failed = 0
const check = (name, ok, detail = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name} ${detail}`); if (!ok) failed++ }
/** Why the app isn't there: crashes, and what Android did with its process and screens. */
function why() {
  const crash = sh('logcat -b crash -d -t 60').trim()
  const events = sh('logcat -b events -d').split('\n').filter((l) => /am_(crash|anr|kill|proc_start|proc_died)|wm_(create|resume|pause|stop|finish|destroy|set_resumed|on_)/.test(l) && /arus|launcher/i.test(l))
  const main = sh('logcat -d').split('\n').filter((l) => /ActivityTaskManager|ActivityManager|AndroidRuntime|chromium|Capacitor/.test(l) && /arus|FATAL|crash/i.test(l))
  console.log(`--- crash log\n${crash}\n--- events\n${events.slice(-40).join('\n')}\n--- main log\n${main.slice(-40).join('\n').slice(0, 9000)}\n---`)
}
process.on('unhandledRejection', (e) => { console.log('FAIL', e.message); try { shot('failed'); why() } finally { process.exit(1) } })
process.on('uncaughtException', (e) => { console.log('FAIL', e.message); try { shot('failed'); why() } finally { process.exit(1) } })
async function until(fn, ms = 30000) {
  const end = Date.now() + ms
  for (;;) {
    try { const v = await fn(); if (v) return v } catch { /* not ready yet */ }
    if (Date.now() > end) return null
    await sleep(700)
  }
}

let ws, seq = 0
const waiting = new Map()
async function connect() {
  ws?.close()
  const target = await until(async () => {
    const pid = sh(`pidof ${PKG}`).trim()
    adb('forward', 'tcp:9333', `localabstract:webview_devtools_remote_${pid}`)
    return (await (await fetch('http://127.0.0.1:9333/json')).json()).find((t) => t.type === 'page')
  }, 90000)
  if (!target) throw new Error('No web view found')
  ws = new WebSocket(target.webSocketDebuggerUrl)
  await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = no })
  ws.onmessage = (m) => { const d = JSON.parse(m.data); waiting.get(d.id)?.(d); waiting.delete(d.id) }
}
function js(expression) {
  const id = ++seq
  return new Promise((ok, no) => {
    const t = setTimeout(() => no(new Error('timeout: ' + expression.slice(0, 60))), 60000)
    waiting.set(id, (d) => { clearTimeout(t); d.result?.exceptionDetails ? no(new Error(JSON.stringify(d.result.exceptionDetails).slice(0, 300))) : ok(d.result?.result?.value) })
    ws.send(JSON.stringify({ id, method: 'Runtime.evaluate', params: { expression, awaitPromise: true, returnByValue: true, userGesture: true } }))
  })
}
const tap = (text) => js(`(() => { const b = [...document.querySelectorAll('button')].filter((x) => x.offsetParent !== null || x.getClientRects().length).find((x) => (x.innerText + ' ' + (x.ariaLabel ?? '')).includes(${JSON.stringify(text)})); if (!b) return false; b.scrollIntoView({ block: 'center' }); b.click(); return true })()`)
const title = () => js(`document.querySelector('main h1')?.textContent`)
const sheets = () => js(`document.querySelectorAll('[role=dialog]').length`)
/** Tap something in another app (the system file picker) by its label. */
async function tapNative(re) {
  const xml = await until(() => { sh('uiautomator dump /sdcard/ui.xml'); const x = sh('cat /sdcard/ui.xml'); return re.test(x) && x }, 25000)
  const node = xml?.match(/<node [^>]*>/g)?.find((n) => re.test(n))
  const b = node?.match(/bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/)?.slice(1).map(Number)
  if (!b) return false
  sh(`input tap ${(b[0] + b[2]) >> 1} ${(b[1] + b[3]) >> 1}`)
  return true
}

// a slow emulator's own "Pixel Launcher isn't responding" would cover the app
sh('settings put global hide_error_dialogs 1')
adb('install', '-r', apk)
sh('logcat -c')
/** On a fresh emulator Google Play Services can crash or hang, and the web view waits for it. Not ours to pass or fail. */
const playServicesCrashed = () => /Scheduling restart of crashed service com\.google\.android\.gms|Timeout waiting for provider com\.google\.android\.gms/.test(sh('logcat -d -s ActivityManager'))
let started = false
for (let i = 1; !started && i <= 3; i++) {
  launch()
  await connect()
  // a web view that hangs never answers, so each question gets its own short limit
  started = !!(await until(async () => (await Promise.race([title(), sleep(5000)])) === 'Summary', 60000))
  if (started || !playServicesCrashed()) break
  console.log('     Google Play Services crashed on this emulator, starting again')
  sh(`am force-stop ${PKG}`)
  await sleep(20000)
  sh('logcat -c')
}
check('opens on Summary', started)
if (!started) { shot('failed'); why(); process.exit(1) }
await sleep(2500)
console.log('     web view', await js('navigator.userAgent.match(/Chrome\\/[\\d.]+/)[0]'), '· android', sh('getprop ro.build.version.release').trim())
const box = await js(`(() => { const s = getComputedStyle(document.documentElement); const n = document.querySelector('nav')?.getBoundingClientRect(); const h = document.querySelector('header').getBoundingClientRect(); return { top: s.getPropertyValue('--safe-area-inset-top'), bottom: s.getPropertyValue('--safe-area-inset-bottom'), w: innerWidth, h: innerHeight, screenH: screen.height, headerTop: h.top, navBottom: n?.bottom, overflow: document.documentElement.scrollWidth > innerWidth } })()`)
console.log('     layout', JSON.stringify(box))
check('nothing is wider than the screen', !box.overflow)
shot('1-summary')

await tap('Notifications') || (await js(`document.querySelectorAll('header button')[1].click()`))
await sleep(1200)
check('a sheet opens', (await sheets()) === 1)
shot('2-sheet')
await back()
check('back closes the sheet', (await sheets()) === 0 && (await title()) === 'Summary')

await tap('Settings'); await sleep(900)
check('Settings opens', (await title()) === 'Settings')
await tap('Payday'); await sleep(900)
const open = await sheets()
await back()
check('back closes a sheet in Settings and stays there', open >= 1 && (await sheets()) === 0 && (await title()) === 'Settings')
await back()
check('back returns to Summary', (await title()) === 'Summary')
await back(); await sleep(800)
check('back on Summary leaves the app', top() !== PKG, top())
launch(); await sleep(1500)
check('and it is still running', (await title()) === 'Summary')

await tap('Settings'); await sleep(700)
await tap('Dark'); await sleep(3000); shot('3-dark')
await tap('Light'); await sleep(1500)

await tap('Back up (JSON')
check('backup opens the system Save as screen', !!(await until(() => /documentsui/.test(top()), 20000)), top())
await sleep(1500)
shot('4-save-as')
check('Save is tapped', await tapNative(/(text|content-desc)="(save|SAVE|Save)"/))
const saved = await until(() => { const m = sh('ls -l /sdcard/Download /sdcard/Documents 2>/dev/null; true').match(/(\d+) \S+ \S+ arus-backup[^\n]*json/); return Number(m?.[1]) > 0 && m }, 20000)
check('the backup file is on the phone', Number(saved?.[1]) > 1000, saved?.[0] ?? '')
check('Arus says so', !!(await until(() => js(`document.body.innerText.includes('Backup saved')`), 6000)))
await sleep(600)
await tap('Export CSV'); await until(() => /documentsui/.test(top()), 20000); await sleep(1000); await back(); if (top() !== PKG) await back()
await sleep(800)
check('backing out of Save as is not reported as saved', !(await js(`document.body.innerText.includes('CSV exported')`)))
if (await sheets()) await back()

// bank notifications: the switch, Android's own permission screen, and what reaches the review list
const NOTIFS = 'Capacitor.Plugins.ArusNotifs'
const LISTENER = `${PKG}/com.divodwinov.arus.NotifService`
const post = async (tag, title, text) => { sh(`cmd notification post -S bigtext -t '${title}' ${tag} '${text}'`); await sleep(1500) }
/** the notifications Arus has, read from its database */
const captures = () => js(`new Promise((ok, no) => { const r = indexedDB.open('arus'); r.onerror = no; r.onsuccess = () => { const q = r.result.transaction('captures').objectStore('captures').getAll(); q.onsuccess = () => { r.result.close(); ok(q.result.map((c) => c.text)) } } })`)
const txCount = () => js(`new Promise((ok, no) => { const r = indexedDB.open('arus'); r.onerror = no; r.onsuccess = () => { const q = r.result.transaction('transactions').objectStore('transactions').getAll(); q.onsuccess = () => { r.result.close(); ok(q.result.filter((t) => t.source === 'notification').map((t) => t.type + ' ' + t.amount + ' ' + t.merchant)) } } })`)
if ((await title()) !== 'Settings') { await tap('Settings'); await sleep(900) }
check('Settings offers to read bank notifications', await tap('Read bank notifications'))
await sleep(1200); shot('7-notif-consent')
await tap('Agree and continue')
check('it opens the notification access screen', !!(await until(() => /settings/.test(top()), 15000)), top())
await sleep(2000); shot('8-notif-access')
await back(); if (top() !== PKG) launch()
await sleep(1200)
check('Arus says the access is still missing', await js(`document.body.innerText.includes('Allow notification access')`))
shot('9-notif-missing')
sh(`cmd notification allow_listener ${LISTENER}`)
await sleep(1500)
sh('input keyevent 3'); await sleep(1000); launch(); await sleep(1500)
const st = await js(`${NOTIFS}.status()`)
check('the access is seen', st.available && st.allowed && st.on, JSON.stringify(st))
check('and Settings stops asking', !!(await until(() => js(`!document.body.innerText.includes('Allow notification access')`), 5000)))
shot('10-notif-on')
// the emulator has no bank apps: let the test post them itself
await js(`${NOTIFS}.configure({ on: true, packages: ['com.android.shell'] })`)
await back(); await sleep(500)
sh('input keyevent 3'); await sleep(1000)
await post('a', 'GoPay', 'Pembayaran Rp22.000 ke Kopi Kenangan berhasil')
await post('b', 'GoPay', 'Kode OTP 482913 untuk transaksi Rp99.000')
await post('c', 'GoPay', 'Diskon hingga Rp50.000 buat kamu')
await post('d', 'Info', 'Rapat jam 10')
launch()
check('payments are waiting on Summary', !!(await until(() => js(`/1 payment to review/.test(document.body.innerText)`), 20000)))
const kept = await captures()
check('one-time codes and other notifications are not kept', kept.length === 2 && !kept.some((t) => /OTP|Rapat/.test(t)), JSON.stringify(kept))
await post('e', 'BCA mobile', 'Transfer masuk Rp1.500.000 dari RAKA PRATAMA')
check('a new one shows up while Arus is open', !!(await until(() => js(`/2 payments to review/.test(document.body.innerText)`), 15000)))
shot('11-notif-card')
await tap('to review'); await sleep(1300); shot('12-notif-review')
await tap('Save all 2'); await sleep(1500)
const logged = await txCount()
check('Save all logs them', logged.length === 2 && logged.includes('expense 22000 Kopi Kenangan') && logged.includes('income 1500000 Raka Pratama'), JSON.stringify(logged))
while (await sheets()) await back()
sh('input keyevent 3'); await sleep(800); launch(); await sleep(2500)
check('they are not collected again', !(await js(`/payments? to review/.test(document.body.innerText)`)))
await js(`${NOTIFS}.configure({ on: false, packages: [] })`)
await post('f', 'GoPay', 'Pembayaran Rp31.000 ke Bakso berhasil')
check('nothing is read once it is off', (await captures()).length === 1 && (await js(`${NOTIFS}.read().then((r) => r.list.length)`)) === 0)

if (Number(sh('getprop ro.build.version.sdk')) >= 33) sh(`pm grant ${PKG} android.permission.POST_NOTIFICATIONS`)
// closed and opened again, several times: it has to come back to the front every time
let opened = 0, updates = 0
/** Google Play Services updating itself on a fresh emulator closes every app that is using it; that is not ours to pass or fail. */
const closedByPlayServices = () => (sh('logcat -b events -d').match(new RegExp(`am_kill[^\\n]*${PKG}[^\\n]*com\\.google\\.android\\.gms[^\\n]*dying proc`, 'g')) ?? []).length > updates
for (let i = 1; i <= 5; i++) {
  sh(`am force-stop ${PKG}`)
  const said = launch().trim().replace(/\s+/g, ' ')
  await connect()
  const ready = await until(async () => (await title()) === 'Summary', 30000)
  await sleep(1500)
  if (ready && top() === PKG) opened++
  else if (updates < 2 && closedByPlayServices()) { updates++; i--; console.log('     closed by a Play Services update, starting again') }
  else { console.log(`     start ${i}: ready ${ready}, in front ${top()} · ${said}`); shot(`failed-start-${i}`); why(); break }
}
check('opens again after being closed, 5 times', opened === 5, `${opened} of 5`)
/** Alarms Android will really fire, by time; the dump also lists ones that were cancelled or already went off. */
const alarmDump = () => sh('dumpsys alarm').split('\n').filter((l) => l.includes(PKG) && /Alarm\{/.test(l))
const alarmTimes = () => alarmDump().filter((l) => /RTC_WAKEUP/.test(l)).map((l) => l.match(/(?:origWhen|when) (\d+)/)?.[1] ?? l)
// 14 days of the daily reminder (13 after 9 pm), plus the sample bills
await until(() => new Set(alarmTimes()).size >= 13, 40000)
await sleep(3000)
const times = alarmTimes()
check('two weeks of reminders are scheduled', new Set(times).size >= 13, `${times.length} alarms at ${new Set(times).size} times`)
const pending = await js(`Capacitor.Plugins.LocalNotifications.getPending().then((r) => r.notifications.length)`)
check('and none of them twice', times.length === pending, `${pending} in Arus, ${times.length} in Android`)
if (times.length !== pending) console.log(sh('dumpsys alarm').split('\n').filter((l) => l.includes(PKG) || /^ {0,4}\S.*:$/.test(l)).slice(0, 150).map((l) => '     ' + l.slice(0, 210)).join('\n'))
check('without jumping to a system settings screen', top() === PKG, top())

check('the Receipt button is there', await tap('Receipt'))
check('scanning opens the camera', !!(await until(() => /camera/i.test(top()), 20000)), top()); await sleep(2500); shot('5-camera')
sh('input keyevent 3'); await sleep(1500); launch(); await sleep(1500)
sh('input keyevent 3'); await sleep(800); sh('input swipe 500 1700 500 500 200'); await sleep(2000); shot('6-app-drawer')

const crash = sh('logcat -b crash -d').split('\n').filter((l) => l.includes(PKG))
check('no crash', crash.length === 0, crash.slice(0, 3).join(' | '))
const errors = sh('logcat -d -s Capacitor:E Capacitor/Console:E Capacitor/Plugin:E').split('\n').filter((l) => / E /.test(l))
console.log(errors.length ? `     errors in the log:\n${errors.slice(0, 12).join('\n').slice(0, 2500)}` : '     no errors in the log')
ws.close()
console.log(failed ? `\n${failed} failed` : '\nall passed')
process.exit(failed ? 1 : 0)
