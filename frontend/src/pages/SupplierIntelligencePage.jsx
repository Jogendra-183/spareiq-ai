import React, { useEffect, useState } from 'react'
import { Truck, Clock, AlertTriangle, CheckCircle2, Info, Mail, Phone, MapPin } from 'lucide-react'
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend } from 'recharts'
import { supplierApi } from '@/services/api'
import { cleanPoLabel } from '@/lib/utils'
import { KpiCard, ChartCard } from '@/components/charts/ChartCard'
import { SlideOverDrawer } from '@/components/ui/motion'
import { PageLoader, ErrorState } from '@/components/ui/state-views'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'

export default function SupplierIntelligencePage() {
  const [data, setData] = useState(null)
  const [selectedSupplier, setSelectedSupplier] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const load = () => {
    setLoading(true)
    supplierApi
      .performance()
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

  const maxLeadTime = Math.max(1, ...data.suppliers.map((s) => s.estimatedLeadTimeDays || 1))
  const supplierDelayedPos = selectedSupplier
    ? data.delayedPurchaseOrders.filter((po) => po.supplierCode === selectedSupplier.supplierCode)
    : []

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard title="Active Suppliers" value={Number(data.totalSuppliers)} subtitle="Qualified industrial vendors" icon={Truck} tone="blue" />
        <KpiCard title="Suppliers with Delays" value={Number(data.delayedSuppliersCount)} subtitle="Recorded PO delays / <80% OTIF" icon={AlertTriangle} tone="red" />
        <KpiCard title="Avg Estimated Lead Time" value={Number(data.averageEstimatedLeadTimeDays)} decimals={1} suffix="d" subtitle="Catalog / contract baseline" icon={Clock} tone="orange" />
        <KpiCard
          title="Avg Recorded On-Time Rate"
          value={data.averageRecordedOnTimeRate != null ? Number(data.averageRecordedOnTimeRate) : 'N/A'}
          decimals={1}
          suffix="%"
          subtitle="Measured from PO dates"
          icon={CheckCircle2}
          tone="teal"
        />
      </div>

      <Card className="border-[#2563EB]/30 bg-[#2563EB]/5">
        <CardContent className="p-4 flex items-start gap-3 text-xs">
          <Info className="h-4 w-4 text-[#2563EB] shrink-0 mt-0.5" />
          <span className="text-muted-foreground leading-relaxed">{data.dataBasisNote}</span>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <ChartCard title="Estimated Lead Time Comparison (Days)" description="Catalog lead time per supplier">
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.suppliers}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                <XAxis dataKey="supplierCode" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="estimatedLeadTimeDays" name="Est. Lead Time (Days)" fill="#2563EB" radius={[6, 6, 0, 0]} animationDuration={750} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>

        <ChartCard title="Recorded On-Time Delivery (%) &amp; Quality Rating" description="Strictly based on Purchase Orders with promised vs actual dates">
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.suppliers}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                <XAxis dataKey="supplierCode" tick={{ fontSize: 11 }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend />
                <Bar dataKey="recordedOnTimeDeliveryRate" name="Recorded On-Time %" fill="#0D9488" radius={[4, 4, 0, 0]} animationDuration={750} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>
      </div>

      {/* Delayed Purchase Orders Highlights */}
      {data.delayedPurchaseOrders?.length > 0 && (
        <Card className="border-[#DC2626]/25">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-[#DC2626]">
              <AlertTriangle className="h-4 w-4" /> Delayed Purchase Order Highlights ({data.delayedPurchaseOrders.length})
            </CardTitle>
            <CardDescription>Classified strictly from promised vs actual/current delivery dates</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {data.delayedPurchaseOrders.map((po) => (
                <div key={`${po.id}-${po.partCode}`} className="rounded-xl border border-[#DC2626]/25 bg-[#DC2626]/5 p-3.5 text-xs space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-bold text-foreground">{cleanPoLabel(po.poNumber)}</span>
                    <Badge status="CRITICAL">+{po.delayDays} days late</Badge>
                  </div>
                  <div className="font-semibold text-foreground">{po.supplierName}</div>
                  <div className="text-muted-foreground">{po.partCode} — {po.partName} (Qty: {po.orderedQuantity})</div>
                  <div className="text-[11px] text-muted-foreground">
                    Promised: {po.promisedDeliveryDate} • Actual: {po.actualDeliveryDate || 'Pending'}
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Supplier Scorecard Table */}
      <Card>
        <CardHeader>
          <CardTitle>Supplier Performance Scorecard</CardTitle>
          <CardDescription>Click any supplier row to open the Supplier Detail Drawer</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto rounded-xl border border-border">
            <table className="w-full text-xs">
              <thead className="bg-muted/60 text-muted-foreground uppercase text-[10px]">
                <tr>
                  <th className="p-3 text-left">Supplier</th>
                  <th className="p-3 text-left">Est. Lead Time Bar</th>
                  <th className="p-3 text-right">Recorded On-Time %</th>
                  <th className="p-3 text-right">Delayed POs</th>
                  <th className="p-3 text-right">Quality</th>
                  <th className="p-3 text-left">Terms</th>
                  <th className="p-3 text-right">Critical Parts</th>
                  <th className="p-3 text-center">Performance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border tabular-nums">
                {data.suppliers.map((s) => (
                  <tr
                    key={s.id}
                    onClick={() => setSelectedSupplier(s)}
                    className="hover:bg-muted/45 cursor-pointer transition-colors"
                  >
                    <td className="p-3">
                      <div className="font-semibold flex items-center gap-1.5">
                        {s.supplierName}
                        {s.preferredSupplier && <Badge status="HEALTHY">Preferred</Badge>}
                      </div>
                      <div className="text-[11px] font-mono text-muted-foreground">{s.supplierCode} • {s.location}</div>
                    </td>
                    <td className="p-3 min-w-[150px]">
                      <div className="flex items-center gap-2">
                        <div className="flex-1 h-2 rounded-full bg-muted overflow-hidden">
                          <div
                            className={`h-full rounded-full ${s.estimatedLeadTimeDays >= 18 ? 'bg-[#D97706]' : 'bg-[#2563EB]'}`}
                            style={{ width: `${(s.estimatedLeadTimeDays / maxLeadTime) * 100}%` }}
                          />
                        </div>
                        <span className="font-semibold w-8 text-right">{s.estimatedLeadTimeDays}d</span>
                      </div>
                    </td>
                    <td className="p-3 text-right font-semibold">
                      {s.recordedOnTimeDeliveryRate != null ? `${s.recordedOnTimeDeliveryRate}%` : 'No PO Data'}
                    </td>
                    <td className="p-3 text-right">{s.delayedPoCount} / {s.totalRecordedPos}</td>
                    <td className="p-3 text-right">{s.qualityRating} / 5.0</td>
                    <td className="p-3">{s.paymentTerms}</td>
                    <td className="p-3 text-right">
                      {s.criticalPartsImpacted > 0 ? <Badge status="CRITICAL">{s.criticalPartsImpacted} at risk</Badge> : '0'}
                    </td>
                    <td className="p-3 text-center"><Badge status={s.performanceLabel}>{s.performanceLabel.replaceAll('_', ' ')}</Badge></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Alternative Suppliers by Category */}
      <Card>
        <CardHeader>
          <CardTitle>Supplier Options by Part Category</CardTitle>
          <CardDescription>Alternative vendor visibility for sourcing diversification</CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
          {Object.entries(data.alternativeSuppliersByCategory || {}).map(([cat, list]) => (
            <div key={cat} className="rounded-xl border border-border p-3.5 flex flex-col gap-2">
              <span className="font-semibold text-foreground">{cat}</span>
              <div className="flex flex-wrap gap-1.5">
                {list.map((s) => (
                  <span key={s} className="rounded-lg bg-muted px-2.5 py-1 text-[11px]">{s}</span>
                ))}
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      {/* Supplier Detail Drawer */}
      <SlideOverDrawer
        open={Boolean(selectedSupplier)}
        onClose={() => setSelectedSupplier(null)}
        title={selectedSupplier ? `${selectedSupplier.supplierName} (${selectedSupplier.supplierCode})` : ''}
        subtitle={selectedSupplier ? `${selectedSupplier.location} • Payment Terms: ${selectedSupplier.paymentTerms}` : ''}
      >
        {selectedSupplier && (
          <div className="space-y-5 text-xs">
            <div className="flex flex-wrap gap-2">
              <Badge status={selectedSupplier.performanceLabel}>{selectedSupplier.performanceLabel.replaceAll('_', ' ')}</Badge>
              {selectedSupplier.preferredSupplier && <Badge status="HEALTHY">Preferred Supplier</Badge>}
            </div>

            <div className="grid grid-cols-2 gap-3 tabular-nums">
              <div className="rounded-xl border p-3"><span className="text-muted-foreground">Est. Lead Time</span><div className="text-lg font-bold">{selectedSupplier.estimatedLeadTimeDays} days</div></div>
              <div className="rounded-xl border p-3"><span className="text-muted-foreground">Recorded On-Time</span><div className="text-lg font-bold text-[#0D9488]">{selectedSupplier.recordedOnTimeDeliveryRate != null ? `${selectedSupplier.recordedOnTimeDeliveryRate}%` : 'No POs'}</div></div>
              <div className="rounded-xl border p-3"><span className="text-muted-foreground">Quality Rating</span><div className="text-lg font-bold">{selectedSupplier.qualityRating} / 5.0</div></div>
              <div className="rounded-xl border p-3"><span className="text-muted-foreground">Delayed POs</span><div className="text-lg font-bold text-[#DC2626]">{selectedSupplier.delayedPoCount} / {selectedSupplier.totalRecordedPos}</div></div>
            </div>

            <div className="rounded-xl bg-muted/60 p-4 space-y-2">
              <div className="font-semibold text-foreground">Contact Information</div>
              <div className="flex items-center gap-2 text-muted-foreground"><MapPin className="h-3.5 w-3.5" /> {selectedSupplier.location}</div>
              <div className="flex items-center gap-2 text-muted-foreground"><Mail className="h-3.5 w-3.5" /> {selectedSupplier.contactName} — {selectedSupplier.contactEmail}</div>
              <div className="flex items-center gap-2 text-muted-foreground"><Phone className="h-3.5 w-3.5" /> {selectedSupplier.contactPhone}</div>
            </div>

            <div>
              <div className="font-semibold mb-2">Supplied Spare Parts ({selectedSupplier.suppliedPartCodes?.length || 0})</div>
              <div className="flex flex-wrap gap-1.5">
                {selectedSupplier.suppliedPartCodes?.map((code) => (
                  <Badge key={code} className="font-mono">{code}</Badge>
                ))}
              </div>
            </div>

            {supplierDelayedPos.length > 0 && (
              <div>
                <div className="font-semibold text-[#DC2626] mb-2">Delayed POs for this Supplier</div>
                <div className="space-y-2">
                  {supplierDelayedPos.map((po) => (
                    <div key={`${po.id}-${po.partCode}`} className="rounded-xl border border-[#DC2626]/25 p-3 flex justify-between items-center">
                      <div>
                        <div className="font-mono font-semibold">{cleanPoLabel(po.poNumber)} • {po.partCode}</div>
                        <div className="text-muted-foreground">Promised: {po.promisedDeliveryDate}</div>
                      </div>
                      <Badge status="CRITICAL">+{po.delayDays}d</Badge>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </SlideOverDrawer>
    </div>
  )
}
