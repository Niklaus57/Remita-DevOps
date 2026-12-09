import * as React from 'react'
import { cn } from '@/lib/utils'

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(({ className, ...props }, ref) => (
  <input ref={ref} className={cn('w-full rounded-lg border border-line bg-white px-3 py-2 text-sm focus:border-brand focus:ring-2 focus:ring-brand/20', className)} {...props} />
))
Input.displayName = 'Input'
