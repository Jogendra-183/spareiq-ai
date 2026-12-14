import React, { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { Wrench, Cpu, Clock, DollarSign, Plus, Info, CalendarClock } from 'lucide-react'
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip } from 'recharts'
import { maintenanceApi, sparePartsApi } from '@/services/api'
import { formatCurrency } from '@/lib/utils'
import { KpiCard, ChartCard } from '@/components/charts/ChartCard'
import { AnimatedGauge, SlideOverDrawer } from '@/components/ui/motion'
import { PageLoader, ErrorState } from '@/components/ui/state-views'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input, Select } from '@/components/ui/input'
import { Dialog, DialogContent } from '@/components/ui/dialog'

function getRiskBreakdown(machine) {
  const critPts =
    machine.assetCriticality === 'CRITICAL' ? 35 : machine.assetCriticality === 'HIGH' ? 25 : machine.assetCriticality === 'MEDIUM' ? 15 : 5

  let schedulePts = 0
  if (machine.nextPlannedMaintenance) {
    const today = new Date()
    today.setHours(0, 0, 0, 0)
    const nextPm = new Date(machine.nextPlannedMaintenance)
    const daysUntil = Math.round((nextPm - today) / (1000 * 60 * 60 * 24))
    if (daysUntil < 0) schedulePts = 25
    else if (daysUntil <= 7) schedulePts = 18
    else if (daysUntil <= 14) schedulePts = 10
  }

  const failurePts = Math.min(20, (machine.failureHistoryCount || 0) * 3 + Math.floor((machine.downtimeHours || 0) / 15))
  const shortagePts = machine.hasPartShortage ? 20 : 0

  return [
    { label: 'Asset Criticality', pts: critPts, max: 35 },
    { label: 'PM Schedule Proximity', pts: schedulePts, max: 25 },
    { label: 'Failures & Downtime', pts: failurePts, max: 20 },
    { label: 'Spare Part Shortage', pts: shortagePts, max: 20 },
  ]
}

export default function MaintenancePlannerPage() {
  const [data, setData] = useState(null)
  const [partsMeta, setPartsMeta] = useState([])
  const [selectedMachine, setSelectedMachine] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [woModal, setWoModal] = useState(false)
  const [woForm, setWoForm] = useState({
    assetId: '', sparePartId: '', requiredPartQty: 1, title: '', description: '',
    failureMode: '', maintenanceType: 'PREVENTIVE', priority: 'HIGH', scheduledDate: '2026-12-20',
    downtimeHours: 4, estimatedCost: 1500, assignedTechnician: 'M. Alvarez',
  })

  const load = () => {
    setLoading(true)
    Promise.all([maintenanceApi.summary(), sparePartsApi.list({ size: 100 })])
      .then(([m, p]) => {
        setData(m)
        setPartsMeta(p.content || [])
        if (m.machinePriorities?.length && !woForm.assetId) {
          setWoForm((f) => ({ ...f, assetId: String(m.machinePriorities[0].assetId) }))
        }
      })
      .catch((err) => setError(err.response?.data?.message || err.message))
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    load()
  }, [])

  const createWo = async (e) => {
    e.preventDefault()
    try {
      await maintenanceApi.createWorkOrder({
        ...woForm,
        assetId: Number(woForm.assetId),
        sparePartId: woForm.sparePartId ? Number(woForm.sparePartId) : null,
        requiredPartQty: Number(woForm.requiredPartQty),
        downtimeHours: Number(woForm.downtimeHours),
        estimatedCost: Number(woForm.estimatedCost),
      })
      toast.success('Maintenance work order scheduled')
      setWoModal(false)
      load()
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to create work order')
    }
  }

  const updateStatus = async (id, status) => {
    try {
      await maintenanceApi.updateWorkOrderStatus(id, status)
      toast.success('Work order status updated')
      load()
    } catch {
      toast.error('Failed to update work order')
    }
  }

  if (loading) return <PageLoader />
  if (error) return <ErrorState message={error} onRetry={load} />
  if (!data) return null

  const sortedTimeline = [...(data.workOrders || [])].sort((a, b) =>
    (a.scheduledDate || '').localeCompare(b.scheduledDate || '')
  )

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <KpiCard title="Active Work Orders" value={Number(data.activeWorkOrders)} subtitle={`${data.overdueWorkOrders} overdue`} icon={Wrench} tone="blue" />
        <KpiCard title="Waiting for Parts" value={Number(data.waitingPartsCount)} subtitle="Blocked by stockout" icon={Wrench} tone="red" />
        <KpiCard title="High-Risk Machines" value={Number(data.highRiskMachinesCount)} subtitle="Rule-based score >= 60" icon={Cpu} tone="orange" />
        <KpiCard title="Total Machine Downtime" value={Number(data.totalDowntimeHours)} decimals={1} suffix="h" subtitle="Recorded across assets" icon={Clock} tone="orange" />
        <KpiCard title="Total Maintenance Cost" value={Number(data.totalMaintenanceCost)} valueType="currency" subtitle="Estimated & actual spend" icon={DollarSign} tone="teal" />
      </div>

      <Card className="border-[#2563EB]/30 bg-[#2563EB]/5">
        <CardContent className="p-4 flex items-start gap-3 text-xs">
          <Info className="h-4 w-4 text-[#2563EB] shrink-0 mt-0.5" />
          <span className="text-muted-foreground leading-relaxed">{data.riskMethodologyNote}</span>
        </CardContent>
      </Card>

      {/* Ranked Machine Cards with Animated Gauges & Score Breakdown */}
      <Card>
        <CardHeader>
          <CardTitle>Machines Ranked by Rule-Based Operational Risk</CardTitle>
          <CardDescription>Click any machine card to inspect its 4-factor risk score breakdown and linked work orders</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {data.machinePriorities.map((m) => {
              const breakdown = getRiskBreakdown(m)
              return (
                <div
                  key={m.assetId}
                  onClick={() => setSelectedMachine(m)}
                  className="rounded-2xl border border-border bg-background/60 p-4 space-y-3 cursor-pointer hover:border-[#2563EB]/45 transition-all"
                >
                  <div className="flex items-center gap-3.5">
                    <AnimatedGauge score={m.ruleBasedRiskScore} size={60} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-sm text-foreground">{m.machineName}</span>
                        <Badge status={m.maintenancePriority}>{m.maintenancePriority}</Badge>
                      </div>
                      <div className="text-xs font-mono text-muted-foreground mt-0.5">
                        {m.machineCode} • {m.machineCategory} • {m.plantLocation}
                      </div>
                    </div>
                  </div>

                  {/* Mini 4-factor breakdown bars */}
                  <div className="grid grid-cols-2 gap-2 text-[11px]">
                    {breakdown.map((b) => (
                      <div key={b.label} className="space-y-1">
                        <div className="flex justify-between text-muted-foreground">
                          <span>{b.label}</span>
                          <span className="font-semibold text-foreground tabular-nums">{b.pts}/{b.max}</span>
                        </div>
                        <div className="h-1.5 rounded-full bg-muted overflow-hidden">
                          <div
                            className="h-full bg-[#2563EB] rounded-full"
                            style={{ width: `${(b.pts / b.max) * 100}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-border/70 text-xs">
                    <span className="text-muted-foreground">Next PM: <strong className="text-foreground">{m.nextPlannedMaintenance || 'Unscheduled'}</strong></span>
                    {m.hasPartShortage && <Badge status="CRITICAL">Part Shortage</Badge>}
                  </div>
                </div>
              )
            })}
          </div>
        </CardContent>
      </Card>

      {/* Work Order Timeline + Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <ChartCard title="Maintenance Priority Distribution" description="Work orders across Emergency, Critical, High, Medium, and Low">
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.priorityDistribution}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                <XAxis dataKey="priority" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="count" name="Work Orders" fill="#D97706" radius={[6, 6, 0, 0]} animationDuration={750} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>

        <ChartCard title="Monthly Maintenance Cost Analysis" description="Planned & corrective work order spend ($)">
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.monthlyMaintenanceCosts}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip formatter={(v) => formatCurrency(v)} />
                <Bar dataKey="cost" name="Cost" fill="#2563EB" radius={[6, 6, 0, 0]} animationDuration={750} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>
      </div>

      {/* Visual Work Order Timeline */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div className="flex items-center gap-2">
            <CalendarClock className="h-4 w-4 text-[#2563EB]" />
            <div>
              <CardTitle>Work Order Schedule Timeline</CardTitle>
              <CardDescription>Chronological maintenance execution order with part availability checks</CardDescription>
            </div>
          </div>
          <Button size="sm" onClick={() => setWoModal(true)}><Plus className="h-3.5 w-3.5" /> Schedule Work Order</Button>
        </CardHeader>
        <CardContent>
          <div className="relative pl-6 border-l-2 border-border space-y-4 max-h-96 overflow-y-auto pr-2">
            {sortedTimeline.map((w) => (
              <div key={w.id} className="relative rounded-xl border border-border bg-background/70 p-3.5 text-xs">
                <span
                  className={`absolute -left-[31px] top-4 h-3 w-3 rounded-full ring-4 ring-card ${
                    w.priority === 'EMERGENCY' || w.priority === 'CRITICAL'
                      ? 'bg-[#DC2626]'
                      : w.priority === 'HIGH'
                      ? 'bg-[#D97706]'
                      : 'bg-[#2563EB]'
                  }`}
                />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono font-bold text-foreground">{w.workOrderCode}</span>
                    <span className="font-semibold text-foreground">{w.title}</span>
                    <Badge status={w.priority}>{w.priority}</Badge>
                    <Badge status={w.status}>{w.status.replace('_', ' ')}</Badge>
                  </div>
                  <span className="font-mono text-muted-foreground">Scheduled: {w.scheduledDate}</span>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 mt-2 text-muted-foreground">
                  <span>
                    {w.machineCode} — {w.machineName} • Tech: {w.assignedTechnician}
                    {w.partCode ? ` • Part: ${w.partCode} (x${w.requiredPartQty})` : ''}
                  </span>
                  <div className="flex items-center gap-2">
                    {w.partCode && (
                      <Badge status={w.partSufficient ? 'HEALTHY' : 'CRITICAL'}>
                        {w.partSufficient ? `Part Ready (${w.partAvailableStock})` : `Part Short (${w.partAvailableStock}/${w.requiredPartQty})`}
                      </Badge>
                    )}
                    <Select className="h-7 text-[11px]" value={w.status} onChange={(e) => updateStatus(w.id, e.target.value)}>
                      <option value="OPEN">OPEN</option>
                      <option value="SCHEDULED">SCHEDULED</option>
                      <option value="IN_PROGRESS">IN_PROGRESS</option>
                      <option value="WAITING_PARTS">WAITING_PARTS</option>
                      <option value="COMPLETED">COMPLETED</option>
                    </Select>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Machine Risk Breakdown Drawer */}
      <SlideOverDrawer
        open={Boolean(selectedMachine)}
        onClose={() => setSelectedMachine(null)}
        title={selectedMachine ? `${selectedMachine.machineName} (${selectedMachine.machineCode})` : ''}
        subtitle={selectedMachine ? `${selectedMachine.machineCategory} • ${selectedMachine.plantLocation} • ${selectedMachine.manufacturer}` : ''}
      >
        {selectedMachine && (
          <div className="space-y-5 text-xs">
            <div className="flex items-center gap-4">
              <AnimatedGauge score={selectedMachine.ruleBasedRiskScore} size={72} />
              <div className="space-y-1.5">
                <div className="flex gap-2">
                  <Badge status={selectedMachine.maintenancePriority}>{selectedMachine.maintenancePriority}</Badge>
                  <Badge status={selectedMachine.assetCriticality}>Asset: {selectedMachine.assetCriticality}</Badge>
                  <Badge status={selectedMachine.operationalStatus}>{selectedMachine.operationalStatus}</Badge>
                </div>
                <p className="text-muted-foreground">{selectedMachine.riskScoreLabel}</p>
              </div>
            </div>

            <div className="rounded-xl border border-border p-4 space-y-3">
              <div className="font-semibold text-sm">Rule-Based Risk Score Breakdown</div>
              {getRiskBreakdown(selectedMachine).map((b) => (
                <div key={b.label} className="space-y-1">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">{b.label}</span>
                    <span className="font-bold tabular-nums">{b.pts} / {b.max} pts</span>
                  </div>
                  <div className="h-2 rounded-full bg-muted overflow-hidden">
                    <div className="h-full bg-[#2563EB] rounded-full" style={{ width: `${(b.pts / b.max) * 100}%` }} />
                  </div>
                </div>
              ))}
            </div>

            <div className="rounded-xl bg-muted/60 p-4 space-y-1.5">
              <div><span className="text-muted-foreground">Primary Failure Mode: </span><strong>{selectedMachine.primaryFailureMode}</strong></div>
              <div><span className="text-muted-foreground">Failure History / Downtime: </span><strong>{selectedMachine.failureHistoryCount} events • {selectedMachine.downtimeHours} hrs</strong></div>
              <div><span className="text-muted-foreground">Last / Next PM: </span><strong>{selectedMachine.lastMaintenanceDate || '-'} → {selectedMachine.nextPlannedMaintenance || '-'}</strong></div>
              <div><span className="text-muted-foreground">Linked Spare Parts: </span><strong className="font-mono">{selectedMachine.associatedPartCodes?.join(', ') || 'None'}</strong></div>
              <p className="text-muted-foreground pt-2">{selectedMachine.recommendation}</p>
            </div>
          </div>
        )}
      </SlideOverDrawer>

      <Dialog open={woModal} onOpenChange={setWoModal}>
        <DialogContent title="Schedule Maintenance Work Order" description="Automatically checks spare part availability upon creation.">
          <form onSubmit={createWo} className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="sm:col-span-2">
              <label className="font-medium">Title *</label>
              <Input required value={woForm.title} onChange={(e) => setWoForm({ ...woForm, title: e.target.value })} placeholder="CNC Spindle Drive Inspection" className="mt-1" />
            </div>
            <div>
              <label className="font-medium">Machine *</label>
              <Select className="w-full mt-1" value={woForm.assetId} onChange={(e) => setWoForm({ ...woForm, assetId: e.target.value })}>
                {data.machinePriorities.map((m) => <option key={m.assetId} value={m.assetId}>{m.machineCode} — {m.machineName}</option>)}
              </Select>
            </div>
            <div>
              <label className="font-medium">Required Spare Part</label>
              <Select className="w-full mt-1" value={woForm.sparePartId} onChange={(e) => setWoForm({ ...woForm, sparePartId: e.target.value })}>
                <option value="">None</option>
                {partsMeta.map((p) => <option key={p.id} value={p.id}>{p.partCode} — {p.partName} (Avail: {p.availableStock})</option>)}
              </Select>
            </div>
            <div>
              <label className="font-medium">Required Qty</label>
              <Input type="number" min="1" value={woForm.requiredPartQty} onChange={(e) => setWoForm({ ...woForm, requiredPartQty: e.target.value })} className="mt-1" />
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
            <div>
              <label className="font-medium">Estimated Cost ($)</label>
              <Input type="number" value={woForm.estimatedCost} onChange={(e) => setWoForm({ ...woForm, estimatedCost: e.target.value })} className="mt-1" />
            </div>
            <div className="sm:col-span-2">
              <label className="font-medium">Technician</label>
              <Input value={woForm.assignedTechnician} onChange={(e) => setWoForm({ ...woForm, assignedTechnician: e.target.value })} className="mt-1" />
            </div>
            <div className="sm:col-span-2 flex justify-end gap-2 pt-3 border-t border-border">
              <Button type="button" variant="outline" onClick={() => setWoModal(false)}>Cancel</Button>
              <Button type="submit">Create Work Order</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
