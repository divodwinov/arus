import { useEffect, useState } from 'react'

/** Ukuran layar iPhone 15/16 (pt). */
const W = 393
const H = 852
const STATUS = 54
const BEZEL = 12

/** Hanya untuk preview di laptop: aplikasi tampil di dalam bingkai iPhone (iframe). */
export function PhoneFrame() {
  const [scale, setScale] = useState(1)
  const [time, setTime] = useState(() => clock())

  useEffect(() => {
    const fit = () => setScale(Math.min(1, (window.innerHeight - 20) / (H + BEZEL * 2), (window.innerWidth - 20) / (W + BEZEL * 2)))
    fit()
    window.addEventListener('resize', fit)
    const id = window.setInterval(() => setTime(clock()), 15_000)
    return () => {
      window.removeEventListener('resize', fit)
      window.clearInterval(id)
    }
  }, [])

  return (
    <div className="fixed inset-0 overflow-hidden bg-[var(--frame-desk)]">
      <div
        style={{ width: W + BEZEL * 2, height: H + BEZEL * 2, transform: `translate(-50%, -50%) scale(${scale})`, padding: BEZEL }}
        className="absolute top-1/2 left-1/2 rounded-[68px] bg-[#0E0F14] shadow-[0_40px_80px_-30px_rgba(16,20,43,0.45),inset_0_0_0_2px_#2A2C35]"
      >
        {/* tombol samping */}
        <span className="absolute top-[180px] -left-[3px] h-[34px] w-[4px] rounded-l bg-[#1C1D24]" />
        <span className="absolute top-[240px] -left-[3px] h-[62px] w-[4px] rounded-l bg-[#1C1D24]" />
        <span className="absolute top-[316px] -left-[3px] h-[62px] w-[4px] rounded-l bg-[#1C1D24]" />
        <span className="absolute top-[262px] -right-[3px] h-[96px] w-[4px] rounded-r bg-[#1C1D24]" />

        <div className="relative h-full w-full overflow-hidden rounded-[56px] bg-[var(--bg)]">
          {/* status bar (gaya "default": teks gelap, aplikasi mulai di bawahnya) */}
          <div className="absolute inset-x-0 top-0 z-10 flex items-center justify-between px-[34px] pt-[6px]" style={{ height: STATUS }}>
            <span className="w-[54px] text-center text-[16px] font-semibold text-ink">{time}</span>
            <span className="flex items-center gap-[6px] text-ink">
              <svg width="18" height="12" viewBox="0 0 18 12" fill="currentColor" aria-hidden>
                <rect x="0" y="8" width="3" height="4" rx="1" />
                <rect x="5" y="5.5" width="3" height="6.5" rx="1" />
                <rect x="10" y="3" width="3" height="9" rx="1" />
                <rect x="15" y="0" width="3" height="12" rx="1" />
              </svg>
              <svg width="16" height="12" viewBox="0 0 16 12" fill="currentColor" aria-hidden>
                <path d="M8 2.2c2.3 0 4.4.9 6 2.4l1.2-1.3A10.4 10.4 0 0 0 8 .4 10.4 10.4 0 0 0 .8 3.3L2 4.6a8.6 8.6 0 0 1 6-2.4Zm0 3.6c1.3 0 2.5.5 3.4 1.3l1.3-1.3A6.6 6.6 0 0 0 8 4a6.6 6.6 0 0 0-4.7 1.8l1.3 1.3c.9-.8 2.1-1.3 3.4-1.3Zm0 3.6c-.6 0-1.1.2-1.5.6L8 11.6l1.5-1.6A2 2 0 0 0 8 9.4Z" />
              </svg>
              <svg width="27" height="13" viewBox="0 0 27 13" aria-hidden>
                <rect x="0.5" y="0.5" width="23" height="12" rx="3.8" fill="none" stroke="currentColor" strokeOpacity=".4" />
                <rect x="2" y="2" width="17" height="9" rx="2.5" fill="currentColor" />
                <path d="M25 4.5v4c.8-.3 1.4-1.1 1.4-2s-.6-1.7-1.4-2Z" fill="currentColor" fillOpacity=".45" />
              </svg>
            </span>
          </div>
          {/* dynamic island */}
          <span className="absolute top-[11px] left-1/2 z-20 h-[36px] w-[124px] -translate-x-1/2 rounded-full bg-black" />

          <iframe
            title="Arus"
            src="/?frame"
            className="absolute inset-x-0 bottom-0 border-0"
            style={{ top: STATUS, width: W, height: H - STATUS }}
          />
          {/* home indicator */}
          <span className="pointer-events-none absolute bottom-[8px] left-1/2 z-20 h-[5px] w-[136px] -translate-x-1/2 rounded-full bg-ink/85" />
        </div>
      </div>
    </div>
  )
}

function clock() {
  const d = new Date()
  return `${d.getHours()}.${String(d.getMinutes()).padStart(2, '0')}`
}
