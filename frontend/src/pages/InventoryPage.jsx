import React, { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { toast } from 'sonner'
import { Plus, Search, Download, Pencil, Trash2, Eye, ArrowUpDown, ExternalLink } from 'lucide-react'
import { sparePartsApi } from '@/services/api'
import { formatCurrency } from '@/lib/utils'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input, Select } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Dialog, DialogContent } from '@/components/ui/dialog'
import { SlideOverDrawer } from '@/components/ui/motion'
import { PageLoader, ErrorState, EmptyState } from '@/components/ui/state-views'

const EMPTY_FORM = {
  partCode: '', partNumber: '', partName: '', category: '', manufacturer: '',
  compatibleAssetId: '', supplierId: '', currentStock: 0, reservedStock: 0,
  minimumStock: 5, safetyStock: 3, unitCost: 0, monthlyDemand: 0, leadTimeDays: 10,
  criticality: 'MEDIUM', storageLocation: '', unitOfMeasure: 'PCS',
}

export default function InventoryPage() {
  const [parts, setParts] = useState([])
  const [meta, setMeta] = useState({ assets: [], suppliers: [] })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [search, setSearch] = useState('')
  const [criticality, setCriticality] = useState('ALL')
  const [status, setStatus] = useState('ALL')
  const [sortBy, setSortBy] = useState('partCode')
  const [sortDir, setSortDir] = useState('asc')
  const [modalOpen, setModalOpen] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [form, setForm] = useState(EMPTY_FORM)
  const [selectedPart, setSelectedPart] = useState(null)
  const navigate = useNavigate()

  const load = () => {
    setLoading(true)
    setError(null)
    Promise.all([
      sparePartsApi.list({ search, criticality, status, sortBy, sortDir, size: 100 }),
      sparePartsApi.metadata(),
    ])
      .then(([res, m]) => {
        setParts(res.content || [])
        setMeta(m)
      })
      .catch((err) => setError(err.response?.data?.message || err.message))
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    load()
  }, [criticality, status, sortBy, sortDir])

  const handleSearch = (e) => {
    e.preventDefault()
    load()
  }

  const openCreate = () => {
    setEditingId(null)
    setForm(EMPTY_FORM)
    setModalOpen(true)
  }

  const openEdit = (p) => {
    setEditingId(p.id)
    setForm({
      partCode: p.partCode,
      partNumber: p.partNumber,
      partName: p.partName,
      category: p.category,
      manufacturer: p.manufacturer,
      compatibleAssetId: p.compatibleAssetId || '',
      supplierId: p.supplierId || '',
      currentStock: p.currentStock,
      reservedStock: p.reservedStock,
      minimumStock: p.minimumStock,
      safetyStock: p.safetyStock,
      unitCost: p.unitCost,
      monthlyDemand: p.monthlyDemand,
      leadTimeDays: p.leadTimeDays,
      criticality: p.criticality,
      storageLocation: p.storageLocation || '',
      unitOfMeasure: p.unitOfMeasure || 'PCS',
    })
    setModalOpen(true)
  }

  const savePart = async (e) => {
    e.preventDefault()
    const payload = {
      ...form,
      compatibleAssetId: form.compatibleAssetId ? Number(form.compatibleAssetId) : null,
      supplierId: form.supplierId ? Number(form.supplierId) : null,
      currentStock: Number(form.currentStock),
      reservedStock: Number(form.reservedStock),
      minimumStock: Number(form.minimumStock),
      safetyStock: Number(form.safetyStock),
      unitCost: Number(form.unitCost),
      monthlyDemand: Number(form.monthlyDemand),
      leadTimeDays: Number(form.leadTimeDays),
    }
    try {
      if (editingId) {
        await sparePartsApi.update(editingId, payload)
        toast.success('Spare part updated')
      } else {
        await sparePartsApi.create(payload)
        toast.success('Spare part created')
      }
      setModalOpen(false)
      setSelectedPart(null)
      load()
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save spare part')
    }
  }

  const handleDelete = async (p) => {
    if (!window.confirm(`Delete spare part ${p.partCode} (${p.partName})?`)) return
    try {
      await sparePartsApi.remove(p.id)
      toast.success(`Deleted ${p.partCode}`)
      setSelectedPart(null)
      load()
    } catch (err) {
      toast.error(err.response?.data?.message || 'Delete failed (part may be referenced by work orders/transactions)')
    }
  }

  const downloadExport = async (fmt) => {
    try {
      const blob = await sparePartsApi.exportFile(fmt)
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `spare_parts_inventory.${fmt}`
      a.click()
      URL.revokeObjectURL(url)
      toast.success(`Exported ${fmt.toUpperCase()}`)
    } catch {
      toast.error('Export failed')
    }
  }

  const toggleSort = (field) => {
    if (sortBy === field) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))
    else {
      setSortBy(field)
      setSortDir('desc')
    }
  }

  if (loading && parts.length === 0) return <PageLoader />
  if (error) return <ErrorState message={error} onRetry={load} />

  return (
    <div className="space-y-5">
      <Card>
        <CardHeader className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <CardTitle className="text-base">Spare Parts Inventory Catalog ({parts.length})</CardTitle>
            <p className="text-xs text-muted-foreground mt-0.5">
              Click any row to open the quick inspection drawer, or view full movement &amp; maintenance history.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => downloadExport('csv')}>
              <Download className="h-3.5 w-3.5" /> CSV
            </Button>
            <Button variant="outline" size="sm" onClick={() => downloadExport('xlsx')}>
              <Download className="h-3.5 w-3.5" /> Excel
            </Button>
            <Button size="sm" onClick={openCreate}>
              <Plus className="h-3.5 w-3.5" /> Add Spare Part
            </Button>
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          <form onSubmit={handleSearch} className="flex flex-wrap items-center gap-2.5">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search by Part ID, name, category, or manufacturer..."
                className="pl-9"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <Select value={criticality} onChange={(e) => setCriticality(e.target.value)}>
              <option value="ALL">All Criticalities</option>
              <option value="CRITICAL">Critical</option>
              <option value="HIGH">High</option>
              <option value="MEDIUM">Medium</option>
              <option value="LOW">Low</option>
            </Select>
            <Select value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="ALL">All Stock Statuses</option>
              <option value="CRITICAL">Critical</option>
              <option value="LOW_STOCK">Low Stock</option>
              <option value="OUT_OF_STOCK">Out of Stock</option>
              <option value="OVERSTOCKED">Overstocked</option>
              <option value="HEALTHY">Healthy</option>
            </Select>
            <Button type="submit" variant="secondary" size="sm">Apply</Button>
          </form>

          {parts.length === 0 ? (
            <EmptyState />
          ) : (
            <div className="overflow-x-auto rounded-xl border border-border">
              <table className="w-full text-xs">
                <thead className="bg-muted/60 text-muted-foreground uppercase text-[10px] tracking-wider">
                  <tr>
                    <th className="p-3 text-left">Part ID</th>
                    <th className="p-3 text-left">Part Number</th>
                    <th className="p-3 text-left">Part Name</th>
                    <th className="p-3 text-left">Category</th>
                    <th className="p-3 text-left">Manufacturer</th>
                    <th className="p-3 text-left">Compatible Machine</th>
                    <th className="p-3 text-right">Current</th>
                    <th className="p-3 text-right">Reserved</th>
                    <th className="p-3 text-right cursor-pointer" onClick={() => toggleSort('stock')}>
                      <span className="inline-flex items-center gap-1">Available <ArrowUpDown className="h-3 w-3" /></span>
                    </th>
                    <th className="p-3 text-right">Min</th>
                    <th className="p-3 text-right">Safety</th>
                    <th className="p-3 text-right cursor-pointer" onClick={() => toggleSort('cost')}>
                      <span className="inline-flex items-center gap-1">Unit Cost <ArrowUpDown className="h-3 w-3" /></span>
                    </th>
                    <th className="p-3 text-right cursor-pointer" onClick={() => toggleSort('demand')}>
                      <span className="inline-flex items-center gap-1">Mo. Demand <ArrowUpDown className="h-3 w-3" /></span>
                    </th>
                    <th className="p-3 text-left">Supplier</th>
                    <th className="p-3 text-right">Lead Time</th>
                    <th className="p-3 text-center">Criticality</th>
                    <th className="p-3 text-center">Stockout Risk</th>
                    <th className="p-3 text-center">Status</th>
                    <th className="p-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border tabular-nums">
                  {parts.map((p, idx) => (
                    <motion.tr
                      key={p.id}
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      transition={{ duration: 0.18, delay: Math.min(idx * 0.015, 0.25) }}
                      onClick={() => setSelectedPart(p)}
                      className="hover:bg-muted/45 transition-colors cursor-pointer"
                    >
                      <td className="p-3 font-mono font-semibold text-[#2563EB] dark:text-blue-400">
                        {p.partCode}
                      </td>
                      <td className="p-3 font-mono text-muted-foreground">{p.partNumber}</td>
                      <td className="p-3 font-medium text-foreground min-w-[170px]">{p.partName}</td>
                      <td className="p-3 text-muted-foreground whitespace-nowrap">{p.category}</td>
                      <td className="p-3 text-muted-foreground whitespace-nowrap">{p.manufacturer}</td>
                      <td className="p-3 text-muted-foreground min-w-[140px]">{p.compatibleMachine || '-'}</td>
                      <td className="p-3 text-right">{p.currentStock}</td>
                      <td className="p-3 text-right text-muted-foreground">{p.reservedStock}</td>
                      <td className="p-3 text-right font-semibold">{p.availableStock}</td>
                      <td className="p-3 text-right text-muted-foreground">{p.minimumStock}</td>
                      <td className="p-3 text-right text-muted-foreground">{p.safetyStock}</td>
                      <td className="p-3 text-right">{formatCurrency(p.unitCost)}</td>
                      <td className="p-3 text-right">{p.monthlyDemand}</td>
                      <td className="p-3 min-w-[140px]">{p.supplierName || '-'}</td>
                      <td className="p-3 text-right">{p.leadTimeDays}d</td>
                      <td className="p-3 text-center"><Badge status={p.criticality}>{p.criticality}</Badge></td>
                      <td className="p-3 text-center"><Badge status={p.stockoutRisk}>{p.stockoutRisk}</Badge></td>
                      <td className="p-3 text-center"><Badge status={p.status}>{p.status.replace('_', ' ')}</Badge></td>
                      <td className="p-3 text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                        <button onClick={() => navigate(`/inventory/${p.id}`)} className="p-1.5 rounded-lg hover:bg-muted hover:text-[#2563EB]" title="View Profile"><Eye className="h-3.5 w-3.5" /></button>
                        <button onClick={() => openEdit(p)} className="p-1.5 rounded-lg hover:bg-muted hover:text-[#D97706] ml-1" title="Edit"><Pencil className="h-3.5 w-3.5" /></button>
                        <button onClick={() => handleDelete(p)} className="p-1.5 rounded-lg hover:bg-muted hover:text-[#DC2626] ml-1" title="Delete"><Trash2 className="h-3.5 w-3.5" /></button>
                      </td>
                    </motion.tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Slide-Over Detail Drawer on Row Click */}
      <SlideOverDrawer
        open={Boolean(selectedPart)}
        onClose={() => setSelectedPart(null)}
        title={selectedPart ? `${selectedPart.partName} (${selectedPart.partCode})` : ''}
        subtitle={selectedPart ? `${selectedPart.partNumber} • ${selectedPart.category} • ${selectedPart.manufacturer}` : ''}
      >
        {selectedPart && (
          <div className="space-y-5 text-xs">
            <div className="flex flex-wrap gap-2">
              <Badge status={selectedPart.criticality}>Criticality: {selectedPart.criticality}</Badge>
              <Badge status={selectedPart.stockoutRisk}>Risk: {selectedPart.stockoutRisk}</Badge>
              <Badge status={selectedPart.status}>{selectedPart.status.replace('_', ' ')}</Badge>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 tabular-nums">
              <div className="rounded-xl border p-3"><span className="text-muted-foreground">Current</span><div className="text-lg font-bold">{selectedPart.currentStock}</div></div>
              <div className="rounded-xl border p-3"><span className="text-muted-foreground">Reserved</span><div className="text-lg font-bold">{selectedPart.reservedStock}</div></div>
              <div className="rounded-xl border p-3"><span className="text-muted-foreground">Available</span><div className="text-lg font-bold text-[#2563EB]">{selectedPart.availableStock}</div></div>
              <div className="rounded-xl border p-3"><span className="text-muted-foreground">Min / Safety</span><div className="text-base font-bold">{selectedPart.minimumStock} / {selectedPart.safetyStock}</div></div>
              <div className="rounded-xl border p-3"><span className="text-muted-foreground">Reorder Point</span><div className="text-base font-bold">{selectedPart.reorderPoint}</div></div>
              <div className="rounded-xl border p-3"><span className="text-muted-foreground">Monthly Demand</span><div className="text-base font-bold">{selectedPart.monthlyDemand}</div></div>
              <div className="rounded-xl border p-3"><span className="text-muted-foreground">Unit Cost</span><div className="text-base font-bold">{formatCurrency(selectedPart.unitCost)}</div></div>
              <div className="rounded-xl border p-3"><span className="text-muted-foreground">Total Value</span><div className="text-base font-bold text-[#0D9488]">{formatCurrency(selectedPart.totalValue)}</div></div>
              <div className="rounded-xl border p-3"><span className="text-muted-foreground">Lead Time</span><div className="text-base font-bold">{selectedPart.leadTimeDays} days</div></div>
            </div>

            <div className="rounded-xl bg-muted/60 p-4 space-y-1.5">
              <div><span className="text-muted-foreground">Compatible Machine: </span><strong>{selectedPart.compatibleMachine || 'None'}</strong></div>
              <div><span className="text-muted-foreground">Primary Supplier: </span><strong>{selectedPart.supplierName || 'Unassigned'}</strong></div>
              <div><span className="text-muted-foreground">Storage Location: </span><strong>{selectedPart.storageLocation || 'Main Store'}</strong></div>
              <div><span className="text-muted-foreground">Last Consumption: </span><strong>{selectedPart.lastConsumptionDate || 'No record'}</strong></div>
            </div>

            <div className="flex flex-wrap justify-between gap-2 pt-3 border-t border-border">
              <div className="flex gap-2">
                <Button variant="outline" size="sm" onClick={() => openEdit(selectedPart)}>
                  <Pencil className="h-3.5 w-3.5" /> Edit Part
                </Button>
                <Button variant="destructive" size="sm" onClick={() => handleDelete(selectedPart)}>
                  <Trash2 className="h-3.5 w-3.5" /> Delete
                </Button>
              </div>
              <Button size="sm" onClick={() => navigate(`/inventory/${selectedPart.id}`)}>
                Open Full Profile <ExternalLink className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>
        )}
      </SlideOverDrawer>

      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent
          title={editingId ? `Edit Spare Part (${form.partCode})` : 'Add New Spare Part'}
          description="All inventory values are stored directly in PostgreSQL."
        >
          <form onSubmit={savePart} className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div>
              <label className="font-medium">Part Code *</label>
              <Input required disabled={Boolean(editingId)} value={form.partCode} onChange={(e) => setForm({ ...form, partCode: e.target.value })} placeholder="SP0025" className="mt-1" />
            </div>
            <div>
              <label className="font-medium">Part Number *</label>
              <Input required value={form.partNumber} onChange={(e) => setForm({ ...form, partNumber: e.target.value })} placeholder="PN-XX-100" className="mt-1" />
            </div>
            <div className="sm:col-span-2">
              <label className="font-medium">Part Name *</label>
              <Input required value={form.partName} onChange={(e) => setForm({ ...form, partName: e.target.value })} placeholder="Precision Servo Encoder" className="mt-1" />
            </div>
            <div>
              <label className="font-medium">Category *</label>
              <Input required value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} placeholder="Motors & Drives" className="mt-1" />
            </div>
            <div>
              <label className="font-medium">Manufacturer</label>
              <Input value={form.manufacturer} onChange={(e) => setForm({ ...form, manufacturer: e.target.value })} placeholder="Siemens" className="mt-1" />
            </div>
            <div>
              <label className="font-medium">Compatible Machine</label>
              <Select className="w-full mt-1" value={form.compatibleAssetId} onChange={(e) => setForm({ ...form, compatibleAssetId: e.target.value })}>
                <option value="">None</option>
                {meta.assets?.map((a) => <option key={a.id} value={a.id}>{a.code} — {a.name}</option>)}
              </Select>
            </div>
            <div>
              <label className="font-medium">Supplier</label>
              <Select className="w-full mt-1" value={form.supplierId} onChange={(e) => setForm({ ...form, supplierId: e.target.value })}>
                <option value="">None</option>
                {meta.suppliers?.map((s) => <option key={s.id} value={s.id}>{s.code} — {s.name}</option>)}
              </Select>
            </div>
            <div>
              <label className="font-medium">Current Stock</label>
              <Input type="number" min="0" value={form.currentStock} onChange={(e) => setForm({ ...form, currentStock: e.target.value })} className="mt-1" />
            </div>
            <div>
              <label className="font-medium">Reserved Stock</label>
              <Input type="number" min="0" value={form.reservedStock} onChange={(e) => setForm({ ...form, reservedStock: e.target.value })} className="mt-1" />
            </div>
            <div>
              <label className="font-medium">Minimum Stock (ROP)</label>
              <Input type="number" min="0" value={form.minimumStock} onChange={(e) => setForm({ ...form, minimumStock: e.target.value })} className="mt-1" />
            </div>
            <div>
              <label className="font-medium">Safety Stock</label>
              <Input type="number" min="0" value={form.safetyStock} onChange={(e) => setForm({ ...form, safetyStock: e.target.value })} className="mt-1" />
            </div>
            <div>
              <label className="font-medium">Unit Cost ($)</label>
              <Input type="number" step="0.01" min="0" value={form.unitCost} onChange={(e) => setForm({ ...form, unitCost: e.target.value })} className="mt-1" />
            </div>
            <div>
              <label className="font-medium">Monthly Demand</label>
              <Input type="number" step="0.1" min="0" value={form.monthlyDemand} onChange={(e) => setForm({ ...form, monthlyDemand: e.target.value })} className="mt-1" />
            </div>
            <div>
              <label className="font-medium">Lead Time (Days)</label>
              <Input type="number" min="1" value={form.leadTimeDays} onChange={(e) => setForm({ ...form, leadTimeDays: e.target.value })} className="mt-1" />
            </div>
            <div>
              <label className="font-medium">Criticality</label>
              <Select className="w-full mt-1" value={form.criticality} onChange={(e) => setForm({ ...form, criticality: e.target.value })}>
                <option value="CRITICAL">CRITICAL</option>
                <option value="HIGH">HIGH</option>
                <option value="MEDIUM">MEDIUM</option>
                <option value="LOW">LOW</option>
              </Select>
            </div>
            <div className="sm:col-span-2 flex justify-end gap-2 pt-3 border-t border-border">
              <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button>
              <Button type="submit">{editingId ? 'Save Changes' : 'Create Spare Part'}</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
