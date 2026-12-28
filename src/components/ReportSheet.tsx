import { DocumentDownload, DocumentText, Refresh, TickCircle } from 'iconsax-react'
import { useState } from 'react'
import { saveFile, shareFile } from '../lib/files'
import { Ico } from '../lib/icons'
import { isAndroid } from '../lib/native'
import type { Period } from '../lib/period'
import { buildReport, makeReportPdf, reportFileName } from '../lib/report'
import { PillButton } from './ui/Form'
import { Sheet, SheetHeader, SheetTextButton } from './ui/Sheet'

const CONTENTS = [
  'Cash balance, income, expenses, net & savings rate (vs previous period)',
  'Income & expenses chart per day or month',
  'Spending and income by category',
  'Total wealth: accounts, savings goals, investments',
  'Every transaction in the period',
]

type State = { kind: 'idle' } | { kind: 'busy' } | { kind: 'ready'; blob: Blob; name: string; pages: number } | { kind: 'error'; message: string }

/** Builds a PDF report of the period chosen on Summary, then shares / saves it. */
export function ReportSheet({ open, period, onClose }: { open: boolean; period: Period; onClose: () => void }) {
  const [state, setState] = useState<State>({ kind: 'idle' })

  const close = () => {
    onClose()
    setTimeout(() => setState({ kind: 'idle' }), 300)
  }

  const generate = async () => {
    setState({ kind: 'busy' })
    try {
      const data = await buildReport(period)
      const { blob, pages } = await makeReportPdf(data)
      setState({ kind: 'ready', blob, name: reportFileName(period), pages })
    } catch (e) {
      setState({ kind: 'error', message: (e as Error).message || 'Could not create the report.' })
    }
  }

  return (
    <Sheet
      open={open}
      onClose={close}
      label="PDF report"
      header={<SheetHeader left={<SheetTextButton onClick={close}>Close</SheetTextButton>} title="PDF report" />}
    >
      <div className="space-y-4 px-5 pt-1 pb-8">
        <div className="glass flex items-center gap-3 rounded-[14px] p-4">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-accent/14">
            <Ico icon={DocumentText} size={24} color="var(--accent-ink)" />
          </span>
          <div className="min-w-0">
            <p className="truncate text-[16px] font-semibold text-ink">{period.label}</p>
            <p className="truncate text-[12px] text-ink-3">{period.sublabel ?? 'Period chosen on Summary'} · A4</p>
          </div>
        </div>

        <ul className="space-y-2 px-1">
          {CONTENTS.map((c) => (
            <li key={c} className="flex items-start gap-2 text-[13px] leading-snug text-ink-2">
              <Ico icon={TickCircle} size={16} color="var(--income-ink)" variant="Bold" className="mt-0.5 shrink-0" />
              {c}
            </li>
          ))}
        </ul>

        {state.kind === 'ready' ? (
          <div className="space-y-2.5">
            <PillButton onClick={() => void (isAndroid ? shareFile : saveFile)(state.blob, state.name)}>
              <Ico icon={DocumentDownload} size={20} />
              {isAndroid ? 'Share PDF' : 'Share / save PDF'}
            </PillButton>
            {isAndroid && (
              // Android's share sheet can't save to the phone itself; backing out is fine
              <button
                type="button"
                onClick={() => void saveFile(state.blob, state.name).catch(() => undefined)}
                className="mx-auto flex min-h-11 items-center px-3 text-[15px] font-semibold text-accent-ink"
              >
                Save to phone
              </button>
            )}
            <p className="text-center text-[12px] text-ink-3">
              {state.name} · {state.pages} page{state.pages === 1 ? '' : 's'} · {Math.max(1, Math.round(state.blob.size / 1024))} KB
            </p>
            <button type="button" onClick={generate} className="mx-auto flex min-h-10 items-center gap-1.5 px-3 text-[14px] font-medium text-accent-ink">
              <Ico icon={Refresh} size={16} variant="Linear" />
              Create again
            </button>
          </div>
        ) : (
          <PillButton onClick={generate} disabled={state.kind === 'busy'}>
            <Ico icon={DocumentText} size={20} />
            {state.kind === 'busy' ? 'Creating report…' : 'Create PDF'}
          </PillButton>
        )}
        {state.kind === 'error' && <p className="text-center text-[13px] text-expense-ink">{state.message}</p>}
        <p className="px-1 text-center text-[12px] leading-relaxed text-ink-3">Made on your phone — nothing is uploaded. Change the period on Summary first to report on other dates.</p>
      </div>
    </Sheet>
  )
}
