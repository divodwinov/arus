import { createContext, useContext } from 'react'
import type { AccountOpenOpts } from './AccountForm'
import type { AssetOpenOpts } from './AssetForm'
import type { BillFormOpts } from './BillForm'
import type { CategoryOpenOpts } from './CategoryForm'
import type { DebtFormOpts } from './DebtForm'
import type { GoalFormOpts } from './GoalForm'
import type { GoalMoneyOpts } from './GoalMoneySheet'
import type { TxOpenOpts } from './TxForm'

export type ScanKind = 'receipt' | 'screenshot'

export interface EditorApi {
  openTx: (opts?: TxOpenOpts) => void
  openCategory: (opts?: CategoryOpenOpts) => void
  openAsset: (opts?: AssetOpenOpts) => void
  openAccount: (opts?: AccountOpenOpts) => void
  /** a savings goal's detail sheet */
  openGoal: (id: number) => void
  /** new / edit goal */
  openGoalForm: (opts?: GoalFormOpts) => void
  /** deposit into / withdraw from a goal, or edit one of those */
  openGoalMoney: (opts: GoalMoneyOpts) => void
  /** quick add by typing, e.g. "kopi 22rb pake gopay" */
  openChat: () => void
  /** pick an image (camera for receipts, library for screenshots) and read it */
  scan: (kind: ScanKind) => void
  /** the list of monthly bills */
  openBills: () => void
  /** new / edit bill */
  openBillForm: (opts?: BillFormOpts) => void
  /** new / edit debt */
  openDebtForm: (opts?: DebtFormOpts) => void
  /** choose the payday */
  openPayday: () => void
  openBudget: () => void
}

/** Kept in its own module so hot-reloading the editor sheets doesn't recreate the context. */
export const EditorCtx = createContext<EditorApi>({ openTx: () => {}, openCategory: () => {}, openAsset: () => {}, openAccount: () => {}, openGoal: () => {}, openGoalForm: () => {}, openGoalMoney: () => {}, openChat: () => {}, scan: () => {}, openBills: () => {}, openBillForm: () => {}, openDebtForm: () => {}, openPayday: () => {}, openBudget: () => {} })
export const useEditors = () => useContext(EditorCtx)
