import React, { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { ArrowLeft, Cpu, Truck, Wrench, ArrowLeftRight } from 'lucide-react'
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend } from 'recharts'
import { sparePartsApi } from '@/services/api'
import { formatCurrency } from '@/lib/utils'
import { PageLoader, ErrorState } from '@/components/ui/state-views'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'

export default function SparePartDetailPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [detail, setDetail] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  useEffect(() => {
    setLoading(true)
    sparePartsApi
      .getOne(id)
      .then(setDetail)
      .catch((err) => setError(err.response?.data?.message || err.message))
      .finally(() => setLoading(false))
  }, [id])

  if (loading) return <PageLoader />
  if (error) return <ErrorState message={error} />
  if (!detail) return null

  const { part, supplier, compatibleAsset, transactions, workOrders, forecast } = detail

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Button variant="outline" size="sm" onClick={() => navigate('/inventory')}>
            <ArrowLeft className="h-4 w-4" /> Back to Inventory
          </Button>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-xl font-bold">{part.partName}</h2>
              <Badge status={part.criticality}>{part.criticality}</Badge>
              <Badge status={part.stockoutRisk}>Risk: {part.stockoutRisk}</Badge>
            </div>
            <p className="text-xs text-muted-foreground font-mono mt-0.5">
              {part.partCode} • {part.partNumber} • {part.category} • {part.manufacturer} • Location: {part.storageLocation || 'Main Store'}
            </p>
          </div>
        </div>
      </div>

      {/* Stock Metrics */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-4">
        <Card><CardContent className="p-4"><p className="text-xs text-muted-foreground">Current Stock</p><p className="text-2xl font-bold tabular-nums">{part.currentStock}</p></CardContent></Card>
        <Card><CardContent className="p-4"><p className="text-xs text-muted-foreground">Reserved</p><p className="text-2xl font-bold tabular-nums">{part.reservedStock}</p></CardContent></Card>
        <Card><CardContent className="p-4"><p className="text-xs text-muted-foreground">Available</p><p className="text-2xl font-bold text-blue-600 tabular-nums">{part.availableStock}</p></CardContent></Card>
        <Card><CardContent className="p-4"><p className="text-xs text-muted-foreground">Reorder Point</p><p className="text-2xl font-bold tabular-nums">{part.reorderPoint}</p></CardContent></Card>
        <Card><CardContent className="p-4"><p className="text-xs text-muted-foreground">Unit Cost</p><p className="text-2xl font-bold tabular-nums">{formatCurrency(part.unitCost)}</p></CardContent></Card>
        <Card><CardContent className="p-4"><p className="text-xs text-muted-foreground">Total Value</p><p className="text-2xl font-bold text-teal-600 tabular-nums">{formatCurrency(part.totalValue)}</p></CardContent></Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Compatible Machine */}
        <Card>
          <CardHeader className="flex flex-row items-center gap-2 pb-2">
            <Cpu className="h-4 w-4 text-blue-500" />
            <div>
              <CardTitle>Associated Machine</CardTitle>
              <CardDescription>Asset dependency &amp; rule-based risk</CardDescription>
            </div>
          </CardHeader>
          <CardContent className="text-xs space-y-2">
            {compatibleAsset ? (
              <>
                <div className="font-semibold text-sm">{compatibleAsset.machineName} ({compatibleAsset.machineCode})</div>
                <div className="text-muted-foreground">{compatibleAsset.machineCategory} • {compatibleAsset.plantLocation}</div>
                <div className="flex items-center gap-2 pt-1">
                  <Badge status={compatibleAsset.assetCriticality}>{compatibleAsset.assetCriticality}</Badge>
                  <Badge status={compatibleAsset.maintenancePriority}>Score: {compatibleAsset.ruleBasedRiskScore}/100</Badge>
                </div>
                <p className="text-muted-foreground pt-1">Primary Failure Mode: <span className="text-foreground font-medium">{compatibleAsset.primaryFailureMode}</span></p>
                <p className="text-muted-foreground">Downtime: <span className="text-foreground font-medium">{compatibleAsset.downtimeHours} hrs</span> ({compatibleAsset.failureHistoryCount} historical failures)</p>
              </>
            ) : <p className="text-muted-foreground">No compatible machine linked.</p>}
          </CardContent>
        </Card>

        {/* Supplier Info */}
        <Card>
          <CardHeader className="flex flex-row items-center gap-2 pb-2">
            <Truck className="h-4 w-4 text-teal-500" />
            <div>
              <CardTitle>Supplier Details</CardTitle>
              <CardDescription>Primary replenishment vendor</CardDescription>
            </div>
          </CardHeader>
          <CardContent className="text-xs space-y-2">
            {supplier ? (
              <>
                <div className="font-semibold text-sm">{supplier.supplierName} ({supplier.supplierCode})</div>
                <div className="text-muted-foreground">{supplier.location}</div>
                <div>Contact: {supplier.contactName} ({supplier.contactEmail})</div>
                <div>Estimated Lead Time: <span className="font-semibold">{supplier.estimatedLeadTimeDays} days</span> • Terms: {supplier.paymentTerms}</div>
                <div>Quality Rating: <span className="font-semibold">{supplier.qualityRating}/5.0</span> • On-Time: {supplier.recordedOnTimeDeliveryRate != null ? `${supplier.recordedOnTimeDeliveryRate}%` : 'N/A'}</div>
              </>
            ) : <p className="text-muted-foreground">No supplier linked.</p>}
          </CardContent>
        </Card>

        {/* Forecast Summary */}
        <Card>
          <CardHeader>
            <CardTitle>Demand Forecast Summary</CardTitle>
            <CardDescription>{forecast.algorithmUsed} • Confidence: {forecast.confidenceLevel}</CardDescription>
          </CardHeader>
          <CardContent className="text-xs space-y-2">
            <div className="grid grid-cols-2 gap-2">
              <div className="rounded-lg bg-muted/50 p-2.5"><span className="text-muted-foreground">Next Month</span><div className="text-base font-bold">{forecast.nextMonthPredicted} units</div></div>
              <div className="rounded-lg bg-muted/50 p-2.5"><span className="text-muted-foreground">Next 3 Months</span><div className="text-base font-bold">{forecast.next3MonthsPredicted} units</div></div>
            </div>
            <p className="text-muted-foreground">{forecast.recommendation}</p>
            <p className="text-[11px] text-muted-foreground italic">{forecast.limitations}</p>
          </CardContent>
        </Card>
      </div>

      {/* Forecast Chart */}
      <Card>
        <CardHeader>
          <CardTitle>Historical Consumption &amp; Forecast Trajectory</CardTitle>
          <CardDescription>{forecast.forecastPeriodLabel}</CardDescription>
        </CardHeader>
        <CardContent className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={forecast.series}>
              <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
              <XAxis dataKey="period" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip />
              <Legend />
              <Line type="monotone" dataKey="actualDemand" name="Actual Demand" stroke="#2563EB" strokeWidth={2.5} />
              <Line type="monotone" dataKey="predictedDemand" name="Predicted Demand" stroke="#F59E0B" strokeWidth={2} strokeDasharray="5 4" />
            </LineChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      {/* Inventory Movement & Maintenance History */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Card>
          <CardHeader className="flex flex-row items-center gap-2">
            <ArrowLeftRight className="h-4 w-4 text-blue-500" />
            <CardTitle>Inventory Movement History ({transactions.length})</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-muted/60 text-muted-foreground">
                  <tr>
                    <th className="p-2 text-left">TX Code</th>
                    <th className="p-2 text-left">Type</th>
                    <th className="p-2 text-right">Qty</th>
                    <th className="p-2 text-left">Ref</th>
                    <th className="p-2 text-left">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {transactions.map((t) => (
                    <tr key={t.id}>
                      <td className="p-2 font-mono">{t.transactionCode}</td>
                      <td className="p-2"><Badge>{t.transactionType}</Badge></td>
                      <td className="p-2 text-right font-semibold">{t.quantity}</td>
                      <td className="p-2 text-muted-foreground">{t.referenceNo}</td>
                      <td className="p-2 text-muted-foreground">{t.transactionDate?.slice(0, 10)}</td>
                    </tr>
                  ))}
                  {transactions.length === 0 && <tr><td colSpan={5} className="p-4 text-center text-muted-foreground">No recorded transactions</td></tr>}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center gap-2">
            <Wrench className="h-4 w-4 text-amber-500" />
            <CardTitle>Maintenance Work Order History ({workOrders.length})</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-muted/60 text-muted-foreground">
                  <tr>
                    <th className="p-2 text-left">WO</th>
                    <th className="p-2 text-left">Title</th>
                    <th className="p-2 text-center">Priority</th>
                    <th className="p-2 text-center">Status</th>
                    <th className="p-2 text-left">Scheduled</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {workOrders.map((w) => (
                    <tr key={w.id}>
                      <td className="p-2 font-mono">{w.workOrderCode}</td>
                      <td className="p-2 font-medium">{w.title}</td>
                      <td className="p-2 text-center"><Badge status={w.priority}>{w.priority}</Badge></td>
                      <td className="p-2 text-center"><Badge status={w.status}>{w.status}</Badge></td>
                      <td className="p-2 text-muted-foreground">{w.scheduledDate}</td>
                    </tr>
                  ))}
                  {workOrders.length === 0 && <tr><td colSpan={5} className="p-4 text-center text-muted-foreground">No linked work orders</td></tr>}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
