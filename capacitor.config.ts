import type { CapacitorConfig } from '@capacitor/cli'

// The iOS app wraps the same build as the PWA (dist/). The bundle id is permanent once the app
// is registered in App Store Connect, so change it before the first upload if you want another.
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
  plugins: {
    StatusBar: { overlaysWebView: true },
  },
}

export default config
