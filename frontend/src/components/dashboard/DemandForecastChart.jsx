import React, { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { BarChart3, Maximize2 } from 'lucide-react'
import {
  ResponsiveContainer, ComposedChart, Area, Line, XAxis, YAxis, CartesianGrid, Tooltip
} from 'recharts'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'

function CustomTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null
  const actual = payload.find((p) => p.dataKey === 'actualDemand')?.value
  const forecast = payload.find((p) => p.dataKey === 'predictedDemand')?.value
  return (
    <div className="rounded-xl bg-[#0B1426] text-white px-3.5 py-2.5 shadow-xl border border-slate-700 text-xs space-y-1">
      <div className="font-semibold text-slate-200">{label}</div>
      {actual != null && (
        <div className="flex items-center gap-2 tabular-nums">
          <span className="h-2 w-2 rounded-full bg-[#2563EB]" />
          <span className="text-slate-300">Actual:</span>
          <strong className="text-white">{actual} units</strong>
        </div>
      )}
      {forecast != null && (
        <div className="flex items-center gap-2 tabular-nums">
          <span className="h-2 w-2 rounded-full bg-[#0D9488]" />
          <span className="text-slate-300">Forecast:</span>
          <strong className="text-emerald-300">{forecast} units</strong>
        </div>
      )}
    </div>
  )
}

export default function DemandForecastChart({ series = [] }) {
  const [horizon, setHorizon] = useState('6m')
  const navigate = useNavigate()

  const visibleSeries = useMemo(() => {
    if (!series.length) return []
    if (horizon === '3m') return series.slice(-6)
    if (horizon === '6m') return series.slice(-9)
    return series
  }, [series, horizon])

  return (
    <Card className="h-full flex flex-col justify-between">
      <CardHeader className="flex flex-row items-start justify-between gap-2 pb-2">
        <div className="flex items-start gap-2.5">
          <div className="rounded-xl bg-[#2563EB]/10 p-2 text-[#2563EB] shrink-0">
            <BarChart3 className="h-4 w-4" />
          </div>
          <div>
            <CardTitle>Demand Forecast</CardTitle>
            <CardDescription>Historical vs. AI Forecasted Demand</CardDescription>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <select
            aria-label="Forecast range"
            value={horizon}
            onChange={(e) => setHorizon(e.target.value)}
            className="h-8 rounded-xl border border-border bg-background px-2.5 text-xs font-medium text-foreground focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
          >
            <option value="3m">Recent 6 Periods</option>
            <option value="6m">Next 6 Months View</option>
            <option value="all">Full History</option>
          </select>
          <button
            type="button"
            onClick={() => navigate('/forecasting')}
            title="Open Demand Forecasting"
            className="p-1.5 rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
          >
            <Maximize2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </CardHeader>

      <CardContent className="pt-1 flex-1 flex flex-col justify-between">
        <div className="h-56 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={visibleSeries} margin={{ top: 10, right: 10, left: -12, bottom: 0 }}>
              <defs>
                <linearGradient id="actualDemandArea" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#2563EB" stopOpacity={0.24} />
                  <stop offset="95%" stopColor="#2563EB" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" opacity={0.18} vertical={false} />
              <XAxis dataKey="period" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip content={<CustomTooltip />} />
              <Area
                type="monotone"
                dataKey="actualDemand"
                stroke="#2563EB"
                strokeWidth={2.5}
                fill="url(#actualDemandArea)"
                dot={{ r: 3.5, fill: '#FFFFFF', stroke: '#2563EB', strokeWidth: 2 }}
                activeDot={{ r: 5 }}
                animationDuration={850}
              />
              <Line
                type="monotone"
                dataKey="predictedDemand"
                stroke="#0D9488"
                strokeWidth={2.5}
                strokeDasharray="5 4"
                dot={{ r: 3.5, fill: '#FFFFFF', stroke: '#0D9488', strokeWidth: 2 }}
                animationDuration={950}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>

        <div className="flex items-center justify-center gap-6 pt-3 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full bg-[#2563EB]" /> Actual Demand
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full bg-[#0D9488]" /> Forecasted Demand (AI)
          </span>
        </div>
      </CardContent>
    </Card>
  )
}
