import React from 'react'
import { cn, statusColorClass } from '@/lib/utils'

export function Badge({ className, status, pulse = false, children, ...props }) {
  const isCritical = pulse || ['CRITICAL', 'EMERGENCY'].includes((status || '').toUpperCase())
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-lg border px-2 py-0.5 text-[11px] font-semibold tracking-wide uppercase whitespace-nowrap',
        status ? statusColorClass(status) : 'bg-secondary text-secondary-foreground border-border',
        className
      )}
      {...props}
    >
      {isCritical && (
        <span className="relative flex h-1.5 w-1.5" aria-hidden="true">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#DC2626] opacity-75" />
          <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-[#DC2626]" />
        </span>
      )}
      {children}
    </span>
  )
}
