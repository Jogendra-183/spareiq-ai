import React, { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Layers, DollarSign, PiggyBank, ArchiveX, Info, ExternalLink } from 'lucide-react'
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend } from 'recharts'
import { overstockApi } from '@/services/api'
import { formatCurrency } from '@/lib/utils'
import { KpiCard, ChartCard } from '@/components/charts/ChartCard'
import { SlideOverDrawer } from '@/components/ui/motion'
import { PageLoader, ErrorState } from '@/components/ui/state-views'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'

export default function OverstockAnalysisPage() {
  const [data, setData] = useState(null)
  const [selectedItem, setSelectedItem] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const navigate = useNavigate()

  const load = () => {
    setLoading(true)
    overstockApi
      .summary()
      .then(setData)
      .catch((err) => setError(err.response?.data?.message || err.message))
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    load()
  }, [])

  if (loading) return <PageLoader />
  if (error) return <ErrorState message={error} onRetry={load} />
  if (!data) return null

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <KpiCard title="Total Excess Inventory Value" value={Number(data.totalExcessInventoryValue)} valueType="currency" subtitle={`${data.totalExcessUnits} excess units`} icon={DollarSign} tone="orange" />
        <KpiCard title="Potential Cost Savings" value={Number(data.potentialAnnualSavings)} valueType="currency" subtitle="20% annual carrying cost" icon={PiggyBank} tone="green" />
        <KpiCard title="Slow-Moving Parts" value={Number(data.slowMovingCount)} subtitle=">6 months of supply" icon={Layers} tone="blue" />
        <KpiCard title="Non-Moving / Dead Stock" value={Number(data.nonMovingDeadStockCount)} subtitle="Zero recent demand" icon={ArchiveX} tone="red" />
        <KpiCard title="Avg Inventory Turnover" value={Number(data.averageInventoryTurnover)} decimals={2} suffix="x" subtitle="Annualized turns" icon={Layers} tone="teal" />
      </div>

      <Card className="border-[#D97706]/30 bg-[#D97706]/5">
        <CardContent className="p-4 flex items-start gap-3 text-xs">
          <Info className="h-4 w-4 text-[#D97706] shrink-0 mt-0.5" />
          <span className="text-muted-foreground leading-relaxed">{data.businessRulesExplanation}</span>
        </CardContent>
      </Card>

      <ChartCard title="Excess Inventory Value vs Total Holding Value" description="Capital tied up in slow-moving, dead, and excess spare parts ($)">
        <div className="h-72">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data.items}>
              <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
              <XAxis dataKey="partCode" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip formatter={(v) => formatCurrency(v)} />
              <Legend />
              <Bar dataKey="totalHoldingValue" name="Total Holding Value" fill="#94A3B8" radius={[4, 4, 0, 0]} animationDuration={750} />
              <Bar dataKey="excessInventoryValue" name="Excess Value" fill="#D97706" radius={[4, 4, 0, 0]} animationDuration={750} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </ChartCard>

      <Card>
        <CardHeader>
          <CardTitle>Overstock, Slow-Moving &amp; Dead Stock Breakdown ({data.items.length})</CardTitle>
          <CardDescription>Click any row to inspect holding cost &amp; procurement freeze details</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto rounded-xl border border-border">
            <table className="w-full text-xs">
              <thead className="bg-muted/60 text-muted-foreground uppercase text-[10px]">
                <tr>
                  <th className="p-3 text-left">Part</th>
                  <th className="p-3 text-right">Available</th>
                  <th className="p-3 text-right">Avg Mo. Demand</th>
                  <th className="p-3 text-right">Months Supply</th>
                  <th className="p-3 text-right">Excess Qty</th>
                  <th className="p-3 text-right">Excess Value</th>
                  <th className="p-3 text-right">Turnover</th>
                  <th className="p-3 text-center">Classification</th>
                  <th className="p-3 text-left">Recommendation</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border tabular-nums">
                {data.items.map((item) => (
                  <tr
                    key={item.partId}
                    onClick={() => setSelectedItem(item)}
                    className="hover:bg-muted/45 cursor-pointer transition-colors"
                  >
                    <td className="p-3">
                      <div className="font-semibold">{item.partName}</div>
                      <div className="text-[11px] font-mono text-muted-foreground">{item.partCode} • {item.category}</div>
                    </td>
                    <td className="p-3 text-right font-semibold">{item.availableStock}</td>
                    <td className="p-3 text-right">{item.avgMonthlyConsumption}</td>
                    <td className="p-3 text-right">{item.monthsOfSupply >= 999 ? '∞' : `${item.monthsOfSupply}m`}</td>
                    <td className="p-3 text-right font-bold text-[#D97706]">{item.excessQuantity}</td>
                    <td className="p-3 text-right font-semibold">{formatCurrency(item.excessInventoryValue)}</td>
                    <td className="p-3 text-right">{item.annualizedTurnover}x</td>
                    <td className="p-3 text-center"><Badge status={item.classification}>{item.classification.replaceAll('_', ' ')}</Badge></td>
                    <td className="p-3 max-w-xs text-muted-foreground">{item.recommendation}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      <SlideOverDrawer
        open={Boolean(selectedItem)}
        onClose={() => setSelectedItem(null)}
        title={selectedItem ? `${selectedItem.partName} (${selectedItem.partCode})` : ''}
        subtitle={selectedItem ? `${selectedItem.category} • Last Consumption: ${selectedItem.lastConsumptionDate}` : ''}
      >
        {selectedItem && (
          <div className="space-y-4 text-xs">
            <Badge status={selectedItem.classification}>{selectedItem.classification.replaceAll('_', ' ')}</Badge>
            <div className="grid grid-cols-2 gap-3 tabular-nums">
              <div className="rounded-xl border p-3"><span className="text-muted-foreground">Available Stock</span><div className="text-lg font-bold">{selectedItem.availableStock}</div></div>
              <div className="rounded-xl border p-3"><span className="text-muted-foreground">Excess Units</span><div className="text-lg font-bold text-[#D97706]">{selectedItem.excessQuantity}</div></div>
              <div className="rounded-xl border p-3"><span className="text-muted-foreground">Total Holding Value</span><div className="text-lg font-bold">{formatCurrency(selectedItem.totalHoldingValue)}</div></div>
              <div className="rounded-xl border p-3"><span className="text-muted-foreground">Excess Holding Value</span><div className="text-lg font-bold text-[#D97706]">{formatCurrency(selectedItem.excessInventoryValue)}</div></div>
              <div className="rounded-xl border p-3"><span className="text-muted-foreground">Est. 20% Annual Savings</span><div className="text-lg font-bold text-[#059669]">{formatCurrency(selectedItem.estimatedAnnualSavings)}</div></div>
              <div className="rounded-xl border p-3"><span className="text-muted-foreground">Annual Turnover</span><div className="text-lg font-bold">{selectedItem.annualizedTurnover}x</div></div>
            </div>
            <div className="rounded-xl bg-muted/60 p-4 text-muted-foreground leading-relaxed">
              {selectedItem.recommendation}
            </div>
            <div className="flex justify-end pt-2">
              <Button size="sm" onClick={() => navigate(`/inventory/${selectedItem.partId}`)}>
                View Part Profile <ExternalLink className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>
        )}
      </SlideOverDrawer>
    </div>
  )
}
