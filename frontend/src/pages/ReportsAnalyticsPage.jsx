import React, { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { toast } from 'sonner'
import { FileBarChart2, Download } from 'lucide-react'
import { reportsApi } from '@/services/api'
import { PageLoader, ErrorState } from '@/components/ui/state-views'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'

const REPORT_TYPES = [
  { key: 'INVENTORY_SUMMARY', label: 'Inventory Summary' },
  { key: 'DEMAND_FORECAST', label: 'Spare Parts Demand Forecast' },
  { key: 'SHORTAGE_RISK', label: 'Shortage Risk' },
  { key: 'OVERSTOCK_ANALYSIS', label: 'Overstock Analysis' },
  { key: 'MAINTENANCE_PERFORMANCE', label: 'Maintenance Performance' },
  { key: 'SUPPLIER_PERFORMANCE', label: 'Supplier Performance' },
  { key: 'INVENTORY_VALUATION', label: 'Inventory Valuation' },
  { key: 'OPERATIONAL_RISK', label: 'Manufacturing Operational Risk' },
]

export default function ReportsAnalyticsPage() {
  const [selected, setSelected] = useState('INVENTORY_SUMMARY')
  const [report, setReport] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const load = (type) => {
    setLoading(true)
    setError(null)
    reportsApi
      .getReport(type)
      .then(setReport)
      .catch((err) => setError(err.response?.data?.message || err.message))
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    load(selected)
  }, [selected])

  const handleExport = async (fmt) => {
    try {
      const blob = await reportsApi.exportReport(selected, fmt)
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `${selected.toLowerCase()}.${fmt}`
      a.click()
      URL.revokeObjectURL(url)
      toast.success(`Downloaded ${selected.toLowerCase()}.${fmt}`)
    } catch {
      toast.error('Export failed')
    }
  }

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {REPORT_TYPES.map((rt) => (
          <button
            key={rt.key}
            onClick={() => setSelected(rt.key)}
            className={`rounded-2xl border p-3.5 text-left text-xs font-medium transition-all flex items-center gap-2.5 ${
              selected === rt.key
                ? 'border-[#2563EB] bg-[#2563EB]/10 text-[#2563EB] dark:text-blue-400 shadow-sm'
                : 'border-border bg-card hover:bg-muted/60 text-foreground'
            }`}
          >
            <FileBarChart2 className="h-4 w-4 shrink-0" />
            <span className="leading-snug">{rt.label}</span>
          </button>
        ))}
      </div>

      {loading ? (
        <PageLoader cards={2} />
      ) : error ? (
        <ErrorState message={error} onRetry={() => load(selected)} />
      ) : report ? (
        <Card>
          <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <CardTitle className="text-base">{report.title}</CardTitle>
              <CardDescription>{report.totalRows} rows generated from live PostgreSQL records</CardDescription>
            </div>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={() => handleExport('csv')}>
                <Download className="h-3.5 w-3.5" /> Export CSV
              </Button>
              <Button size="sm" onClick={() => handleExport('xlsx')}>
                <Download className="h-3.5 w-3.5" /> Export Excel (.xlsx)
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto rounded-xl border border-border">
              <table className="w-full text-xs">
                <thead className="bg-muted/60 text-muted-foreground uppercase text-[10px]">
                  <tr>
                    {report.columns?.map((col) => (
                      <th key={col} className="p-3 text-left whitespace-nowrap">{col}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border tabular-nums">
                  {report.rows?.map((r, idx) => (
                    <motion.tr
                      key={idx}
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      transition={{ duration: 0.16, delay: Math.min(idx * 0.015, 0.25) }}
                      className="hover:bg-muted/40"
                    >
                      {report.columns.map((col) => (
                        <td key={col} className="p-3 whitespace-nowrap">{String(r[col] ?? '')}</td>
                      ))}
                    </motion.tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      ) : null}
    </div>
  )
}
