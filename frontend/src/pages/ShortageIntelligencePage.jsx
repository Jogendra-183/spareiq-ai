import React, { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AlertTriangle, ShieldAlert, Clock, ShoppingCart, ExternalLink } from 'lucide-react'
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend } from 'recharts'
import { shortageApi } from '@/services/api'
import { formatCurrency, cleanPoLabel } from '@/lib/utils'
import { KpiCard, ChartCard } from '@/components/charts/ChartCard'
import { SlideOverDrawer } from '@/components/ui/motion'
import { PageLoader, ErrorState } from '@/components/ui/state-views'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Select } from '@/components/ui/input'

export default function ShortageIntelligencePage() {
  const [data, setData] = useState(null)
  const [riskFilter, setRiskFilter] = useState('ALL')
  const [selectedItem, setSelectedItem] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const navigate = useNavigate()

  const load = () => {
    setLoading(true)
    shortageApi
      .summary(riskFilter)
      .then(setData)
      .catch((err) => setError(err.response?.data?.message || err.message))
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    load()
  }, [riskFilter])

  if (loading) return <PageLoader />
  if (error) return <ErrorState message={error} onRetry={load} />
  if (!data) return null

  const atRiskChart = data.items.filter((i) => i.stockoutRisk !== 'LOW').slice(0, 8)

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <KpiCard title="Critical Risk Parts" value={Number(data.criticalCount)} subtitle="Immediate replenishment" icon={ShieldAlert} tone="red" onClick={() => setRiskFilter('CRITICAL')} />
        <KpiCard title="High Risk Parts" value={Number(data.highCount)} subtitle="Below ROP / demand" icon={AlertTriangle} tone="orange" onClick={() => setRiskFilter('HIGH')} />
        <KpiCard title="Medium Risk Parts" value={Number(data.mediumCount)} subtitle="Approaching reorder point" icon={Clock} tone="blue" onClick={() => setRiskFilter('MEDIUM')} />
        <KpiCard title="Low Risk Parts" value={Number(data.lowCount)} subtitle="Healthy stock buffer" icon={ShoppingCart} tone="green" onClick={() => setRiskFilter('LOW')} />
        <KpiCard title="Est. Replenishment Cost" value={Number(data.totalReplenishmentCost)} valueType="currency" subtitle="Critical + High items" icon={ShoppingCart} tone="teal" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <ChartCard title="Stockout Risk Distribution" description="Parts segmented by lead-time & demand risk tier">
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.riskDistribution}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                <XAxis dataKey="risk" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="count" name="Parts" fill="#DC2626" radius={[6, 6, 0, 0]} animationDuration={750} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>

        <ChartCard title="Available Stock vs Reorder Point (At-Risk Parts)" description="Comparing unreserved stock against computed lead-time ROP">
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={atRiskChart}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                <XAxis dataKey="partCode" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend />
                <Bar dataKey="availableStock" name="Available Stock" fill="#2563EB" radius={[4, 4, 0, 0]} animationDuration={750} />
                <Bar dataKey="reorderPoint" name="Reorder Point" fill="#D97706" radius={[4, 4, 0, 0]} animationDuration={750} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-4">
          <div>
            <CardTitle>Shortage &amp; Replenishment Intelligence</CardTitle>
            <CardDescription>Click any row for replenishment breakdown. Factoring available stock, predicted demand &amp; lead time.</CardDescription>
          </div>
          <Select value={riskFilter} onChange={(e) => setRiskFilter(e.target.value)}>
            <option value="ALL">All Risks</option>
            <option value="CRITICAL">Critical Only</option>
            <option value="HIGH">High Only</option>
            <option value="MEDIUM">Medium Only</option>
            <option value="LOW">Low Only</option>
          </Select>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto rounded-xl border border-border">
            <table className="w-full text-xs">
              <thead className="bg-muted/60 text-muted-foreground uppercase text-[10px]">
                <tr>
                  <th className="p-3 text-left">Part</th>
                  <th className="p-3 text-right">Available</th>
                  <th className="p-3 text-right">Reserved</th>
                  <th className="p-3 text-right">ROP</th>
                  <th className="p-3 text-right">Pred. Demand</th>
                  <th className="p-3 text-right">Lead Time</th>
                  <th className="p-3 text-right">Days Supply</th>
                  <th className="p-3 text-center">Risk</th>
                  <th className="p-3 text-right">Rec. Reorder</th>
                  <th className="p-3 text-left">PO Status</th>
                  <th className="p-3 text-left">Actionable Recommendation</th>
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
                      <div className="text-[11px] font-mono text-muted-foreground">{item.partCode} • {item.supplierName}</div>
                    </td>
                    <td className="p-3 text-right font-bold">{item.availableStock}</td>
                    <td className="p-3 text-right text-muted-foreground">{item.reservedStock}</td>
                    <td className="p-3 text-right">{item.reorderPoint}</td>
                    <td className="p-3 text-right">{item.predictedMonthlyDemand}/mo</td>
                    <td className="p-3 text-right">{item.leadTimeDays}d</td>
                    <td className="p-3 text-right">{item.daysOfSupply >= 999 ? '∞' : `${item.daysOfSupply}d`}</td>
                    <td className="p-3 text-center"><Badge status={item.stockoutRisk}>{item.stockoutRisk}</Badge></td>
                    <td className="p-3 text-right font-semibold text-[#2563EB]">
                      {item.recommendedReorderQty > 0 ? `${item.recommendedReorderQty} (${formatCurrency(item.estimatedReorderCost)})` : '-'}
                    </td>
                    <td className="p-3 font-mono text-[11px]">{cleanPoLabel(item.openPoStatus)}</td>
                    <td className="p-3 max-w-xs text-muted-foreground">{item.recommendation}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Active Replenishment Purchase Orders ({data.openPurchaseOrders.length})</CardTitle>
          <CardDescription>Open, in-transit, and delayed POs tracked against promised delivery dates</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto rounded-xl border border-border">
            <table className="w-full text-xs">
              <thead className="bg-muted/60 text-muted-foreground uppercase text-[10px]">
                <tr>
                  <th className="p-3 text-left">PO Number</th>
                  <th className="p-3 text-left">Supplier</th>
                  <th className="p-3 text-left">Part</th>
                  <th className="p-3 text-right">Ordered Qty</th>
                  <th className="p-3 text-left">Promised Date</th>
                  <th className="p-3 text-right">Delay</th>
                  <th className="p-3 text-center">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border tabular-nums">
                {data.openPurchaseOrders.map((po) => (
                  <tr key={po.id}>
                    <td className="p-3 font-mono font-semibold">{cleanPoLabel(po.poNumber)}</td>
                    <td className="p-3">{po.supplierName}</td>
                    <td className="p-3">{po.partCode} — {po.partName}</td>
                    <td className="p-3 text-right">{po.orderedQuantity}</td>
                    <td className="p-3">{po.promisedDeliveryDate}</td>
                    <td className="p-3 text-right">{po.delayDays != null && po.delayDays > 0 ? `${po.delayDays}d` : '-'}</td>
                    <td className="p-3 text-center"><Badge status={po.status}>{po.status}</Badge></td>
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
        subtitle={selectedItem ? `Supplier: ${selectedItem.supplierName} • Machine: ${selectedItem.compatibleMachine || 'General'}` : ''}
      >
        {selectedItem && (
          <div className="space-y-4 text-xs">
            <div className="flex gap-2">
              <Badge status={selectedItem.stockoutRisk}>{selectedItem.stockoutRisk} RISK</Badge>
              <Badge status={selectedItem.criticality}>{selectedItem.criticality}</Badge>
            </div>
            <div className="grid grid-cols-2 gap-3 tabular-nums">
              <div className="rounded-xl border p-3"><span className="text-muted-foreground">Available Stock</span><div className="text-lg font-bold">{selectedItem.availableStock}</div></div>
              <div className="rounded-xl border p-3"><span className="text-muted-foreground">Reorder Point</span><div className="text-lg font-bold">{selectedItem.reorderPoint}</div></div>
              <div className="rounded-xl border p-3"><span className="text-muted-foreground">Predicted Demand</span><div className="text-lg font-bold">{selectedItem.predictedMonthlyDemand}/mo</div></div>
              <div className="rounded-xl border p-3"><span className="text-muted-foreground">Days of Supply</span><div className="text-lg font-bold">{selectedItem.daysOfSupply >= 999 ? '∞' : `${selectedItem.daysOfSupply} days`}</div></div>
              <div className="rounded-xl border p-3"><span className="text-muted-foreground">Recommended Order</span><div className="text-lg font-bold text-[#2563EB]">{selectedItem.recommendedReorderQty} units</div></div>
              <div className="rounded-xl border p-3"><span className="text-muted-foreground">Est. Reorder Cost</span><div className="text-lg font-bold text-[#0D9488]">{formatCurrency(selectedItem.estimatedReorderCost)}</div></div>
            </div>
            <div className="rounded-xl bg-muted/60 p-4 space-y-1.5">
              <div><span className="text-muted-foreground">Open PO Status: </span><strong className="font-mono">{cleanPoLabel(selectedItem.openPoStatus)}</strong></div>
              <p className="text-muted-foreground leading-relaxed pt-1">{selectedItem.recommendation}</p>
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
