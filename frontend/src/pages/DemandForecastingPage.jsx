import React, { useEffect, useMemo, useState } from 'react'
import { TrendingUp, Info, CalendarRange, Calculator } from 'lucide-react'
import {
  ResponsiveContainer, LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid,
  Tooltip, Legend, Area, ComposedChart, ReferenceLine
} from 'recharts'
import { forecastApi, sparePartsApi, shortageApi } from '@/services/api'
import { formatCurrency } from '@/lib/utils'
import { PageLoader, ErrorState } from '@/components/ui/state-views'
import { ChartCard } from '@/components/charts/ChartCard'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Select } from '@/components/ui/input'

export default function DemandForecastingPage() {
  const [data, setData] = useState(null)
  const [partsMap, setPartsMap] = useState(new Map())
  const [shortageMap, setShortageMap] = useState(new Map())
  const [selectedPartId, setSelectedPartId] = useState('')
  const [granularity, setGranularity] = useState('MONTHLY')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const load = () => {
    setLoading(true)
    setError(null)
    Promise.all([
      forecastApi.summary(),
      sparePartsApi.list({ size: 200 }),
      shortageApi.summary('ALL'),
    ])
      .then(([res, partsRes, shortRes]) => {
        setData(res)
        const pMap = new Map((partsRes.content || []).map((p) => [String(p.id), p]))
        const sMap = new Map((shortRes.items || []).map((s) => [String(s.partId), s]))
        setPartsMap(pMap)
        setShortageMap(sMap)
        if (res.topHighDemandParts?.length) {
          setSelectedPartId(String(res.topHighDemandParts[0].partId))
        }
      })
      .catch((err) => setError(err.response?.data?.message || err.message))
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    load()
  }, [])

  const selectedPart = useMemo(() => {
    if (!data) return null
    return data.allPartForecasts?.find((p) => String(p.partId) === selectedPartId) || data.topHighDemandParts?.[0]
  }, [data, selectedPartId])

  const partRecord = selectedPart ? partsMap.get(String(selectedPart.partId)) : null
  const shortageRecord = selectedPart ? shortageMap.get(String(selectedPart.partId)) : null

  if (loading) return <PageLoader />
  if (error) return <ErrorState message={error} onRetry={load} />
  if (!data) return null

  const leadTimeDemand = partRecord
    ? Math.round(((selectedPart.nextMonthPredicted / 30) * partRecord.leadTimeDays) * 10) / 10
    : 0
  const reorderPoint = shortageRecord?.reorderPoint ?? partRecord?.reorderPoint ?? 0
  const suggestedOrderQty = shortageRecord?.recommendedReorderQty ?? 0

  return (
    <div className="space-y-6">
      {/* Methodology & Confidence Banner */}
      <Card className="border-[#2563EB]/30 bg-[#2563EB]/5">
        <CardContent className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <Info className="h-5 w-5 text-[#2563EB] shrink-0 mt-0.5" />
            <div className="text-xs space-y-1">
              <div className="font-semibold text-foreground">{data.algorithmSummary}</div>
              <p className="text-muted-foreground">{data.limitations}</p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <CalendarRange className="h-4 w-4 text-[#2563EB]" />
            <Badge className="bg-[#2563EB] text-white border-0">{data.forecastPeriodLabel}</Badge>
          </div>
        </CardContent>
      </Card>

      {/* Part-Level Drilldown with Reorder Point Line & Suggested Qty Explanation */}
      {selectedPart && (
        <Card>
          <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <CardTitle className="text-base">Part Demand Forecast &amp; Reorder Point Analysis</CardTitle>
              <CardDescription>{selectedPart.limitations}</CardDescription>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Select value={selectedPartId} onChange={(e) => setSelectedPartId(e.target.value)} aria-label="Select spare part">
                {data.allPartForecasts?.map((p) => (
                  <option key={p.partId} value={p.partId}>{p.partCode} — {p.partName}</option>
                ))}
              </Select>
              <Select value={granularity} onChange={(e) => setGranularity(e.target.value)} aria-label="Select forecast granularity">
                <option value="MONTHLY">Monthly</option>
                <option value="WEEKLY">Weekly</option>
                <option value="DAILY">Daily (Rate-Derived)</option>
              </Select>
            </div>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-xs">
              <div className="rounded-xl border p-3">
                <span className="text-muted-foreground">Available Stock</span>
                <div className="text-lg font-bold tabular-nums mt-0.5">{selectedPart.availableStock}</div>
              </div>
              <div className="rounded-xl border p-3">
                <span className="text-muted-foreground">
                  {granularity === 'DAILY' ? 'Daily Est.' : granularity === 'WEEKLY' ? 'Weekly Est.' : 'Next Month Pred.'}
                </span>
                <div className="text-lg font-bold text-[#2563EB] tabular-nums mt-0.5">
                  {granularity === 'DAILY' ? selectedPart.dailyEstimate : granularity === 'WEEKLY' ? selectedPart.weeklyEstimate : selectedPart.nextMonthPredicted}
                </div>
              </div>
              <div className="rounded-xl border p-3">
                <span className="text-muted-foreground">Next 3 Months</span>
                <div className="text-lg font-bold tabular-nums mt-0.5">{selectedPart.next3MonthsPredicted}</div>
              </div>
              <div className="rounded-xl border p-3">
                <span className="text-muted-foreground">Trend</span>
                <div className="mt-1"><Badge status={selectedPart.trendDirection === 'INCREASING' ? 'HIGH' : 'LOW'}>{selectedPart.trendDirection}</Badge></div>
              </div>
              <div className="rounded-xl border p-3">
                <span className="text-muted-foreground">Backtest MAPE</span>
                <div className="text-lg font-bold tabular-nums mt-0.5">{selectedPart.mapePercent}%</div>
              </div>
              <div className="rounded-xl border p-3">
                <span className="text-muted-foreground">Confidence</span>
                <div className="mt-1">
                  <Badge status={selectedPart.confidenceLevel === 'HIGH' ? 'HEALTHY' : selectedPart.confidenceLevel === 'MEDIUM' ? 'MEDIUM' : 'WARNING'}>
                    {selectedPart.confidenceLevel}
                  </Badge>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
              {/* Actual vs Forecast Line Chart with Reorder Point ReferenceLine */}
              <div className="lg:col-span-2 h-72 rounded-xl border border-border p-3 bg-background/40">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart key={`${selectedPart.partId}-${granularity}`} data={selectedPart.series}>
                    <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                    <XAxis dataKey="period" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Legend />
                    {reorderPoint > 0 && (
                      <ReferenceLine
                        y={reorderPoint}
                        stroke="#DC2626"
                        strokeDasharray="4 4"
                        label={{ value: `ROP: ${reorderPoint}`, position: 'insideTopRight', fill: '#DC2626', fontSize: 11 }}
                      />
                    )}
                    <Line type="monotone" dataKey="actualDemand" name="Historical Monthly Actual" stroke="#2563EB" strokeWidth={2.5} dot={{ r: 3 }} animationDuration={900} />
                    <Line type="monotone" dataKey="predictedDemand" name="Holt's Predicted" stroke="#D97706" strokeWidth={2.5} strokeDasharray="5 4" dot={{ r: 3 }} animationDuration={1000} />
                  </LineChart>
                </ResponsiveContainer>
              </div>

              {/* Suggested Quantity Explanation Panel */}
              <div className="rounded-xl border border-border bg-muted/35 p-4 flex flex-col justify-between space-y-3 text-xs">
                <div className="space-y-2.5">
                  <div className="flex items-center gap-2 font-semibold text-sm text-foreground">
                    <Calculator className="h-4 w-4 text-[#0D9488]" />
                    Suggested Reorder Calculation
                  </div>
                  <p className="text-muted-foreground leading-relaxed">
                    Transparent sizing using current PostgreSQL stock, safety buffer, lead time, and Holt&apos;s predicted demand:
                  </p>
                  <div className="space-y-1.5 tabular-nums pt-1">
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Available stock (current - reserved):</span>
                      <span className="font-semibold">{selectedPart.availableStock} units</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Lead-time demand ({partRecord?.leadTimeDays ?? 0}d):</span>
                      <span className="font-semibold">{leadTimeDemand} units</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Safety stock + Min stock:</span>
                      <span className="font-semibold">{partRecord?.safetyStock ?? 0} / {partRecord?.minimumStock ?? 0}</span>
                    </div>
                    <div className="flex justify-between border-t border-border pt-1.5">
                      <span className="text-muted-foreground">Computed Reorder Point (ROP):</span>
                      <span className="font-bold text-[#DC2626]">{reorderPoint} units</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Target 2-month + safety coverage:</span>
                      <span className="font-semibold">{Math.max((partRecord?.minimumStock ?? 0) * 2, Math.ceil(selectedPart.nextMonthPredicted * 2 + (partRecord?.safetyStock ?? 0)))} units</span>
                    </div>
                  </div>
                </div>

                <div className="rounded-xl bg-card border border-border p-3 space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground font-medium">Suggested Order Qty</span>
                    <span className="text-base font-bold text-[#2563EB] tabular-nums">
                      {suggestedOrderQty > 0 ? `${suggestedOrderQty} units` : '0 (Sufficient)'}
                    </span>
                  </div>
                  {suggestedOrderQty > 0 && partRecord && (
                    <div className="text-[11px] text-muted-foreground text-right tabular-nums">
                      Est. PO Value: {formatCurrency(suggestedOrderQty * Number(partRecord.unitCost))}
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div className="rounded-xl bg-muted/50 p-3.5 text-xs flex items-center gap-2.5">
              <TrendingUp className="h-4 w-4 text-[#2563EB] shrink-0" />
              <span>{selectedPart.recommendation}</span>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Aggregate Historical vs Predicted + Category Demand */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <ChartCard
          title="Aggregate Historical vs Predicted Demand"
          description="Monthly total units consumed with 3-month Holt's forecast & confidence band"
        >
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={data.aggregateMonthlySeries}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                <XAxis dataKey="period" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend />
                <Area type="monotone" dataKey="upperBound" name="Upper Band" stroke="none" fill="#D97706" fillOpacity={0.12} animationDuration={700} />
                <Line type="monotone" dataKey="actualDemand" name="Actual Demand" stroke="#2563EB" strokeWidth={2.5} dot={{ r: 3 }} animationDuration={850} />
                <Line type="monotone" dataKey="predictedDemand" name="Predicted Demand" stroke="#D97706" strokeWidth={2.5} strokeDasharray="5 4" animationDuration={950} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>

        <ChartCard title="Category-Wise Predicted Monthly Demand" description="Next-month forecasted unit consumption by spare part category">
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.categoryDemandDistribution} layout="vertical" margin={{ left: 25 }}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                <XAxis type="number" tick={{ fontSize: 11 }} />
                <YAxis dataKey="category" type="category" width={140} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="predictedMonthlyDemand" name="Predicted Units/Mo" fill="#0D9488" radius={[0, 6, 6, 0]} animationDuration={750} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>
      </div>

      {/* Top 10 High-Demand Parts & Increasing Demand Alerts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <ChartCard title="Top 10 High-Demand Spare Parts" description="Ranked by predicted next-month unit requirement">
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.topHighDemandParts}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                <XAxis dataKey="partCode" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend />
                <Bar dataKey="nextMonthPredicted" name="Next Month Forecast" fill="#2563EB" radius={[4, 4, 0, 0]} animationDuration={750} />
                <Bar dataKey="availableStock" name="Available Stock" fill="#059669" radius={[4, 4, 0, 0]} animationDuration={750} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>

        <Card>
          <CardHeader>
            <CardTitle>Increasing Demand &amp; Seasonality Insights</CardTitle>
            <CardDescription>Parts showing positive OLS consumption slope or seasonal peaks</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2.5 max-h-72 overflow-y-auto">
            {data.increasingTrendParts?.map((p) => (
              <div
                key={p.partId}
                onClick={() => setSelectedPartId(String(p.partId))}
                className="rounded-xl border border-border p-3 text-xs space-y-1 cursor-pointer hover:border-[#2563EB]/40 transition-colors"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold">{p.partName} ({p.partCode})</span>
                  <div className="flex gap-1.5">
                    {p.seasonalFluctuationDetected && <Badge status="MEDIUM">Seasonal</Badge>}
                    <Badge status="HIGH">+{p.trendSlopePerMonth}/mo</Badge>
                  </div>
                </div>
                <p className="text-muted-foreground">{p.recommendation}</p>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
