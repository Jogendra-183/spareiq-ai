import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion, useReducedMotion } from 'framer-motion'
import { toast } from 'sonner'
import {
  Zap, ShoppingCart, Wrench, BarChart2, SlidersHorizontal, FileText, Download
} from 'lucide-react'
import { forecastApi, maintenanceApi, reportsApi } from '@/services/api'
import { formatCurrency } from '@/lib/utils'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Dialog, DialogContent } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input, Select } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'

export default function QuickActions({
  shortages = [],
  machines = [],
  parts = [],
  onRefreshAll,
}) {
  const navigate = useNavigate()
  const reduced = useReducedMotion()

  const [reorderOpen, setReorderOpen] = useState(false)
  const [woOpen, setWoOpen] = useState(false)
  const [simOpen, setSimOpen] = useState(false)
  const [reportOpen, setReportOpen] = useState(false)
  const [forecastBusy, setForecastBusy] = useState(false)

  // What-if simulation controls (calculated live against real PostgreSQL parts!)
  const [demandSurgePct, setDemandSurgePct] = useState(25)
  const [extraLeadDays, setExtraLeadDays] = useState(5)

  const [woForm, setWoForm] = useState({
    assetId: machines[0]?.assetId || '',
    sparePartId: '',
    requiredPartQty: 1,
    title: '',
    priority: 'HIGH',
    scheduledDate: '2026-12-20',
    estimatedCost: 1500,
    assignedTechnician: 'M. Alvarez',
  })

  const runForecast = async () => {
    setForecastBusy(true)
    try {
      const res = await forecastApi.summary()
      toast.success(`Forecast updated (${res.topHighDemandParts?.length || 0} top parts analyzed)`)
      navigate('/forecasting')
    } catch {
      toast.error('Failed to run demand forecast')
    } finally {
      setForecastBusy(false)
    }
  }

  const submitWorkOrder = async (e) => {
    e.preventDefault()
    try {
      await maintenanceApi.createWorkOrder({
        ...woForm,
        assetId: Number(woForm.assetId || machines[0]?.assetId),
        sparePartId: woForm.sparePartId ? Number(woForm.sparePartId) : null,
        requiredPartQty: Number(woForm.requiredPartQty),
        estimatedCost: Number(woForm.estimatedCost),
      })
      toast.success('Work order scheduled in PostgreSQL')
      setWoOpen(false)
      onRefreshAll?.()
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to schedule work order')
    }
  }

  const downloadReport = async (type, fmt) => {
    try {
      const blob = await reportsApi.exportReport(type, fmt)
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `${type.toLowerCase()}.${fmt}`
      a.click()
      URL.revokeObjectURL(url)
      toast.success(`Exported ${type} (${fmt.toUpperCase()})`)
    } catch {
      toast.error('Failed to export report')
    }
  }

  const simResults = shortages.map((s) => {
    const simDemand = s.predictedMonthlyDemand * (1 + demandSurgePct / 100)
    const simLead = s.leadTimeDays + extraLeadDays
    const simDaysSupply = simDemand > 0 ? Math.round((s.availableStock / (simDemand / 30)) * 10) / 10 : 999
    const atRisk = s.availableStock === 0 || simDaysSupply < simLead
    const simQty = atRisk ? Math.max(0, Math.ceil(simDemand * 2 + s.safetyStock - s.availableStock)) : 0
    return { ...s, simDemand: Math.round(simDemand * 10) / 10, simLead, simDaysSupply, atRisk, simQty }
  })
  const simAtRiskCount = simResults.filter((r) => r.atRisk).length

  const actions = [
    { label: 'Create Reorder', icon: ShoppingCart, color: 'text-[#2563EB] bg-[#2563EB]/10', onClick: () => setReorderOpen(true) },
    { label: 'New Work Order', icon: Wrench, color: 'text-[#0D9488] bg-[#0D9488]/10', onClick: () => setWoOpen(true) },
    { label: forecastBusy ? 'Running...' : 'Run Forecast', icon: BarChart2, color: 'text-[#2563EB] bg-sky-500/10', onClick: runForecast },
    { label: 'What-If Simulation', icon: SlidersHorizontal, color: 'text-indigo-600 bg-indigo-500/10', onClick: () => setSimOpen(true) },
    { label: 'Generate Report', icon: FileText, color: 'text-purple-600 bg-purple-500/10', onClick: () => setReportOpen(true) },
  ]

  return (
    <>
      <Card className="h-full flex flex-col justify-between">
        <CardHeader className="pb-3">
          <div className="flex items-center gap-2">
            <div className="rounded-xl bg-[#2563EB]/10 p-2 text-[#2563EB]">
              <Zap className="h-4 w-4" />
            </div>
            <CardTitle className="text-base">Quick Actions</CardTitle>
          </div>
        </CardHeader>
        <CardContent className="pt-0">
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
            {actions.map((act) => {
              const Icon = act.icon
              return (
                <motion.button
                  key={act.label}
                  type="button"
                  whileHover={reduced ? undefined : { y: -3 }}
                  whileTap={reduced ? undefined : { scale: 0.97 }}
                  onClick={act.onClick}
                  className="flex flex-col items-center justify-center gap-2.5 rounded-2xl border border-border bg-background/60 p-4 text-center hover:border-[#2563EB]/45 hover:bg-muted/50 transition-colors"
                >
                  <div className={`rounded-xl p-2.5 ${act.color}`}>
                    <Icon className="h-4 w-4" />
                  </div>
                  <span className="text-xs font-semibold text-foreground leading-tight">{act.label}</span>
                </motion.button>
              )
            })}
          </div>
        </CardContent>
      </Card>

      {/* Reorder Plan Modal */}
      <Dialog open={reorderOpen} onOpenChange={setReorderOpen}>
        <DialogContent title="Urgent Reorder Plan" description="Parts currently below lead-time reorder point from PostgreSQL.">
          <div className="space-y-3 text-xs max-h-96 overflow-y-auto">
            {shortages.filter((s) => s.recommendedReorderQty > 0).map((s) => (
              <div key={s.partId} className="rounded-xl border border-border p-3 flex items-center justify-between gap-3">
                <div>
                  <div className="font-semibold">{s.partCode} — {s.partName}</div>
                  <div className="text-muted-foreground">
                    Avail: {s.availableStock} • Lead Time: {s.leadTimeDays}d • Supplier: {s.supplierName}
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="font-bold text-[#2563EB]">+{s.recommendedReorderQty} units</div>
                  <div className="text-[11px] text-muted-foreground">{formatCurrency(s.estimatedReorderCost)}</div>
                </div>
              </div>
            ))}
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" size="sm" onClick={() => downloadReport('SHORTAGE_RISK', 'xlsx')}>
                <Download className="h-3.5 w-3.5" /> Export Reorder Plan (.xlsx)
              </Button>
              <Button size="sm" onClick={() => { setReorderOpen(false); navigate('/shortages') }}>
                Open Shortage Intelligence
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* New Work Order Modal */}
      <Dialog open={woOpen} onOpenChange={setWoOpen}>
        <DialogContent title="Schedule Maintenance Work Order" description="Saves directly to PostgreSQL maintenance_work_orders.">
          <form onSubmit={submitWorkOrder} className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="sm:col-span-2">
              <label className="font-medium">Title *</label>
              <Input required value={woForm.title} onChange={(e) => setWoForm({ ...woForm, title: e.target.value })} placeholder="Hydraulic Pump Preventive Inspection" className="mt-1" />
            </div>
            <div>
              <label className="font-medium">Machine *</label>
              <Select className="w-full mt-1" value={woForm.assetId || machines[0]?.assetId || ''} onChange={(e) => setWoForm({ ...woForm, assetId: e.target.value })}>
                {machines.map((m) => <option key={m.assetId} value={m.assetId}>{m.machineCode} — {m.machineName}</option>)}
              </Select>
            </div>
            <div>
              <label className="font-medium">Required Spare Part</label>
              <Select className="w-full mt-1" value={woForm.sparePartId} onChange={(e) => setWoForm({ ...woForm, sparePartId: e.target.value })}>
                <option value="">None</option>
                {parts.map((p) => <option key={p.id} value={p.id}>{p.partCode} — {p.partName} (Avail: {p.availableStock})</option>)}
              </Select>
            </div>
            <div>
              <label className="font-medium">Priority</label>
              <Select className="w-full mt-1" value={woForm.priority} onChange={(e) => setWoForm({ ...woForm, priority: e.target.value })}>
                <option value="EMERGENCY">EMERGENCY</option>
                <option value="CRITICAL">CRITICAL</option>
                <option value="HIGH">HIGH</option>
                <option value="MEDIUM">MEDIUM</option>
                <option value="LOW">LOW</option>
              </Select>
            </div>
            <div>
              <label className="font-medium">Scheduled Date</label>
              <Input type="date" value={woForm.scheduledDate} onChange={(e) => setWoForm({ ...woForm, scheduledDate: e.target.value })} className="mt-1" />
            </div>
            <div className="sm:col-span-2 flex justify-end gap-2 pt-3 border-t border-border">
              <Button type="button" variant="outline" onClick={() => setWoOpen(false)}>Cancel</Button>
              <Button type="submit">Create Work Order</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* What-If Simulation Modal */}
      <Dialog open={simOpen} onOpenChange={setSimOpen}>
        <DialogContent title="Demand & Lead-Time What-If Simulation" description="Stress-tests current PostgreSQL inventory against demand surges and supplier delays.">
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 rounded-xl bg-muted/50 p-4">
              <div>
                <div className="flex justify-between font-semibold mb-1">
                  <span>Demand Surge</span>
                  <span className="text-[#2563EB]">+{demandSurgePct}%</span>
                </div>
                <input type="range" min="0" max="100" step="5" value={demandSurgePct} onChange={(e) => setDemandSurgePct(Number(e.target.value))} className="w-full" />
              </div>
              <div>
                <div className="flex justify-between font-semibold mb-1">
                  <span>Supplier Delay Buffer</span>
                  <span className="text-[#D97706]">+{extraLeadDays} days</span>
                </div>
                <input type="range" min="0" max="21" step="1" value={extraLeadDays} onChange={(e) => setExtraLeadDays(Number(e.target.value))} className="w-full" />
              </div>
            </div>

            <div className="flex items-center justify-between px-1">
              <span className="text-muted-foreground">Simulated parts exposed to stockout before replenishment:</span>
              <Badge status={simAtRiskCount > 5 ? 'CRITICAL' : 'HIGH'}>{simAtRiskCount} / {simResults.length} parts</Badge>
            </div>

            <div className="max-h-64 overflow-y-auto rounded-xl border border-border">
              <table className="w-full text-xs tabular-nums">
                <thead className="bg-muted/60 text-muted-foreground text-[10px] uppercase">
                  <tr>
                    <th className="p-2 text-left">Part</th>
                    <th className="p-2 text-right">Avail</th>
                    <th className="p-2 text-right">Sim Demand</th>
                    <th className="p-2 text-right">Sim Lead</th>
                    <th className="p-2 text-right">Days Supply</th>
                    <th className="p-2 text-right">Rec Qty</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {simResults.filter((r) => r.atRisk).slice(0, 10).map((r) => (
                    <tr key={r.partId}>
                      <td className="p-2 font-medium">{r.partCode} — {r.partName}</td>
                      <td className="p-2 text-right">{r.availableStock}</td>
                      <td className="p-2 text-right">{r.simDemand}/mo</td>
                      <td className="p-2 text-right">{r.simLead}d</td>
                      <td className="p-2 text-right font-semibold text-[#DC2626]">{r.simDaysSupply}d</td>
                      <td className="p-2 text-right font-bold text-[#2563EB]">{r.simQty}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Quick Report Generator Modal */}
      <Dialog open={reportOpen} onOpenChange={setReportOpen}>
        <DialogContent title="Generate Operational Report" description="Download live Excel (.xlsx) or CSV exports from PostgreSQL.">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
            {[
              ['INVENTORY_SUMMARY', 'Inventory Summary'],
              ['SHORTAGE_RISK', 'Shortage Risk & Reorder'],
              ['DEMAND_FORECAST', 'Demand Forecast'],
              ['OVERSTOCK_ANALYSIS', 'Overstock Analysis'],
              ['MAINTENANCE_PERFORMANCE', 'Maintenance Performance'],
              ['SUPPLIER_PERFORMANCE', 'Supplier Performance'],
            ].map(([key, label]) => (
              <div key={key} className="rounded-xl border border-border p-3 flex items-center justify-between gap-2">
                <span className="font-semibold">{label}</span>
                <div className="flex gap-1.5">
                  <Button size="sm" variant="outline" onClick={() => downloadReport(key, 'csv')}>CSV</Button>
                  <Button size="sm" onClick={() => downloadReport(key, 'xlsx')}>Excel</Button>
                </div>
              </div>
            ))}
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}
