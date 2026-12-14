import React from 'react'
import { useNavigate } from 'react-router-dom'
import { PackageCheck, Maximize2 } from 'lucide-react'
import { ResponsiveContainer, PieChart, Pie, Cell, Tooltip } from 'recharts'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { AnimatedNumber } from '@/components/ui/motion'

const SEGMENTS = [
  { key: 'healthy', label: 'Healthy Stock', color: '#059669' },
  { key: 'reserved', label: 'Reserved Stock', color: '#2563EB' },
  { key: 'low', label: 'Low Stock', color: '#D97706' },
  { key: 'out', label: 'Out of Stock', color: '#DC2626' },
]

export default function InventoryHealthChart({ parts = [] }) {
  const navigate = useNavigate()

  let healthyUnits = 0
  let reservedUnits = 0
  let lowUnits = 0
  let outSkus = 0

  parts.forEach((p) => {
    const avail = p.availableStock ?? 0
    const res = p.reservedStock ?? 0
    reservedUnits += res
    if (avail === 0 || p.status === 'OUT_OF_STOCK') {
      outSkus += 1
    } else if (p.stockoutRisk === 'CRITICAL' || p.stockoutRisk === 'HIGH' || p.status === 'LOW_STOCK' || p.status === 'CRITICAL') {
      lowUnits += avail
    } else {
      healthyUnits += avail
    }
  })

  const chartData = [
    { name: 'Healthy Stock', value: healthyUnits, color: '#059669' },
    { name: 'Reserved Stock', value: reservedUnits, color: '#2563EB' },
    { name: 'Low Stock', value: lowUnits, color: '#D97706' },
    { name: 'Out of Stock', value: outSkus, color: '#DC2626' },
  ]
  const totalMetric = chartData.reduce((s, d) => s + d.value, 0) || 1
  const totalParts = parts.length

  return (
    <Card className="h-full flex flex-col justify-between">
      <CardHeader className="flex flex-row items-start justify-between gap-2 pb-2">
        <div className="flex items-start gap-2.5">
          <div className="rounded-xl bg-[#2563EB]/10 p-2 text-[#2563EB] shrink-0">
            <PackageCheck className="h-4 w-4" />
          </div>
          <div>
            <CardTitle>Inventory Health</CardTitle>
            <CardDescription>Stock distribution by status</CardDescription>
          </div>
        </div>
        <button
          type="button"
          onClick={() => navigate('/inventory')}
          title="Open Spare Parts Inventory"
          className="p-1.5 rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
        >
          <Maximize2 className="h-3.5 w-3.5" />
        </button>
      </CardHeader>

      <CardContent className="pt-2 flex-1 flex flex-col sm:flex-row items-center justify-between gap-4">
        {/* Donut Chart with Center Label */}
        <div className="relative h-52 w-52 shrink-0">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={chartData}
                dataKey="value"
                nameKey="name"
                cx="50%"
                cy="50%"
                innerRadius={56}
                outerRadius={82}
                paddingAngle={3}
                animationDuration={800}
              >
                {chartData.map((entry) => (
                  <Cell key={entry.name} fill={entry.color} stroke="none" />
                ))}
              </Pie>
              <Tooltip />
            </PieChart>
          </ResponsiveContainer>
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
            <span className="text-2xl font-bold text-foreground tabular-nums">
              <AnimatedNumber value={totalParts} />
            </span>
            <span className="text-[11px] text-muted-foreground">Total Parts</span>
          </div>
        </div>

        {/* Right Breakdown Legend */}
        <div className="w-full flex-1 space-y-3 text-xs tabular-nums">
          {SEGMENTS.map((seg, i) => {
            const val = chartData[i].value
            const pct = Math.round((val / totalMetric) * 1000) / 10
            return (
              <div key={seg.key} className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="h-2.5 w-2.5 rounded-full shrink-0" style={{ backgroundColor: seg.color }} />
                  <span className="text-muted-foreground">{seg.label}</span>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <span className="text-muted-foreground">{pct}%</span>
                  <span className="font-bold text-foreground w-10 text-right">{val}</span>
                </div>
              </div>
            )
          })}
        </div>
      </CardContent>
    </Card>
  )
}
