import type { CapacitorConfig } from '@capacitor/cli'

// The iOS and Android apps wrap the same build as the PWA (dist/). The id is permanent once the app
// is registered in App Store Connect or Play Console, so change it before the first upload if you want another.
const config: CapacitorConfig = {
  appId: 'com.divodwinov.arus',
  appName: 'Arus',
  webDir: 'dist',
  ios: {
    // the web app already pads for the notch and home indicator with env(safe-area-inset-*)
    contentInset: 'never',
    backgroundColor: '#F4F7F8',
    // no link previews or zoom: it should feel like an app, not a page
    allowsLinkPreview: false,
  },
  android: {
    backgroundColor: '#F4F7F8',
  },
  plugins: {
    StatusBar: { overlaysWebView: true },
    // index.html has viewport-fit=cover: draw under the bars from the first frame
    SystemBars: { initialViewportFitValueHint: 'cover' },
    LocalNotifications: { smallIcon: 'ic_stat_arus', iconColor: '#0A7182' },
  },
}

export default config
