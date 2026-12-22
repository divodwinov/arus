import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useState } from 'react'
import { LockScreen } from './components/LockScreen'
import { ReminderSync } from './components/ReminderSync'
import { UpdatePrompt } from './components/UpdatePrompt'
import { isNative } from './lib/native'
import { hasResumed } from './lib/drive'
import { TabBar, type TabKey } from './components/ui/TabBar'
import { ToastProvider } from './components/ui/Toast'
import { EditorProvider } from './editors/Editors'
import { Activity } from './screens/Activity'
import { Assets } from './screens/Assets'
import { Categories } from './screens/Categories'
import { Settings } from './screens/Settings'
import { Summary } from './screens/Summary'

export default function App({ initiallyLocked }: { initiallyLocked: boolean }) {
  // back from Google Drive sign-in: finish in Settings
  const [tab, setTab] = useState<TabKey>(() => (hasResumed() ? 'settings' : 'summary'))

  useEffect(() => {
    window.scrollTo({ top: 0 })
  }, [tab])

  return (
    <ToastProvider>
      <EditorProvider>
        <ReminderSync />
        <div className="wash" aria-hidden />
        <main className="pt-safe px-safe pb-tabbar mx-auto max-w-[560px]">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={tab}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.18 }}
            >
              {tab === 'summary' && <Summary onSeeAll={() => setTab('transactions')} onOpenAssets={() => setTab('assets')} onOpenCategories={() => setTab('categories')} />}
              {tab === 'transactions' && <Activity />}
              {tab === 'assets' && <Assets />}
              {tab === 'categories' && <Categories />}
              {tab === 'settings' && <Settings />}
            </motion.div>
          </AnimatePresence>
        </main>
        <TabBar value={tab} onChange={setTab} />
      </EditorProvider>
      <LockScreen initiallyLocked={initiallyLocked} />
      {/* the App Store build updates through the App Store, not the service worker */}
      {!import.meta.env.DEV && !isNative && <UpdatePrompt />}
    </ToastProvider>
  )
}
