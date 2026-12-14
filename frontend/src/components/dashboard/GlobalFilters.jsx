import React from 'react'
import {
  Filter, Calendar, Cpu, Layers, Truck, Star, LayoutGrid, SlidersHorizontal, BookmarkPlus
} from 'lucide-react'
import { cn } from '@/lib/utils'

export default function GlobalFilters({
  filters,
  setFilters,
  onClearAll,
  onSavePreset,
  machines = [],
  categories = [],
  suppliers = [],
  editLayout,
  onToggleEditLayout,
  onOpenCustomizer,
}) {
  const selectClass =
    'h-9 rounded-xl border border-border bg-card px-2.5 text-xs font-medium text-foreground shadow-sm hover:border-[#2563EB]/40 focus:outline-none focus:ring-2 focus:ring-[#2563EB] transition-colors'

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card/90 px-4 py-3 shadow-card">
      {/* Left Filters */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-foreground pr-1">
          <Filter className="h-3.5 w-3.5 text-[#2563EB]" />
          <span>Filters:</span>
        </div>

        <div className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-background px-2.5 h-9">
          <Calendar className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
          <select
            aria-label="Date Range"
            value={filters.dateRange}
            onChange={(e) => setFilters((f) => ({ ...f, dateRange: e.target.value }))}
            className="bg-transparent text-xs font-medium text-foreground focus:outline-none"
          >
            <option value="30d" className="bg-card">Last 30 Days</option>
            <option value="90d" className="bg-card">Last 90 Days</option>
            <option value="6m" className="bg-card">Last 6 Months</option>
            <option value="12m" className="bg-card">Last 12 Months</option>
          </select>
        </div>

        <div className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-background px-2.5 h-9">
          <Cpu className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
          <select
            aria-label="Machine Filter"
            value={filters.machineCode}
            onChange={(e) => setFilters((f) => ({ ...f, machineCode: e.target.value }))}
            className="bg-transparent text-xs font-medium text-foreground focus:outline-none max-w-[150px]"
          >
            <option value="ALL" className="bg-card">All Machines</option>
            {machines.map((m) => (
              <option key={m.machineCode} value={m.machineCode} className="bg-card">
                {m.machineCode} — {m.machineName}
              </option>
            ))}
          </select>
        </div>

        <div className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-background px-2.5 h-9">
          <Layers className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
          <select
            aria-label="Category Filter"
            value={filters.category}
            onChange={(e) => setFilters((f) => ({ ...f, category: e.target.value }))}
            className="bg-transparent text-xs font-medium text-foreground focus:outline-none max-w-[140px]"
          >
            <option value="ALL" className="bg-card">All Categories</option>
            {categories.map((c) => (
              <option key={c} value={c} className="bg-card">{c}</option>
            ))}
          </select>
        </div>

        <div className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-background px-2.5 h-9">
          <Truck className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
          <select
            aria-label="Supplier Filter"
            value={filters.supplierName}
            onChange={(e) => setFilters((f) => ({ ...f, supplierName: e.target.value }))}
            className="bg-transparent text-xs font-medium text-foreground focus:outline-none max-w-[150px]"
          >
            <option value="ALL" className="bg-card">All Suppliers</option>
            {suppliers.map((s) => (
              <option key={s.supplierCode} value={s.supplierName} className="bg-card">
                {s.supplierName}
              </option>
            ))}
          </select>
        </div>

        <div className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-background px-2.5 h-9">
          <Star className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
          <select
            aria-label="Criticality Filter"
            value={filters.criticality}
            onChange={(e) => setFilters((f) => ({ ...f, criticality: e.target.value }))}
            className={cn(selectClass, 'border-0 bg-transparent px-0 h-auto shadow-none focus:ring-0')}
          >
            <option value="ALL" className="bg-card">All Criticality</option>
            <option value="CRITICAL" className="bg-card">Critical</option>
            <option value="HIGH" className="bg-card">High</option>
            <option value="MEDIUM" className="bg-card">Medium</option>
            <option value="LOW" className="bg-card">Low</option>
          </select>
        </div>

        <button
          type="button"
          onClick={onClearAll}
          className="px-2.5 py-1.5 text-xs font-semibold text-[#2563EB] hover:underline"
        >
          Clear All
        </button>

        <button
          type="button"
          onClick={onSavePreset}
          title="Save current filters as default preset"
          className="inline-flex items-center gap-1 rounded-xl border border-border bg-background px-2.5 h-8 text-[11px] font-medium text-muted-foreground hover:text-foreground hover:border-[#2563EB]/40 transition-colors"
        >
          <BookmarkPlus className="h-3.5 w-3.5" /> Save Preset
        </button>
      </div>

      {/* Right Dashboard Customization Controls */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={onOpenCustomizer}
          className="inline-flex items-center gap-1.5 h-9 rounded-xl border border-border bg-background px-3 text-xs font-semibold text-foreground hover:bg-muted transition-colors"
        >
          <LayoutGrid className="h-3.5 w-3.5 text-[#2563EB]" />
          Customize Dashboard
        </button>
        <button
          type="button"
          onClick={onToggleEditLayout}
          className={cn(
            'inline-flex items-center gap-1.5 h-9 rounded-xl border px-3 text-xs font-semibold transition-colors',
            editLayout
              ? 'border-[#2563EB] bg-[#2563EB] text-white shadow-sm'
              : 'border-border bg-background text-foreground hover:bg-muted'
          )}
        >
          <SlidersHorizontal className="h-3.5 w-3.5" />
          {editLayout ? 'Done Editing' : 'Edit Layout'}
        </button>
      </div>
    </div>
  )
}
