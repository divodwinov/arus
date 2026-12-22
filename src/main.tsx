import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App'
import { getMainSetting } from './db/db'
import { initDatabase } from './db/seed'
import { ensureActiveBook, finishPendingDelete } from './lib/books'
import { PhoneFrame } from './PhoneFrame'
import { isNative } from './lib/native'
import { watchTheme } from './lib/theme'

/** Tunggu Figtree termuat (maks 1,5 dtk) supaya tidak ada kilasan font sistem. */
async function fontsReady() {
  const weights = ['400', '500', '600', '700']
  const load = Promise.all(weights.map((w) => document.fonts.load(`${w} 16px "Figtree Variable"`))).catch(() => undefined)
  await Promise.race([load, new Promise((r) => setTimeout(r, 1500))])
  document.documentElement.classList.add('fonts-ready')
}

watchTheme()

const root = createRoot(document.getElementById('root')!)
const inFrame = new URLSearchParams(location.search).has('frame')

/**
 * Di laptop (mouse, layar lebar, bukan mode standalone) tampilkan bingkai HP;
 * aplikasinya sendiri dimuat di dalam iframe "/?frame". Di iPhone tampil biasa.
 */
const showFrame =
  !inFrame &&
  window.top === window.self &&
  window.matchMedia('(pointer: fine)').matches &&
  !window.matchMedia('(display-mode: standalone)').matches &&
  !isNative

async function start() {
  if (showFrame) {
    await fontsReady()
    root.render(<PhoneFrame />)
    return
  }
  if (inFrame) document.documentElement.classList.add('in-frame')
  // minta penyimpanan persisten agar data tidak dibersihkan browser
  navigator.storage?.persist?.().catch(() => undefined)
  if (!(await ensureActiveBook())) return
  void finishPendingDelete()
  await Promise.all([initDatabase(), fontsReady()])
  const locked = !!(await getMainSetting<string | null>('pinHash', null))
  root.render(
    <StrictMode>
      <App initiallyLocked={locked} />
    </StrictMode>,
  )
}

start()
