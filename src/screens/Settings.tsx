import { useLiveQuery } from 'dexie-react-hooks'
import {
  ArrowRight2, Data, DocumentDownload, DocumentUpload, ExportSquare, InfoCircle, Key, Lock1, Refresh2, ScanBarcode,
  AddSquare, Mobile, ShieldTick, Trash, Wallet3, Warning2, Calendar, ReceiptText, Notification, Clock, MoneyRecive, SecuritySafe,
} from 'iconsax-react'
import { useEffect, useState, type ReactNode } from 'react'
import { activeBookId, db, inMainBook, mainDb, setSetting } from '../db/db'
import { switchBook, useBooks, type Book } from '../lib/books'
import { BookForm } from '../components/Books'
import { deleteAllTransactions } from '../db/ops'
import { clearSampleData, loadSampleData } from '../db/seed'
import { PinPad } from '../components/PinPad'
import { GlassCard } from '../components/ui/GlassCard'
import { PillButton, Toggle } from '../components/ui/Form'
import { Sheet, SheetHeader, SheetTextButton } from '../components/ui/Sheet'
import { useToast } from '../components/ui/Toast'
import { useBills, useMainSetting, useSetting } from '../hooks/data'
import { formatRp } from '../lib/format'
import { useEditors } from '../editors/context'
import { paydayLabel } from '../editors/BillsSheet'
import { notificationPermission, requestNotificationPermission } from '../lib/reminders'
import { exportBackup, exportCsv, readBackup, restoreBackup } from '../lib/backup'
import { pickFile } from '../lib/files'
import { categoryIcon, Ico, type Icon } from '../lib/icons'
import { hashPin } from '../lib/pin'
import { ArusNotifs, isAndroid, isNative, type NotifStatus } from '../lib/native'
import { setNotifReading } from '../lib/captureImport'
import { CaptureConsent } from '../components/Captures'
import { disableWebPush, enableWebPush, webPushState, type WebPushState } from '../lib/webpush'

import { useThemePref, type ThemePref } from '../lib/theme'
import { SegmentedControl } from '../components/ui/SegmentedControl'

const DAY = 86_400_000
const isStandalone = () =>
  window.matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true
const isIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
const notificationsOff = /Android/.test(navigator.userAgent)
  ? 'Notifications are off for Arus. Turn them on in Settings → Apps → Arus → Notifications.'
  : 'Notifications are off for Arus. Turn them on in iPhone Settings → Notifications → Arus.'
type Confirm = null | 'samples' | 'deleteAll' | { restore: Awaited<ReturnType<typeof readBackup>> }
type PinFlow = null | 'set' | 'change' | 'disable'

export function Settings() {
  const toast = useToast()
  const [confirm, setConfirm] = useState<Confirm>(null)
  const [pinFlow, setPinFlow] = useState<PinFlow>(null)
  const [persisted, setPersisted] = useState<boolean | null>(null)
  const [theme, setTheme] = useThemePref()

  const autoSave = useSetting('autoSaveScan', false)
  const { openBills, openPayday, openBudget } = useEditors()
  const payday = useSetting<number>('paydayDay', 1)
  const budget = useSetting<number>('spendBudget', 0)
  const bills = useBills()
  const dailyReminder = useSetting<boolean>('dailyReminder', true)
  const reminderTime = useSetting<string>('reminderTime', '21:00')
  const billReminders = useSetting<boolean>('billReminders', true)
  const [permission, setPermission] = useState<Awaited<ReturnType<typeof notificationPermission>>>('unavailable')
  useEffect(() => {
    void notificationPermission().then(setPermission).catch(() => setPermission('unavailable'))
  }, [])
  // Home Screen web app: push notifications from the Arus server
  const pushId = useSetting<string>('pushId', '')
  const [push, setPush] = useState<WebPushState>('unsupported')
  const [pushBusy, setPushBusy] = useState(false)
  useEffect(() => {
    void webPushState().then(setPush).catch(() => setPush('unsupported'))
  }, [pushId])
  const togglePush = async (on: boolean) => {
    setPushBusy(true)
    try {
      if (on) setPush(await enableWebPush())
      else {
        await disableWebPush()
        setPush('off')
      }
    } catch {
      toast({ message: 'Couldn’t turn on notifications. Check your connection and try again.' })
    } finally {
      setPushBusy(false)
    }
  }
  // in the iPhone and Android apps, turning a reminder on asks for notification permission the first time
  const setReminder = async (key: 'dailyReminder' | 'billReminders', on: boolean) => {
    await setSetting(key, on)
    if (on && permission === 'prompt') {
      const ok = await requestNotificationPermission()
      setPermission(ok ? 'granted' : 'denied')
      await setSetting('notifyPermissionAt', Date.now())
    }
  }
  const pinHash = useMainSetting<string | null>('pinHash', null)
  const books = useBooks()
  const [bookForm, setBookForm] = useState<{ book?: Book } | null>(null)
  const lastBackupAt = useSetting<number | null>('lastBackupAt', null)
  const counts = useLiveQuery(
    async () => ({
      tx: await db.transactions.count(),
      own: await db.transactions.filter((t) => t.sample !== 1).count(),
      sampleTx: await db.transactions.where('sample').equals(1).count(),
      sampleAssets: await db.assets.where('sample').equals(1).count(),
    }),
    [],
    { tx: 0, own: 0, sampleTx: 0, sampleAssets: 0 },
  )

  useEffect(() => {
    navigator.storage?.persisted?.().then(setPersisted).catch(() => setPersisted(null))
  }, [])

  const daysSinceBackup = lastBackupAt ? Math.floor((Date.now() - lastBackupAt) / DAY) : null
  const needsBackup = counts.own > 0 && (daysSinceBackup === null || daysSinceBackup > 30)

  async function run<R>(fn: () => Promise<R>, ok: (r: R) => string) {
    try {
      toast({ message: ok(await fn()) })
    } catch (e) {
      toast({ message: (e as Error).message || 'Something went wrong' })
    }
  }

  const backup = () => run(exportBackup, (n) => `Backup saved · ${n} transactions`)
  const csv = () => run(exportCsv, (n) => `CSV exported · ${n} transactions`)
  const pickRestore = async () => {
    // Android greys out a .json that arrived through a chat app, so allow any file; readBackup checks it
    const f = await pickFile(isAndroid ? '' : 'application/json,.json')
    if (!f) return
    try {
      setConfirm({ restore: await readBackup(f) })
    } catch (e) {
      toast({ message: (e as Error).message })
    }
  }

  return (
    <div className="space-y-6">
      <h1 className="pt-6 text-[34px] leading-tight font-bold tracking-[-0.025em] text-ink">Settings</h1>

      {isIOS() && !isStandalone() && !isNative && (
        <GlassCard className="flex items-start gap-3">
          <span className="hero grid h-10 w-10 shrink-0 place-items-center rounded-full">
            <Ico icon={AddSquare} size={21} color="var(--accent-ink)" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[15px] font-semibold text-ink">Install Arus on your iPhone</p>
            <p className="mt-0.5 text-[13px] leading-relaxed text-ink-2">
              In Safari, tap <b className="font-semibold text-ink">Share</b> → <b className="font-semibold text-ink">Add to Home Screen</b>. It then opens
              full-screen, works offline, and keeps your data safe from Safari's cleanup.
            </p>
          </div>
        </GlassCard>
      )}

      {needsBackup && (
        <GlassCard className="flex items-start gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[#F6C453]/25">
            <Ico icon={Warning2} size={22} color="#B7791F" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[15px] font-semibold text-ink">Time to back up</p>
            <p className="mt-0.5 text-[13px] leading-relaxed text-ink-2">
              {daysSinceBackup === null ? 'You have never backed up.' : `Last backup was ${daysSinceBackup} days ago.`} Your data only lives on this
              phone.
            </p>
            <button type="button" onClick={backup} className="mt-2 min-h-10 rounded-full bg-accent-ink px-4 text-[14px] font-semibold text-on-accent">
              Back up now
            </button>
          </div>
        </GlassCard>
      )}

      <section>
        <h2 className="mb-2 px-1 text-[13px] text-ink-2">Appearance</h2>
        <SegmentedControl<ThemePref>
          value={theme}
          onChange={setTheme}
          options={[
            { value: 'light', label: 'Light' },
            { value: 'dark', label: 'Dark' },
          ]}
        />
      </section>

      <Group
        title="Budget & reminders"
        footer={
          !inMainBook
            ? 'Reminders and notifications come from your main book. Bills in this book still show in the bell on Summary.'
            : isNative
              ? permission === 'denied'
              ? notificationsOff
              : 'Reminders arrive as notifications, even when Arus is closed.'
            : push === 'on'
              ? 'Reminders arrive as notifications, even when Arus is closed. Only the times and a bill’s number go to the Arus server; names and amounts stay on your phone.'
              : push === 'needs-install'
                ? 'To get notifications on iPhone, add Arus to your Home Screen (Share → Add to Home Screen) and open it from there.'
                : push === 'denied'
                  ? notificationsOff
                  : 'Turn on push notifications to get these reminders even when Arus is closed.'
        }
      >
        <RowButton icon={MoneyRecive} label="Payday" value={paydayLabel(payday)} onClick={openPayday} />
        <RowButton icon={SecuritySafe} label="Spending budget" value={budget > 0 ? formatRp(budget) : 'None'} onClick={openBudget} />
        <RowButton icon={ReceiptText} label="Monthly bills" value={bills.length ? `${bills.filter((b) => b.active).length}` : 'None'} onClick={openBills} />
        {inMainBook && !isNative && (push === 'on' || push === 'off') && (
          <ToggleRow icon={Notification} label="Push notifications" checked={push === 'on'} disabled={pushBusy} onChange={(v) => void togglePush(v)} />
        )}
        {inMainBook && <ToggleRow icon={Notification} label="Daily reminder to log" checked={dailyReminder} onChange={(v) => void setReminder('dailyReminder', v)} />}
        {inMainBook && dailyReminder && (
          <label className="flex min-h-[52px] items-center gap-3">
            <Ico icon={Clock} size={21} color="var(--accent-ink)" />
            <span className="flex-1 text-[15px] text-ink">Remind me at</span>
            <input
              type="time"
              value={reminderTime}
              onChange={(e) => e.target.value && void setSetting('reminderTime', e.target.value)}
              className="num bg-transparent text-right text-[15px] text-ink-2 outline-none"
            />
          </label>
        )}
        {inMainBook && <ToggleRow icon={Calendar} label="Bill reminders" checked={billReminders} onChange={(v) => void setReminder('billReminders', v)} />}
        {inMainBook && isNative && permission === 'prompt' && (dailyReminder || billReminders) && (
          <RowButton
            icon={Notification}
            label="Allow notifications"
            onClick={async () => {
              const ok = await requestNotificationPermission()
              setPermission(ok ? 'granted' : 'denied')
              await setSetting('notifyPermissionAt', Date.now())
            }}
          />
        )}
      </Group>

      {inMainBook && isAndroid && <BankNotifications />}

      <Group title="Scanning" footer="When on, a scanned receipt with a readable total is saved straight away. You can still tap Edit on the confirmation.">
        <ToggleRow icon={ScanBarcode} label="Auto-save after scan" checked={autoSave} onChange={(v) => setSetting('autoSaveScan', v)} />
      </Group>

      <Group
        title="Security"
        footer={pinHash ? 'Arus asks for the PIN on launch and after 1 minute in the background.' : 'A 4-digit PIN hides your data from anyone who picks up your phone.'}
      >
        <ToggleRow icon={Lock1} label="PIN lock" checked={!!pinHash} onChange={(v) => setPinFlow(v ? 'set' : 'disable')} />
        {pinHash && <RowButton icon={Key} label="Change PIN" onClick={() => setPinFlow('change')} />}
      </Group>

      <Group title="Books" footer="Each book keeps its own accounts, transactions, budgets and bills, e.g. personal and business. Switching reloads Arus.">
        {books.map((b) => (
          <RowButton
            key={b.id}
            icon={categoryIcon(b.icon)}
            label={b.name}
            value={b.id === activeBookId ? 'Open' : undefined}
            onClick={() => (b.id === activeBookId ? setBookForm({ book: b }) : switchBook(b.id))}
          />
        ))}
        <RowButton icon={AddSquare} label="Add book" onClick={() => setBookForm({})} />
      </Group>

      <Group
        title="Data"
        footer={lastBackupAt ? `Last backup: ${new Date(lastBackupAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}` : undefined}
      >
        <RowButton icon={DocumentDownload} label="Back up (JSON, with photos)" onClick={backup} />
        <RowButton icon={DocumentUpload} label="Restore from backup" onClick={pickRestore} />
        <RowButton icon={ExportSquare} label="Export CSV" onClick={csv} />
        <RowButton icon={Trash} label="Delete all transactions" danger onClick={() => setConfirm('deleteAll')} />
      </Group>

      <Group title="Sample data" footer="Sample data lets you try the app. Anything you record yourself is never removed.">
        <Row icon={Data} label="Sample transactions" value={`${counts.sampleTx}`} />
        <Row icon={Wallet3} label="Sample assets" value={`${counts.sampleAssets}`} />
        {counts.sampleTx + counts.sampleAssets > 0 ? (
          <RowButton icon={Trash} label="Remove sample data" danger onClick={() => setConfirm('samples')} />
        ) : (
          <RowButton icon={Refresh2} label="Load sample data" onClick={() => run(loadSampleData, () => 'Sample data loaded')} />
        )}
      </Group>

      <Group title="About" footer="Everything stays on this device. There is no account and no server.">
        <Row icon={InfoCircle} label="App version" value={__APP_VERSION__} />
        <Row icon={Mobile} label="Installed" value={isNative || isStandalone() ? 'Yes' : 'No'} />
        <Row icon={ShieldTick} label="Storage" value={isNative || persisted ? 'Persistent' : persisted === false ? 'Not guaranteed' : '—'} />
      </Group>

      {/* confirmations */}
      <Sheet
        open={confirm !== null}
        onClose={() => setConfirm(null)}
        label="Confirm"
        header={<SheetHeader left={<SheetTextButton onClick={() => setConfirm(null)}>Cancel</SheetTextButton>} title="Are you sure?" />}
      >
        <div className="px-5 pt-2 pb-8">
          {confirm === 'samples' && (
            <ConfirmBody
              text={`${counts.sampleTx} sample transactions and ${counts.sampleAssets} sample assets will be removed. Your own data stays.`}
              action="Remove sample data"
              onConfirm={() => run(clearSampleData, (n) => `${n} sample transactions removed`).then(() => setConfirm(null))}
            />
          )}
          {confirm === 'deleteAll' && (
            <ConfirmBody
              text={`All ${counts.tx} transactions will be permanently deleted from this phone. Categories and assets are kept. This cannot be undone — consider backing up first.`}
              action={`Delete ${counts.tx} transactions`}
              onConfirm={() => run(deleteAllTransactions, () => 'All transactions deleted').then(() => setConfirm(null))}
            />
          )}
          {confirm && typeof confirm === 'object' && (
            <ConfirmBody
              text={`Replace everything on this phone with the backup from ${new Date(confirm.restore.exportedAt).toLocaleString('en-GB')}: ${confirm.restore.transactions.length} transactions, ${confirm.restore.categories.length} categories, ${confirm.restore.assets?.length ?? 0} assets. Current data will be overwritten.`}
              action="Restore backup"
              onConfirm={() => run(() => restoreBackup(confirm.restore), (n) => `Restored · ${n} transactions`).then(() => setConfirm(null))}
            />
          )}
        </div>
      </Sheet>

      <BookForm open={bookForm != null} book={bookForm?.book} onClose={() => setBookForm(null)} />
      <PinSheet flow={pinFlow} current={pinHash} onClose={() => setPinFlow(null)} onDone={(msg) => toast({ message: msg })} />
    </div>
  )
}

/** Android: payments read from bank and e-wallet notifications. Hidden in builds without the service. */
function BankNotifications() {
  const [status, setStatus] = useState<NotifStatus | null>(null)
  const [consent, setConsent] = useState(false)
  useEffect(() => {
    // the access is given on a system screen, so look again when the user comes back
    const check = () => void ArusNotifs.status().then(setStatus).catch(() => undefined)
    check()
    document.addEventListener('visibilitychange', check)
    return () => document.removeEventListener('visibilitychange', check)
  }, [])
  if (!status?.available) return null

  const set = async (on: boolean) => {
    await setNotifReading(on)
    setStatus({ ...status, on })
  }
  return (
    <>
      <Group
        title="Bank notifications"
        footer={
          !status.on
            ? 'Finds payments in your bank and e-wallet notifications and lists them on Summary for you to save. Read on this phone only.'
            : status.allowed
              ? 'New payments wait on Summary until you save them. Nothing leaves this phone.'
              : 'Arus still needs notification access. If Android says the setting is restricted, open App info, tap ⋮ at the top, choose “Allow restricted settings”, then try again.'
        }
      >
        <ToggleRow icon={Notification} label="Read bank notifications" checked={status.on} onChange={(v) => (v ? setConsent(true) : void set(false))} />
        {status.on && !status.allowed && <RowButton icon={ShieldTick} label="Allow notification access" onClick={() => void ArusNotifs.openAccess()} />}
        {status.on && !status.allowed && <RowButton icon={Mobile} label="Open App info" onClick={() => void ArusNotifs.openAppInfo()} />}
      </Group>
      <CaptureConsent
        open={consent}
        onClose={() => setConsent(false)}
        onAgree={async () => {
          setConsent(false)
          await set(true)
          if (!status.allowed) void ArusNotifs.openAccess()
        }}
      />
    </>
  )
}

function ConfirmBody({ text, action, onConfirm }: { text: string; action: string; onConfirm: () => void }) {
  return (
    <>
      <p className="text-[15px] leading-relaxed text-ink-2">{text}</p>
      <PillButton tone="danger" className="mt-5" onClick={onConfirm}>
        {action}
      </PillButton>
    </>
  )
}

function PinSheet({ flow, current, onClose, onDone }: { flow: PinFlow; current: string | null; onClose: () => void; onDone: (m: string) => void }) {
  const [step, setStep] = useState<'verify' | 'new' | 'confirm'>('new')
  const [first, setFirst] = useState('')
  useEffect(() => {
    setStep(flow === 'set' ? 'new' : 'verify')
    setFirst('')
  }, [flow])

  const titles = { verify: 'Enter current PIN', new: 'Choose a 4-digit PIN', confirm: 'Enter it again' }
  return (
    <Sheet
      open={flow !== null}
      onClose={onClose}
      label="PIN"
      header={<SheetHeader left={<SheetTextButton onClick={onClose}>Cancel</SheetTextButton>} title="PIN lock" />}
    >
      <div className="px-5 pt-4 pb-10" key={step}>
        <PinPad
          title={titles[step]}
          subtitle={step === 'new' ? "If you forget it, you'll need to clear the app's data." : undefined}
          onComplete={async (pin) => {
            if (step === 'verify') {
              if (hashPin(pin) !== current) return false
              if (flow === 'disable') {
                await mainDb.settings.delete('pinHash')
                onClose()
                onDone('PIN lock turned off')
              } else setStep('new')
              return true
            }
            if (step === 'new') {
              setFirst(pin)
              setStep('confirm')
              return true
            }
            if (pin !== first) {
              setStep('new')
              return false
            }
            await mainDb.settings.put({ key: 'pinHash', value: hashPin(pin) })
            onClose()
            onDone(flow === 'change' ? 'PIN changed' : 'PIN lock is on')
            return true
          }}
        />
      </div>
    </Sheet>
  )
}

function Group({ title, children, footer }: { title: string; children: ReactNode; footer?: string }) {
  return (
    <section>
      <h2 className="mb-2 px-1 text-[13px] text-ink-2">{title}</h2>
      <GlassCard padded={false} className="divide-y divide-hairline px-4">
        {children}
      </GlassCard>
      {footer && <p className="mt-2 px-1 text-[12px] leading-relaxed text-ink-3">{footer}</p>}
    </section>
  )
}

function Row({ icon, label, value }: { icon: Icon; label: string; value: string }) {
  return (
    <div className="flex min-h-[52px] items-center gap-3">
      <Ico icon={icon} size={21} color="var(--accent-ink)" />
      <span className="flex-1 text-[15px] text-ink">{label}</span>
      <span className="num text-[15px] text-ink-2">{value}</span>
    </div>
  )
}

function ToggleRow({ icon, label, checked, onChange, disabled }: { icon: Icon; label: string; checked: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  return (
    <div className={`flex min-h-[56px] items-center gap-3 ${disabled ? 'opacity-50' : ''}`} aria-busy={disabled || undefined}>
      <Ico icon={icon} size={21} color="var(--accent-ink)" />
      <span className="flex-1 text-[15px] text-ink">{label}</span>
      <Toggle checked={checked} onChange={(v) => !disabled && onChange(v)} label={label} />
    </div>
  )
}

function RowButton({ icon, label, value, onClick, danger }: { icon: Icon; label: string; value?: string; onClick: () => void; danger?: boolean }) {
  return (
    <button type="button" onClick={onClick} className={`flex min-h-[52px] w-full items-center gap-3 text-left ${danger ? 'text-expense-ink' : 'text-ink'}`}>
      <Ico icon={icon} size={21} color={danger ? 'var(--expense-ink)' : 'var(--accent-ink)'} />
      <span className="flex-1 text-[15px] font-medium">{label}</span>
      {value && <span className="num text-[15px] text-ink-2">{value}</span>}
      {!danger && <Ico icon={ArrowRight2} size={16} variant="Linear" className="text-ink-3" />}
    </button>
  )
}
