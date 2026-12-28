import { isAndroid, isNative, saveFileAndroid, shareFileNative } from './native'

/** Downscale an image to max `maxSide` px and re-encode as JPEG. */
export async function compressImage(file: Blob, maxSide = 1400, quality = 0.82): Promise<Blob> {
  const bmp = await loadBitmap(file)
  const scale = Math.min(1, maxSide / Math.max(bmp.width, bmp.height))
  const w = Math.round(bmp.width * scale)
  const h = Math.round(bmp.height * scale)
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  canvas.getContext('2d')!.drawImage(bmp, 0, 0, w, h)
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('encode failed'))), 'image/jpeg', quality))
}

async function loadBitmap(file: Blob): Promise<ImageBitmap | HTMLImageElement> {
  if ('createImageBitmap' in window) {
    try {
      return await createImageBitmap(file, { imageOrientation: 'from-image' } as ImageBitmapOptions)
    } catch {
      /* fall through to <img> */
    }
  }
  const url = URL.createObjectURL(file)
  try {
    const img = new Image()
    img.src = url
    await img.decode()
    return img
  } finally {
    URL.revokeObjectURL(url)
  }
}

export function blobToDataUrl(b: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader()
    r.onload = () => resolve(r.result as string)
    r.onerror = () => reject(r.error)
    r.readAsDataURL(b)
  })
}

export async function dataUrlToBlob(url: string): Promise<Blob> {
  return (await fetch(url)).blob()
}

/**
 * Save a file: share sheet on phones (iOS saves to Files from there), download link elsewhere.
 * The Android app opens the system "Save as" screen; throws when nothing was saved.
 */
export async function saveFile(blob: Blob, filename: string) {
  if (isAndroid) {
    const data = (await blobToDataUrl(blob)).split(',')[1]
    if (!(await saveFileAndroid(filename, data, blob.type.split(';')[0] || 'application/octet-stream'))) throw new Error('Not saved')
    return
  }
  if (isNative) {
    await shareFileNative(filename, (await blobToDataUrl(blob)).split(',')[1])
    return
  }
  const file = new File([blob], filename, { type: blob.type })
  const touch = window.matchMedia('(pointer: coarse)').matches
  if (touch && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: filename })
      return
    } catch (e) {
      if ((e as Error).name === 'AbortError') return
    }
  }
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/** Android app only: send a file to another app (WhatsApp, email…). */
export async function shareFile(blob: Blob, filename: string) {
  await shareFileNative(filename, (await blobToDataUrl(blob)).split(',')[1])
}

export function pickFile(accept: string, capture?: 'environment'): Promise<File | null> {
  return new Promise((resolve) => {
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = accept
    if (capture) input.setAttribute('capture', capture)
    input.onchange = () => resolve(input.files?.[0] ?? null)
    input.oncancel = () => resolve(null)
    input.click()
  })
}

export const todayStamp = () => new Date().toISOString().slice(0, 10)
