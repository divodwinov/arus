import { Capacitor } from '@capacitor/core'

/**
 * True inside the App Store build (Capacitor's iOS shell), false in the browser / Home Screen PWA.
 * The native plugins are imported lazily so the PWA never downloads them.
 */
export const isNative = Capacitor.isNativePlatform()

/** A light "success" tap after saving, like native apps do. No-op on the web. */
export function hapticSuccess() {
  if (!isNative) return
  void import('@capacitor/haptics')
    .then(({ Haptics, NotificationType }) => Haptics.notification({ type: NotificationType.Success }))
    .catch(() => undefined)
}

/** Light text on dark backgrounds and the other way round. */
export function syncStatusBar(theme: 'light' | 'dark') {
  if (!isNative) return
  void import('@capacitor/status-bar')
    .then(({ StatusBar, Style }) => StatusBar.setStyle({ style: theme === 'dark' ? Style.Dark : Style.Light }))
    .catch(() => undefined)
}

/**
 * Opens the iOS share sheet for a file (Save to Files, AirDrop, WhatsApp…).
 * WKWebView has no download links, so the file is written to the app's cache first.
 */
export async function shareFileNative(filename: string, dataBase64: string) {
  const [{ Filesystem, Directory }, { Share }] = await Promise.all([import('@capacitor/filesystem'), import('@capacitor/share')])
  const { uri } = await Filesystem.writeFile({ path: filename, data: dataBase64, directory: Directory.Cache })
  try {
    await Share.share({ title: filename, files: [uri] })
  } catch (e) {
    // closing the sheet without picking anything is not an error
    if (!/cancel/i.test(String((e as Error)?.message ?? e))) throw e
  }
}
