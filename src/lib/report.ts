/**
 * PDF report for the period picked on Summary: cash, income & expenses, categories, wealth,
 * accounts, goals, investments and every transaction. Built on the phone with jsPDF (loaded on demand).
 */
import { db, type Transaction } from '../db/db'
import { computeBalances, KIND_LABEL } from './accounts'
import { formatLongDate, formatPercent, formatRp, formatRpShort, formatTime, monthShort } from './format'
import { goalProgress, goalSaved, STATUS_LABEL } from './goals'
import { formatGrams } from './gold'
import { previousRange, type Period } from './period'
import { assetSummary, avgDailyExpense, byCategory, inRange, isDailyRange, largestExpense, pctChange, savingsRate, totals } from './stats'

/* ---------- colors (light, matches the app) ---------- */
type RGB = [number, number, number]
const hex = (h: string): RGB => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]
const C = {
  ink: hex('#0F2A33'),
  ink2: hex('#51666E'),
  ink3: hex('#8A9BA1'),
  hair: hex('#E2EAEC'),
  tile: hex('#F2F7F8'),
  accent: hex('#0A7182'),
  income: hex('#1F9D6B'),
  expense: hex('#E0505E'),
  white: hex('#FFFFFF'),
}

/** The built-in PDF font only has Latin-1: swap the few symbols the app uses, drop the rest. */
const pdfText = (s: string) =>
  s
    .replace(/[−–—]/g, '-')
    .replace(/→/g, '->')
    .replace(/…/g, '...')
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    // eslint-disable-next-line no-control-regex
    .replace(/[^\x00-\xFF]/g, '')
    .trim()

const rp = (n: number) => pdfText(formatRp(n))
const rpSigned = (n: number) => pdfText(formatRp(n, { sign: true }))
const fmtDate = (ms: number) => {
  const d = new Date(ms)
  return `${d.getDate()} ${monthShort(d.getMonth())} ${d.getFullYear()}`
}

/* ---------- data ---------- */

export async function buildReport(period: Period, now = new Date()) {
  const prev = previousRange(period)
  const [all, accounts, assets, categories, goals] = await Promise.all([
    db.transactions.toArray(),
    db.accounts.orderBy('order').toArray(),
    db.assets.toArray(),
    db.categories.orderBy('order').toArray(),
    db.goals.orderBy('order').toArray(),
  ])
  const curr = inRange(all, period).sort((a, b) => a.date - b.date)
  const t = totals(curr)
  const tPrev = totals(inRange(all, prev))
  const balances = computeBalances(accounts, all)
  const goalTxs = all.filter((x) => x.goalId != null)
  const goalsSaved = goals.reduce((n, g) => n + goalSaved(g, goalTxs), 0)
  const wealth = assetSummary(assets, categories, balances.total, goalsSaved)

  // in/out per day (short periods) or per month
  const daily = isDailyRange(period)
  const buckets: { label: string; income: number; expense: number }[] = []
  const keyOf = (d: Date) => (daily ? `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}` : `${d.getFullYear()}-${d.getMonth()}`)
  const index = new Map<string, number>()
  const last = new Date(Math.min(period.end.getTime(), now.getTime()) - 1)
  for (let d = new Date(period.start); d <= last; d = daily ? new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1) : new Date(d.getFullYear(), d.getMonth() + 1, 1)) {
    index.set(keyOf(d), buckets.length)
    buckets.push({ label: daily ? String(d.getDate()) : `${monthShort(d.getMonth())}${d.getMonth() === 0 ? ` ${String(d.getFullYear()).slice(2)}` : ''}`, income: 0, expense: 0 })
  }
  for (const x of curr) {
    const i = index.get(keyOf(new Date(x.date)))
    if (i == null) continue
    if (x.type === 'income') buckets[i].income += x.amount
    else if (x.type === 'expense') buckets[i].expense += x.amount
  }

  return {
    period,
    now,
    t,
    tPrev,
    curr,
    buckets,
    daily,
    cash: balances.total,
    unlinked: balances.unlinked,
    accounts: accounts.map((a) => ({ ...a, balance: balances.byAccount.get(a.id) ?? a.openingBalance })),
    wealth,
    goals: goals.map((g) => ({ goal: g, p: goalProgress(g, goalTxs, now) })),
    assets: [...assets].sort((a, b) => b.value - a.value),
    catName: new Map(categories.map((c) => [c.id, c])),
    accName: new Map(accounts.map((a) => [a.id, a.name])),
    goalName: new Map(goals.map((g) => [g.id, g.name])),
    expenseCats: byCategory(curr, 'expense', categories),
    incomeCats: byCategory(curr, 'income', categories),
    avgDaily: avgDailyExpense(t, period, now),
    largest: largestExpense(curr),
    savings: savingsRate(t),
  }
}

export type ReportData = Awaited<ReturnType<typeof buildReport>>

/* ---------- PDF ---------- */

const W = 210
const H = 297
const M = 14
const CW = W - 2 * M

export async function makeReportPdf(r: ReportData): Promise<{ blob: Blob; pages: number }> {
  const [{ jsPDF }, { autoTable }] = await Promise.all([import('jspdf'), import('jspdf-autotable')])
  const doc = new jsPDF({ unit: 'mm', format: 'a4' })
  doc.setProperties({ title: `Arus report ${pdfText(r.period.label)}`, creator: 'Arus' })
  let y = M

  const font = (size: number, style: 'normal' | 'bold' = 'normal', color: RGB = C.ink) => {
    doc.setFont('helvetica', style)
    doc.setFontSize(size)
    doc.setTextColor(...color)
  }
  const ensure = (h: number) => {
    if (y + h > H - 16) {
      doc.addPage()
      y = M
    }
  }
  const heading = (title: string, sub?: string) => {
    ensure(18)
    y += 4
    font(13, 'bold')
    doc.text(pdfText(title), M, y + 4)
    if (sub) {
      font(8.5, 'normal', C.ink3)
      doc.text(pdfText(sub), W - M, y + 4, { align: 'right' })
    }
    y += 9
  }
  const tile = (x: number, w: number, label: string, value: string, sub?: string, subColor: RGB = C.ink3) => {
    doc.setFillColor(...C.tile)
    doc.roundedRect(x, y, w, 22, 2.5, 2.5, 'F')
    font(8, 'normal', C.ink2)
    doc.text(pdfText(label), x + 4, y + 6)
    font(12.5, 'bold')
    doc.text(pdfText(value), x + 4, y + 13.5, { maxWidth: w - 8 })
    if (sub) {
      font(7.5, 'normal', subColor)
      doc.text(pdfText(sub), x + 4, y + 18.5, { maxWidth: w - 8 })
    }
  }
  const change = (curr: number, prev: number, goodWhenUp: boolean): [string, RGB] => {
    const c = pctChange(curr, prev)
    if (c == null) return ['no previous data', C.ink3]
    if (Math.abs(c) < 0.05) return ['same as previous', C.ink3]
    const up = c >= 0
    return [`${up ? '+' : '-'}${formatPercent(c, 1)} vs previous`, up === goodWhenUp ? C.income : C.expense]
  }
  const table = (opts: Parameters<typeof autoTable>[1]) => {
    autoTable(doc, {
      startY: y,
      margin: { left: M, right: M, bottom: 18 },
      theme: 'plain',
      styles: { font: 'helvetica', fontSize: 8.5, textColor: C.ink, cellPadding: { top: 1.8, bottom: 1.8, left: 1.5, right: 1.5 }, lineColor: C.hair },
      headStyles: { fontStyle: 'bold', fontSize: 7.5, textColor: C.ink3, lineWidth: { bottom: 0.3 } },
      bodyStyles: { lineWidth: { bottom: 0.15 } },
      ...opts,
      // headers line up with their column (right-aligned amounts)
      didParseCell: (h) => {
        const align = (opts?.columnStyles as Record<number, { halign?: 'left' | 'right' | 'center' }> | undefined)?.[h.column.index]?.halign
        if (h.section === 'head' && align) h.cell.styles.halign = align
        opts?.didParseCell?.(h)
      },
    })
    y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 3
  }

  /* header */
  doc.setFillColor(...C.accent)
  doc.roundedRect(M, y, CW, 26, 3, 3, 'F')
  font(9, 'bold', C.white)
  doc.text('ARUS', M + 6, y + 7.5)
  font(17, 'bold', C.white)
  doc.text('Financial report', M + 6, y + 16)
  font(9, 'normal', C.white)
  doc.text(pdfText(`${r.period.label}${r.period.sublabel ? ` · ${r.period.sublabel}` : ''}`), M + 6, y + 22)
  doc.text(pdfText(`Generated ${formatLongDate(r.now)}, ${formatTime(r.now.getTime())}`), W - M - 6, y + 22, { align: 'right' })
  y += 32

  /* overview */
  const tw = (CW - 3 * 4) / 4
  const [inSub, inCol] = change(r.t.income, r.tPrev.income, true)
  const [outSub, outCol] = change(r.t.expense, r.tPrev.expense, false)
  tile(M, tw, 'Cash balance (today)', rp(r.cash), `${r.accounts.length} account${r.accounts.length === 1 ? '' : 's'}`)
  tile(M + tw + 4, tw, 'Income', rp(r.t.income), inSub, inCol)
  tile(M + 2 * (tw + 4), tw, 'Expenses', rp(r.t.expense), outSub, outCol)
  tile(M + 3 * (tw + 4), tw, 'Net', rpSigned(r.t.net), r.savings == null ? undefined : `${r.savings >= 0 ? 'Saved' : 'Deficit'} ${formatPercent(r.savings)} of income`, r.t.net >= 0 ? C.income : C.expense)
  y += 26
  tile(M, tw, 'Total wealth (today)', rp(r.wealth.value), 'accounts, goals & assets')
  tile(M + tw + 4, tw, 'Saved & invested', rp(r.t.invested), r.t.income ? `${formatPercent((r.t.invested / r.t.income) * 100)} of income` : undefined)
  tile(M + 2 * (tw + 4), tw, 'Avg spend / day', rp(r.avgDaily), r.largest ? `Largest: ${formatRpShort(r.largest.amount)}` : undefined)
  tile(M + 3 * (tw + 4), tw, 'Transactions', String(r.t.count), `${r.curr.filter((x) => x.type === 'transfer').length} transfers not counted`)
  y += 26

  /* income vs expenses chart */
  if (r.buckets.length) {
    heading(r.daily ? 'Income & expenses per day' : 'Income & expenses per month', `In ${rp(r.t.income)} · Out ${rp(r.t.expense)}`)
    ensure(52)
    const ch = 40
    const top = y
    const max = Math.max(1, ...r.buckets.map((b) => Math.max(b.income, b.expense)))
    const step = CW / r.buckets.length
    const bw = Math.min(step * 0.36, 6)
    // grid
    font(6.5, 'normal', C.ink3)
    doc.setDrawColor(...C.hair)
    doc.setLineWidth(0.15)
    for (let i = 0; i <= 2; i++) {
      const gy = top + ch - (ch * i) / 2
      doc.line(M, gy, W - M, gy)
      if (i) doc.text(pdfText(formatRpShort((max * i) / 2).replace('Rp ', '')), M, gy - 0.8)
    }
    r.buckets.forEach((b, i) => {
      const cx = M + step * i + step / 2
      const hi = (b.income / max) * ch
      const he = (b.expense / max) * ch
      doc.setFillColor(...C.income)
      if (hi > 0) doc.rect(cx - bw - 0.2, top + ch - hi, bw, hi, 'F')
      doc.setFillColor(...C.expense)
      if (he > 0) doc.rect(cx + 0.2, top + ch - he, bw, he, 'F')
      const every = Math.ceil(r.buckets.length / 16)
      if (i % every === 0) {
        font(6.5, 'normal', C.ink3)
        doc.text(b.label, cx, top + ch + 4, { align: 'center' })
      }
    })
    // legend
    y = top + ch + 7
    doc.setFillColor(...C.income)
    doc.rect(M, y - 2.2, 2.5, 2.5, 'F')
    font(7.5, 'normal', C.ink2)
    doc.text('Income', M + 4, y)
    doc.setFillColor(...C.expense)
    doc.rect(M + 20, y - 2.2, 2.5, 2.5, 'F')
    doc.text('Expenses', M + 24, y)
    y += 3
  }

  /* categories */
  const catTable = (title: string, slices: ReportData['expenseCats'], total: number, color: RGB) => {
    if (!slices.length) return
    heading(title, rp(total))
    table({
      head: [['Category', 'Count', 'Share', '', 'Amount']],
      body: slices.map((s) => [pdfText(s.name), String(s.count), formatPercent(s.pct, 1), '', rp(s.amount)]),
      columnStyles: { 1: { halign: 'right', cellWidth: 14 }, 2: { halign: 'right', cellWidth: 16 }, 3: { cellWidth: 52 }, 4: { halign: 'right', cellWidth: 32, fontStyle: 'bold' } },
      didDrawCell: (h) => {
        if (h.section === 'body' && h.column.index === 3) {
          const s = slices[h.row.index]
          const bh = 2.2
          const by = h.cell.y + h.cell.height / 2 - bh / 2
          doc.setFillColor(...C.tile)
          doc.roundedRect(h.cell.x + 2, by, h.cell.width - 4, bh, 1, 1, 'F')
          doc.setFillColor(...(s.color.startsWith('#') ? hex(s.color) : color))
          doc.roundedRect(h.cell.x + 2, by, Math.max(((h.cell.width - 4) * s.pct) / 100, 0.8), bh, 1, 1, 'F')
        }
      },
    })
  }
  catTable('Spending by category', r.expenseCats, r.t.expense, C.expense)
  catTable('Income by category', r.incomeCats, r.t.income, C.income)

  /* wealth */
  heading('Total wealth', `As of ${fmtDate(r.now.getTime())} · ${rp(r.wealth.value)}`)
  table({
    head: [['Group', 'Share', 'Value']],
    body: r.wealth.groups.map((g) => [pdfText(g.category.name), formatPercent(g.pct, 1), rp(g.value)]),
    columnStyles: { 1: { halign: 'right', cellWidth: 20 }, 2: { halign: 'right', cellWidth: 40, fontStyle: 'bold' } },
  })

  heading('Bank & e-wallet', `Cash balance ${rp(r.cash)}`)
  table({
    head: [['Account', 'Type', 'Starting balance', 'Balance today']],
    body: [
      ...r.accounts.map((a) => [pdfText(a.name), KIND_LABEL[a.kind], rp(a.openingBalance), rp(a.balance)]),
      ...(r.unlinked ? [['Not in an account', '', '', rp(r.unlinked)]] : []),
    ],
    columnStyles: { 2: { halign: 'right', cellWidth: 36 }, 3: { halign: 'right', cellWidth: 36, fontStyle: 'bold' } },
    didParseCell: (h) => {
      if (h.section === 'body' && h.column.index === 3 && String(h.cell.raw).startsWith('-')) h.cell.styles.textColor = C.expense
    },
  })

  if (r.goals.length) {
    heading('Savings goals', rp(r.goals.reduce((n, g) => n + g.p.saved, 0)))
    table({
      head: [['Goal', 'Saved', 'Target', 'Done', 'Per month', 'Target date', 'Status']],
      body: r.goals.map(({ goal: g, p }) => [
        pdfText(g.name),
        rp(p.saved),
        rp(g.target),
        formatPercent(Math.floor(p.pct)),
        p.perMonth != null && p.status !== 'done' ? rp(p.perMonth) : '-',
        g.deadline != null ? `${monthShort(new Date(g.deadline).getMonth())} ${new Date(g.deadline).getFullYear()}` : 'None',
        STATUS_LABEL[p.status],
      ]),
      columnStyles: { 1: { halign: 'right' }, 2: { halign: 'right' }, 3: { halign: 'right', cellWidth: 13 }, 4: { halign: 'right' } },
    })
  }

  if (r.assets.length) {
    const cost = r.assets.reduce((n, a) => n + a.invested, 0)
    const value = r.assets.reduce((n, a) => n + a.value, 0)
    heading('Investments', `${rp(value)} · ${value >= cost ? '+' : '-'}${formatPercent(cost ? (Math.abs(value - cost) / cost) * 100 : 0, 1)} vs cost`)
    table({
      head: [['Asset', 'Type', 'Cost', 'Value', 'Gain']],
      body: r.assets.map((a) => {
        const gain = a.value - a.invested
        return [
          pdfText(a.unit === 'gram' && a.unitPrice ? `${a.name} (${formatGrams(a.unitPrice ? a.value / a.unitPrice : 0)} @ ${formatRp(a.unitPrice)}/g)` : a.name),
          pdfText(a.categoryId != null ? (r.catName.get(a.categoryId)?.name ?? '') : ''),
          rp(a.invested),
          rp(a.value),
          a.invested ? `${gain >= 0 ? '+' : '-'}${formatPercent((Math.abs(gain) / a.invested) * 100, 1)}` : '-',
        ]
      }),
      columnStyles: { 2: { halign: 'right' }, 3: { halign: 'right', fontStyle: 'bold' }, 4: { halign: 'right', cellWidth: 18 } },
      didParseCell: (h) => {
        if (h.section === 'body' && h.column.index === 4) h.cell.styles.textColor = String(h.cell.raw).startsWith('-') ? C.expense : C.income
      },
    })
  }

  /* transactions */
  heading('Transactions', `${r.curr.length} in this period`)
  const desc = (x: Transaction) =>
    x.type === 'transfer'
      ? `${r.accName.get(x.accountId ?? -1) ?? '?'} -> ${r.accName.get(x.toAccountId ?? -1) ?? '?'}`
      : x.type === 'invest' || x.type === 'withdraw'
        ? `${x.type === 'invest' ? 'Deposit' : 'Withdraw'} · ${x.merchant}`
        : x.merchant || (x.categoryId != null ? (r.catName.get(x.categoryId)?.name ?? '') : '')
  const kind = (x: Transaction) =>
    x.type === 'transfer'
      ? 'Transfer'
      : x.goalId != null
        ? 'Savings goal'
        : x.categoryId != null
          ? (r.catName.get(x.categoryId)?.name ?? 'Uncategorized')
          : 'Uncategorized'
  const sign = (x: Transaction) => (x.type === 'income' || x.type === 'withdraw' ? '+' : x.type === 'expense' ? '-' : '')
  table({
    head: [['Date', 'Description', 'Category', 'Account', 'Amount']],
    body: r.curr.map((x) => [
      `${fmtDate(x.date).replace(/ \d{4}$/, '')}, ${formatTime(x.date)}`,
      pdfText(desc(x) + (x.note && x.type !== 'transfer' ? ` - ${x.note}` : '')),
      pdfText(kind(x)),
      pdfText(x.type === 'transfer' ? '' : (r.accName.get(x.accountId ?? -1) ?? '')),
      `${sign(x)}${rp(x.amount)}`,
    ]),
    styles: { fontSize: 7.8, font: 'helvetica', textColor: C.ink, cellPadding: { top: 1.5, bottom: 1.5, left: 1.2, right: 1.2 }, lineColor: C.hair },
    columnStyles: { 0: { cellWidth: 25, textColor: C.ink2 }, 2: { cellWidth: 32, textColor: C.ink2 }, 3: { cellWidth: 22, textColor: C.ink2 }, 4: { halign: 'right', cellWidth: 28, fontStyle: 'bold' } },
    didParseCell: (h) => {
      if (h.section !== 'body' || h.column.index !== 4) return
      const x = r.curr[h.row.index]
      h.cell.styles.textColor = x.type === 'income' ? C.income : x.type === 'expense' ? C.ink : C.accent
    },
  })
  if (!r.curr.length) {
    font(9, 'normal', C.ink3)
    doc.text('No transactions in this period.', M, y + 2)
  }

  /* footer on every page */
  const pages = doc.getNumberOfPages()
  for (let i = 1; i <= pages; i++) {
    doc.setPage(i)
    doc.setDrawColor(...C.hair)
    doc.setLineWidth(0.2)
    doc.line(M, H - 11, W - M, H - 11)
    font(7.5, 'normal', C.ink3)
    doc.text(pdfText(`Arus · Financial report · ${r.period.label}`), M, H - 7)
    doc.text(`Page ${i} of ${pages}`, W - M, H - 7, { align: 'right' })
  }
  return { blob: doc.output('blob'), pages }
}

export function reportFileName(p: Period, now = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  const s = p.start
  const e = new Date(Math.min(p.end.getTime(), now.getTime()) - 1)
  const f = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
  return `arus-report-${f(s)}_to_${f(e)}.pdf`
}
