'use client'

import { useState, type ReactNode, type ButtonHTMLAttributes } from 'react'
import { Eye, EyeOff, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card as UiCard } from '@/components/ui/card'
import { Input as UiInput } from '@/components/ui/input'
import { Badge as UiBadge } from '@/components/ui/badge'

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <UiCard className={className}>{children}</UiCard>
}
export function PageHeader({ title, sub, action }: { title: string; sub?: string; action?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="font-display text-3xl font-semibold tracking-tight">{title}</h1>
        {sub && <p className="mt-1 text-sm text-ink/60">{sub}</p>}
      </div>
      {action}
    </div>
  )
}
export function Btn({ variant = 'primary', loading, className = '', children, ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'ghost' | 'danger'; loading?: boolean }) {
  const v = { primary: 'default', ghost: 'outline', danger: 'destructive' }[variant] as 'default' | 'outline' | 'destructive'
  return (
    <Button {...p} variant={v} disabled={p.disabled || loading} className={className}>
      {loading && <Loader2 className="size-4 animate-spin" />}
      {children}
    </Button>
  )
}
export const Input = (p: React.InputHTMLAttributes<HTMLInputElement>) => <UiInput {...p} />
/** Password field with a small eye button that shows or hides what was typed. */
export function PasswordInput(p: Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type'>) {
  const [shown, setShown] = useState(false)
  return (
    <div className="relative">
      <UiInput {...p} type={shown ? 'text' : 'password'} className={`pr-10 ${p.className ?? ''}`} />
      <button
        type="button"
        onClick={() => setShown(!shown)}
        aria-label={shown ? 'Hide password' : 'Show password'}
        aria-pressed={shown}
        title={shown ? 'Hide password' : 'Show password'}
        className="absolute inset-y-0 right-0 grid w-10 place-items-center rounded-r-lg text-ink/50 hover:text-brand focus-visible:text-brand focus-visible:outline-none"
      >
        {shown ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
      </button>
    </div>
  )
}
export const Select = (p: React.SelectHTMLAttributes<HTMLSelectElement>) => (
  <select {...p} className={`w-full rounded-lg border border-line bg-white px-3 py-2 text-sm focus:border-brand ${p.className ?? ''}`} />
)
export const Field = ({ label, children }: { label: string; children: ReactNode }) => (
  <label className="block text-sm"><span className="mb-1 block font-medium text-ink/70">{label}</span>{children}</label>
)
export const Badge = ({ tone = 'gray', children }: { tone?: string; children: ReactNode }) => (
  <UiBadge tone={tone as 'gray'}>{children}</UiBadge>
)
export const resultTone = (r: string) => ({ VALID: 'green', NOT_PAID: 'amber', UNCONFIRMED: 'blue', UNVERIFIED: 'amber', SUCCESSFUL: 'green', PENDING: 'amber', REFUNDED: 'blue', FAILED: 'red', CRITICAL: 'red', HIGH: 'red', MEDIUM: 'amber', LOW: 'gray', OPEN: 'red', INVESTIGATING: 'amber', RESOLVED: 'green', DISMISSED: 'gray', ACTIVE: 'green', SUSPENDED: 'red', COMPLETED: 'green', WAITING: 'amber', ACTIVE_JOB: 'blue' } as Record<string, string>)[r] ?? 'gray'
export function Table({ head, children, empty }: { head: string[]; children: ReactNode; empty?: boolean }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-sm">
        <thead><tr className="border-b border-line text-xs uppercase tracking-wider text-ink/50">{head.map((h) => <th key={h} className="px-4 py-3 font-medium">{h}</th>)}</tr></thead>
        <tbody className="divide-y divide-line/70">{children}</tbody>
      </table>
      {empty && <p className="px-4 py-10 text-center text-sm text-ink/50">No records yet.</p>}
    </div>
  )
}
export const Td = ({ children, mono, className = '' }: { children: ReactNode; mono?: boolean; className?: string }) => <td className={`px-4 py-3 ${mono ? 'font-mono text-[13px]' : ''} ${className}`}>{children}</td>
