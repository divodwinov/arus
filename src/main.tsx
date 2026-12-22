import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App'
import { getSetting } from './db/db'
import { initDatabase } from './db/seed'
import { PhoneFrame } from './PhoneFrame'
import { isNative } from './lib/native'
import { watchTheme } from './lib/theme'
import { catchRedirect } from './lib/drive'

/** Tunggu Figtree termuat (maks 1,5 dtk) supaya tidak ada kilasan font sistem. */
async function fontsReady() {
  const weights = ['400', '500', '600', '700']
  const load = Promise.all(weights.map((w) => document.fonts.load(`${w} 16px "Figtree Variable"`))).catch(() => undefined)
  await Promise.race([load, new Promise((r) => setTimeout(r, 1500))])
  document.documentElement.classList.add('fonts-ready')
}

watchTheme()

// back from Google Drive sign-in: take the token out of the URL before anything else
catchRedirect()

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
  await Promise.all([initDatabase(), fontsReady()])
  const locked = !!(await getSetting<string | null>('pinHash', null))
  root.render(
    <StrictMode>
      <App initiallyLocked={locked} />
    </StrictMode>,
  )
}

start()
