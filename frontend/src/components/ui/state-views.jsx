import React from 'react'
import { AlertCircle, Inbox, RefreshCw } from 'lucide-react'
import { Button } from './button'
import { Skeleton } from './input'

export function PageLoader({ cards = 4 }) {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading dashboard data">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {Array.from({ length: cards }).map((_, i) => (
          <Skeleton key={i} className="h-28 w-full" />
        ))}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Skeleton className="h-72 w-full" />
        <Skeleton className="h-72 w-full" />
      </div>
    </div>
  )
}

export function ErrorState({ message = 'Failed to load data from backend.', onRetry }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-[#DC2626]/25 bg-[#DC2626]/5 p-10 text-center">
      <AlertCircle className="h-10 w-10 text-[#DC2626] mb-3" />
      <h3 className="text-base font-semibold text-foreground">Unable to Retrieve Live Data</h3>
      <p className="text-sm text-muted-foreground mt-1 max-w-md">{message}</p>
      {onRetry && (
        <Button variant="outline" size="sm" className="mt-4" onClick={onRetry}>
          <RefreshCw className="h-3.5 w-3.5" /> Retry Request
        </Button>
      )}
    </div>
  )
}

export function EmptyState({ title = 'No Records Found', description = 'Try adjusting your filters or upload a dataset.' }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border p-10 text-center">
      <Inbox className="h-10 w-10 text-muted-foreground/60 mb-3" />
      <h3 className="text-sm font-semibold text-foreground">{title}</h3>
      <p className="text-xs text-muted-foreground mt-1 max-w-sm">{description}</p>
    </div>
  )
}
