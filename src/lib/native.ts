import { Capacitor, registerPlugin, SystemBars, SystemBarsStyle } from '@capacitor/core'

/**
 * True inside the App Store / Play Store build (Capacitor's shell), false in the browser / Home Screen PWA.
 * The native plugins are imported lazily so the PWA never downloads them.
 */
export const isNative = Capacitor.isNativePlatform()
/** The Play Store build. */
export const isAndroid = Capacitor.getPlatform() === 'android'

/** Small Android-only plugin in android/app (ArusNativePlugin.java). */
interface ArusNativePlugin {
  /** The system "Save as" screen; copies the file at `uri` to where the user picks. */
  saveFile(o: { uri: string; name: string; mime: string }): Promise<{ saved: boolean }>
  /** The color behind the system bars, for older WebViews that don't draw under them. */
  setBackground(o: { color: string }): Promise<void>
}
const ArusNative = registerPlugin<ArusNativePlugin>('ArusNative')

export interface NotifStatus {
  /** this build can read notifications at all */
  available: boolean
  /** the user gave Android's "notification access" */
  allowed: boolean
  /** turned on in Arus */
  on: boolean
}
/** Reads bank and e-wallet notifications (ArusNotifsPlugin.java). Android only. */
interface ArusNotifsPlugin {
  status(): Promise<NotifStatus>
  configure(o: { on: boolean; packages: string[] }): Promise<void>
  openAccess(): Promise<void>
  openAppInfo(): Promise<void>
  read(): Promise<{ list: { key: string; pkg: string; title: string; text: string; at: number }[] }>
  remove(o: { keys: string[] }): Promise<void>
  addListener(event: 'changed', fn: () => void): Promise<{ remove: () => Promise<void> }>
}
export const ArusNotifs = registerPlugin<ArusNotifsPlugin>('ArusNotifs')

/** Runs now, and again on a new notification, when the access is given, and whenever Arus comes back to the front. */
export function onNotifsChange(run: () => void): () => void {
  let gone = false
  let off: (() => void) | undefined
  run()
  void ArusNotifs.addListener('changed', run)
    .then((h) => (gone ? void h.remove() : (off = () => void h.remove())))
    .catch(() => undefined)
  return () => {
    gone = true
    off?.()
  }
}

/** A light "success" tap after saving, like native apps do. No-op on the web. */
export function hapticSuccess() {
  if (!isNative) return
  void import('@capacitor/haptics')
    .then(({ Haptics, NotificationType }) => Haptics.notification({ type: NotificationType.Success }))
    .catch(() => undefined)
}

/** Light text on dark backgrounds and the other way round. */
export function syncStatusBar(theme: 'light' | 'dark', background: string) {
  if (!isNative) return
  if (isAndroid) {
    // both the status bar and the navigation bar
    void SystemBars.setStyle({ style: theme === 'dark' ? SystemBarsStyle.Dark : SystemBarsStyle.Light })
      .then(() => ArusNative.setBackground({ color: background }))
      .catch(() => undefined)
    return
  }
  void import('@capacitor/status-bar')
    .then(({ StatusBar, Style }) => StatusBar.setStyle({ style: theme === 'dark' ? Style.Dark : Style.Light }))
    .catch(() => undefined)
}

/**
 * Opens the share sheet for a file (WhatsApp, AirDrop, Drive, and on iOS Save to Files).
 * The app's web view has no download links, so the file is written to the app's cache first.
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

/**
 * Android's share sheet has no "save to this phone", so files are saved with the system "Save as"
 * screen (Downloads, Drive…). False when the user backs out.
 */
export async function saveFileAndroid(filename: string, dataBase64: string, mime: string): Promise<boolean> {
  const { Filesystem, Directory } = await import('@capacitor/filesystem')
  const { uri } = await Filesystem.writeFile({ path: filename, data: dataBase64, directory: Directory.Cache })
  return (await ArusNative.saveFile({ uri, name: filename, mime })).saved
}

/** Android's back button or gesture. Returns a cleanup function. */
export function onAndroidBack(handler: () => void): () => void {
  if (!isAndroid) return () => {}
  let gone = false
  let remove: (() => void) | undefined
  void import('@capacitor/app').then(async ({ App }) => {
    const h = await App.addListener('backButton', handler)
    if (gone) void h.remove()
    else remove = () => void h.remove()
  })
  return () => {
    gone = true
    remove?.()
  }
}

/** Leave the app but keep it running, like the Home button. */
export function minimizeApp() {
  if (isAndroid) void import('@capacitor/app').then(({ App }) => App.minimizeApp())
}
