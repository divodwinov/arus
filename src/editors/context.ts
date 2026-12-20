import { createContext, useContext } from 'react'
import type { AccountOpenOpts } from './AccountForm'
import type { AssetOpenOpts } from './AssetForm'
import type { CategoryOpenOpts } from './CategoryForm'
import type { TxOpenOpts } from './TxForm'

export type ScanKind = 'receipt' | 'screenshot'

export interface EditorApi {
  openTx: (opts?: TxOpenOpts) => void
  openCategory: (opts?: CategoryOpenOpts) => void
  openAsset: (opts?: AssetOpenOpts) => void
  openAccount: (opts?: AccountOpenOpts) => void
  /** quick add by typing, e.g. "kopi 22rb pake gopay" */
  openChat: () => void
  /** pick an image (camera for receipts, library for screenshots) and read it */
  scan: (kind: ScanKind) => void
}

/** Kept in its own module so hot-reloading the editor sheets doesn't recreate the context. */
export const EditorCtx = createContext<EditorApi>({ openTx: () => {}, openCategory: () => {}, openAsset: () => {}, openAccount: () => {}, openChat: () => {}, scan: () => {} })
export const useEditors = () => useContext(EditorCtx)
