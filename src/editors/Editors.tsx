import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { db, getSetting, type Transaction } from '../db/db'
import { saveTransaction } from '../db/ops'
import { useToast } from '../components/ui/Toast'
import { compressImage, pickFile } from '../lib/files'
import { formatRp } from '../lib/format'
import { recognize, terminateOcr } from '../lib/ocr'
import { categorize } from '../lib/receipt/categorize'
import { parseReceipt } from '../lib/receipt/parse'
import { matchAccount } from '../lib/accounts'
import { AccountForm, type AccountOpenOpts } from './AccountForm'
import { AssetForm, type AssetOpenOpts } from './AssetForm'
import { CategoryForm, type CategoryOpenOpts } from './CategoryForm'
import { ChatSheet } from './ChatSheet'
import { EditorCtx, type EditorApi, type ScanKind } from './context'
import { ScanSheet, type ScanState } from './ScanSheet'
import { TxForm, type TxOpenOpts } from './TxForm'

interface Slot<T> {
  open: boolean
  key: number
  opts: T
}

function useSlot<T>(initial: T) {
  const [slot, setSlot] = useState<Slot<T>>({ open: false, key: 0, opts: initial })
  const open = useCallback((opts: T) => setSlot((s) => ({ open: true, key: s.key + 1, opts })), [])
  const close = useCallback(() => setSlot((s) => ({ ...s, open: false })), [])
  return [slot, open, close] as const
}

const IDLE_SCAN: ScanState = { open: false, imageUrl: null, kind: 'receipt', progress: { stage: 'loading', progress: 0 } }

/**
 * Hosts the editor sheets once, so any screen can open them.
 * Order matters: later sheets stack on top (category over transaction/asset).
 */
export function EditorProvider({ children }: { children: ReactNode }) {
  const toast = useToast()
  const [tx, openTxSlot, closeTx] = useSlot<TxOpenOpts>({})
  const [asset, openAssetSlot, closeAsset] = useSlot<AssetOpenOpts>({})
  const [cat, openCatSlot, closeCat] = useSlot<CategoryOpenOpts>({})
  const [acc, openAccSlot, closeAcc] = useSlot<AccountOpenOpts>({})
  const [scan, setScan] = useState<ScanState>(IDLE_SCAN)
  const [chatOpen, setChatOpen] = useState(false)
  const runId = useRef(0)

  const closeScan = useCallback(() => {
    setScan((s) => {
      if (s.imageUrl) setTimeout(() => URL.revokeObjectURL(s.imageUrl!), 500)
      return { ...s, open: false }
    })
  }, [])

  const cancelScan = useCallback(() => {
    runId.current++
    closeScan()
    void terminateOcr() // stops the job in progress
  }, [closeScan])

  /** OCR a picked image → parse → categorize → open the form (or save directly in auto-save mode). */
  const runScan = useCallback(
    async (file: Blob, kind: ScanKind) => {
      const id = ++runId.current
      setScan({ open: true, imageUrl: URL.createObjectURL(file), kind, progress: { stage: 'loading', progress: 0 } })
      const photoP = compressImage(file).catch(() => undefined)

      let text = ''
      try {
        text = await recognize(file, (progress) => {
          if (id === runId.current) setScan((s) => ({ ...s, progress }))
        })
      } catch (e) {
        console.error('OCR failed', e)
      }
      if (id !== runId.current) return // cancelled
      const photo = await photoP
      closeScan()

      const source = kind === 'receipt' ? 'camera' : 'photo'
      if (!text.trim()) {
        openTxSlot({ prefill: { photo, source }, fromReceipt: true, missing: ['amount', 'merchant', 'date'] })
        toast({ message: "Couldn't read any text — please fill it in" }, 4000)
        return
      }

      const parsed = parseReceipt(text)
      const categories = await db.categories.toArray()
      const categoryId = categorize(categories, parsed.type, parsed.merchant, text)
      // "Paid with GoPay", "BCA mobile"… → that account; otherwise the form uses the last-used one
      const account = matchAccount(text, await db.accounts.toArray())
      const missing = [
        parsed.amount === null && 'amount',
        !parsed.merchant && 'merchant',
        parsed.date === null && 'date',
        categoryId === null && 'category',
      ].filter(Boolean) as string[]

      const draft: Omit<Transaction, 'id'> = {
        amount: parsed.amount ?? 0,
        type: parsed.type,
        date: parsed.date ?? Date.now(),
        merchant: parsed.merchant,
        note: '',
        categoryId,
        ...(account ? { accountId: account.id } : {}),
        photo,
        ocrText: text,
        source,
        createdAt: Date.now(),
      }

      if (parsed.amount && (await getSetting('autoSaveScan', false))) {
        const fallback = account?.id ?? (await getSetting<number | null>('lastAccountId', null))
        const newId = await saveTransaction({ ...draft, accountId: fallback ?? null })
        toast(
          {
            message: `Saved · ${parsed.merchant || 'Receipt'} · ${formatRp(parsed.amount)}`,
            action: {
              label: 'Edit',
              onClick: async () => {
                const saved = await db.transactions.get(newId)
                if (saved) openTxSlot({ tx: saved })
              },
            },
          },
          6000,
        )
        return
      }
      openTxSlot({ prefill: draft, fromReceipt: true, missing, lowConfidence: parsed.amountConfidence === 'low' })
    },
    [closeScan, openTxSlot, toast],
  )

  const startScan = useCallback(
    (kind: ScanKind) => {
      // pickFile must run synchronously inside the tap, or iOS blocks the picker
      void pickFile('image/*', kind === 'receipt' ? 'environment' : undefined).then((f) => f && runScan(f, kind))
    },
    [runScan],
  )

  // dev-only hook so flows can be tested without a camera
  useEffect(() => {
    if (import.meta.env.DEV) (window as unknown as { __arusScan?: typeof runScan }).__arusScan = runScan
  }, [runScan])

  const api = useMemo<EditorApi>(
    () => ({
      openTx: (o = {}) => openTxSlot(o),
      openCategory: (o = {}) => openCatSlot(o),
      openAsset: (o = {}) => openAssetSlot(o),
      openAccount: (o = {}) => openAccSlot(o),
      openChat: () => setChatOpen(true),
      scan: startScan,
    }),
    [openTxSlot, openCatSlot, openAssetSlot, openAccSlot, startScan],
  )

  return (
    <EditorCtx.Provider value={api}>
      {children}
      <ScanSheet state={scan} onCancel={cancelScan} />
      <ChatSheet open={chatOpen} onClose={() => setChatOpen(false)} onEdit={(prefill) => openTxSlot({ prefill })} />
      <TxForm
        key={`tx${tx.key}`}
        open={tx.open}
        opts={tx.opts}
        onClose={closeTx}
        onNewCategory={(type, onCreated) => openCatSlot({ type, onCreated })}
        onNewAsset={(onCreated) => openAssetSlot({ onCreated })}
        onNewAccount={(onCreated) => openAccSlot({ onCreated })}
      />
      <AssetForm
        key={`as${asset.key}`}
        open={asset.open}
        opts={asset.opts}
        onClose={closeAsset}
        onNewCategory={(onCreated) => openCatSlot({ type: 'asset', onCreated })}
        onMove={(a, dir) => {
          closeAsset()
          openTxSlot({ prefill: { type: dir, assetId: a.id, categoryId: a.categoryId, merchant: a.name } })
        }}
      />
      <AccountForm
        key={`acc${acc.key}`}
        open={acc.open}
        opts={acc.opts}
        onClose={closeAcc}
        onTransfer={(a) => {
          closeAcc()
          openTxSlot({ prefill: { type: 'transfer', accountId: a.id } })
        }}
        onNewTx={(a) => {
          closeAcc()
          openTxSlot({ prefill: { accountId: a.id } })
        }}
      />
      <CategoryForm key={`cat${cat.key}`} open={cat.open} opts={cat.opts} onClose={closeCat} />
    </EditorCtx.Provider>
  )
}
