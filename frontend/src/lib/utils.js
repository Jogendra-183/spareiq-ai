import { clsx } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs) {
  return twMerge(clsx(inputs))
}

export function formatCurrency(value) {
  const num = Number(value ?? 0)
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: num >= 1000 ? 0 : 2,
  }).format(num)
}

export function formatNumber(value, decimals = 0) {
  const num = Number(value ?? 0)
  return new Intl.NumberFormat('en-US', {
    maximumFractionDigits: decimals,
  }).format(num)
}

export function cleanPoLabel(raw) {
  if (!raw || raw === 'NO_OPEN_PO') return 'No Open PO'
  return String(raw).replace(/\bPO\s+(PO-)/gi, '$1').trim()
}

export function statusColorClass(status) {
  const s = (status || '').toUpperCase()
  if (['CRITICAL', 'EMERGENCY', 'OUT_OF_STOCK', 'HIGH_DELAY_RISK', 'DOWN', 'FAILED'].includes(s)) {
    return 'bg-[#DC2626]/10 text-[#DC2626] dark:bg-red-500/15 dark:text-red-300 border-[#DC2626]/30'
  }
  if (['HIGH', 'LOW_STOCK', 'WARNING', 'DELAYED', 'WAITING_PARTS', 'AT_RISK', 'MODERATE_DELAYS', 'NON_MOVING_DEAD_STOCK'].includes(s)) {
    return 'bg-[#D97706]/10 text-[#D97706] dark:bg-amber-500/15 dark:text-amber-300 border-[#D97706]/30'
  }
  if (['MEDIUM', 'OVERSTOCKED', 'SLOW_MOVING', 'EXCESS_INVENTORY', 'IN_PROGRESS', 'IN_TRANSIT', 'ACKNOWLEDGED'].includes(s)) {
    return 'bg-[#2563EB]/10 text-[#2563EB] dark:bg-blue-500/15 dark:text-blue-300 border-[#2563EB]/30'
  }
  if (['LOW', 'HEALTHY', 'RELIABLE', 'COMPLETED', 'DELIVERED', 'OPERATIONAL', 'RESOLVED', 'SUCCESS'].includes(s)) {
    return 'bg-[#059669]/10 text-[#059669] dark:bg-emerald-500/15 dark:text-emerald-300 border-[#059669]/30'
  }
  return 'bg-slate-500/10 text-slate-700 dark:text-slate-300 border-slate-500/25'
}
