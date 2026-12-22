import { motion } from 'framer-motion'
import type { InputHTMLAttributes, ReactNode, TextareaHTMLAttributes } from 'react'
import { spring } from '../../lib/motion'

/** Grouped form card (iOS settings-style). */
export function FieldGroup({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`glass divide-y divide-hairline rounded-[14px] px-4 ${className}`}>{children}</div>
}

export function FieldRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="flex min-h-[52px] items-center gap-3">
      <span className="min-w-[108px] shrink-0 text-[14px] whitespace-nowrap text-ink-2">{label}</span>
      <span className="min-w-0 flex-1">{children}</span>
    </label>
  )
}

export function TextInput(props: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      {...props}
      className={`w-full bg-transparent py-3 text-[16px] text-ink outline-none placeholder:text-ink-3 ${props.className ?? ''}`}
    />
  )
}

export function TextArea(props: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      rows={2}
      {...props}
      className={`w-full resize-none bg-transparent py-3 text-[16px] text-ink outline-none placeholder:text-ink-3 ${props.className ?? ''}`}
    />
  )
}

/** Rupiah text input: shows "45,000", reports a number. */
export function MoneyInput({ value, onChange, placeholder = '0' }: { value: number; onChange: (n: number) => void; placeholder?: string }) {
  return (
    <span className="flex items-center gap-1.5">
      <span className="text-[16px] text-ink-3">Rp</span>
      <TextInput
        inputMode="numeric"
        value={value ? value.toLocaleString('en-US') : ''}
        placeholder={placeholder}
        onChange={(e) => onChange(Number(e.target.value.replace(/\D/g, '').slice(0, 13)) || 0)}
        className="num"
      />
    </span>
  )
}

/** iOS-style switch. */
export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`relative h-[31px] w-[51px] shrink-0 rounded-full transition-colors ${checked ? 'bg-income-ink' : 'bg-ink/15'}`}
    >
      <motion.span
        initial={false}
        animate={{ x: checked ? 20 : 0 }}
        transition={spring}
        className="absolute top-[2px] left-[2px] h-[27px] w-[27px] rounded-full bg-white shadow-[0_2px_6px_rgba(0,0,0,0.25)]"
      />
    </button>
  )
}

/** Big pill button. */
export function PillButton({
  children,
  onClick,
  tone = 'accent',
  disabled,
  className = '',
}: {
  children: ReactNode
  onClick?: () => void
  tone?: 'accent' | 'danger' | 'neutral'
  disabled?: boolean
  className?: string
}) {
  const tones = {
    accent: 'bg-accent-ink text-on-accent shadow-[0_10px_24px_-12px_var(--accent-glow)]',
    danger: 'bg-expense/14 text-expense-ink',
    neutral: 'glass text-ink',
  }
  return (
    <motion.button
      type="button"
      whileTap={{ scale: 0.97 }}
      transition={spring}
      onClick={onClick}
      disabled={disabled}
      className={`flex min-h-[52px] w-full items-center justify-center gap-2 rounded-full px-5 text-[16px] font-semibold disabled:opacity-40 ${tones[tone]} ${className}`}
    >
      {children}
    </motion.button>
  )
}
