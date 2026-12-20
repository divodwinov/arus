import { createWorker, PSM, type Worker } from 'tesseract.js'

/**
 * On-device OCR with Tesseract.js ("ind+eng"). Tesseract runs in its own Web Worker,
 * so the UI stays responsive. Engine + language data (~8 MB for one device) are served
 * from this app's own /tesseract/ folder; the service worker caches them on the first scan
 * so later scans work offline. Nothing is sent to a third party.
 */

export type OcrStage = 'loading' | 'reading'
export interface OcrProgress {
  stage: OcrStage
  /** 0..1 */
  progress: number
}

let workerP: Promise<Worker> | null = null
let onProgress: ((p: OcrProgress) => void) | null = null
let idleTimer: number | undefined

function getWorker(): Promise<Worker> {
  if (!workerP) {
    workerP = createWorker(['ind', 'eng'], 1 /* LSTM */, {
      // self-hosted (copied by vite.config.ts) — no CDN, cached by the service worker for offline use
      workerPath: '/tesseract/worker.min.js',
      corePath: '/tesseract/core',
      langPath: '/tesseract/lang',
      workerBlobURL: false,
      logger: (m) => {
        if (!onProgress) return
        if (m.status === 'recognizing text') onProgress({ stage: 'reading', progress: m.progress })
        else onProgress({ stage: 'loading', progress: m.status.includes('language') ? m.progress : 0 })
      },
    }).catch((e) => {
      workerP = null
      throw e
    })
  }
  return workerP
}

/** Free the worker's memory (important on iPhone) after a minute of inactivity. */
function scheduleIdle() {
  clearTimeout(idleTimer)
  idleTimer = window.setTimeout(() => void terminateOcr(), 60_000)
}

export async function terminateOcr() {
  clearTimeout(idleTimer)
  const p = workerP
  workerP = null
  if (p) (await p.catch(() => null))?.terminate()
}

/** Run OCR on a receipt photo or an app screenshot. */
export async function recognize(image: Blob, progress?: (p: OcrProgress) => void): Promise<string> {
  clearTimeout(idleTimer)
  onProgress = progress ?? null
  try {
    progress?.({ stage: 'loading', progress: 0 })
    const [worker, canvas] = await Promise.all([getWorker(), preprocess(image)])
    await worker.setParameters({
      // single column keeps "label ……… value" rows together for both receipts and app screenshots
      // (AUTO splits them into a label column and a value column)
      tessedit_pageseg_mode: PSM.SINGLE_COLUMN,
      preserve_interword_spaces: '1',
    })
    const { data } = await worker.recognize(canvas)
    return data.text
  } finally {
    onProgress = null
    scheduleIdle()
  }
}

/**
 * Grayscale + contrast stretch, scaled so text is large enough for Tesseract
 * (receipt photos are often small text on a big, grey-ish image).
 */
export async function preprocess(image: Blob): Promise<HTMLCanvasElement> {
  const bmp = await createImageBitmap(image, { imageOrientation: 'from-image' } as ImageBitmapOptions)
  const longSide = Math.max(bmp.width, bmp.height)
  const scale = Math.min(2, Math.max(1, 1600 / Math.min(bmp.width, bmp.height)), 2400 / longSide)
  const w = Math.round(bmp.width * scale)
  const h = Math.round(bmp.height * scale)
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(bmp, 0, 0, w, h)
  bmp.close?.()

  const img = ctx.getImageData(0, 0, w, h)
  const px = img.data
  const hist = new Uint32Array(256)
  for (let i = 0; i < px.length; i += 4) {
    const y = (px[i] * 299 + px[i + 1] * 587 + px[i + 2] * 114) / 1000
    px[i] = y
    hist[y | 0]++
  }
  // stretch between the 1st and 99th percentile
  const total = w * h
  let lo = 0
  let hi = 255
  for (let acc = 0; lo < 255 && (acc += hist[lo]) < total * 0.01; lo++);
  for (let acc = 0; hi > 0 && (acc += hist[hi]) < total * 0.01; hi--);
  const range = Math.max(1, hi - lo)
  // dark-mode screenshots: light text on dark background → invert (Tesseract prefers dark on light)
  let sum = 0
  for (let v = 0; v < 256; v++) sum += v * hist[v]
  const invert = sum / total < 110
  for (let i = 0; i < px.length; i += 4) {
    let v = Math.max(0, Math.min(255, ((px[i] - lo) * 255) / range))
    if (invert) v = 255 - v
    px[i] = px[i + 1] = px[i + 2] = v
  }
  ctx.putImageData(img, 0, 0)
  return canvas
}
