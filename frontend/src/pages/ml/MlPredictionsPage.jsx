import React, { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { Crosshair, Play, Download, Search, Info } from 'lucide-react'
import { mlApi } from '@/services/api'
import { PageLoader, ErrorState } from '@/components/ui/state-views'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input, Select } from '@/components/ui/input'

const PREDICTION_MODES = [
  { key: 'demand', label: '1. Future Spare Parts Demand' },
  { key: 'shortage', label: '2. Inventory Shortage Risk' },
  { key: 'maintenance', label: '3. Machine Maintenance Prioritization' },
  { key: 'overstock', label: '4. Overstock Classification' },
  { key: 'supplier-risk', label: '5. Supplier Risk Assessment' },
]

export default function MlPredictionsPage() {
  const [datasets, setDatasets] = useState([])
  const [datasetId, setDatasetId] = useState('')
  const [mode, setMode] = useState('demand')
  const [horizonMonths, setHorizonMonths] = useState(1)
  const [result, setResult] = useState(null)
  const [history, setHistory] = useState([])
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [running, setRunning] = useState(false)
  const [error, setError] = useState(null)

  const runPrediction = async (targetMode, dsId, horizon) => {
    setRunning(true)
    try {
      const payload = { datasetId: dsId || undefined, horizonMonths: Number(horizon) }
      const res =
        targetMode === 'demand'
          ? await mlApi.predictDemand(payload)
          : targetMode === 'shortage'
          ? await mlApi.predictShortage(payload)
          : targetMode === 'maintenance'
          ? await mlApi.predictMaintenance(payload)
          : targetMode === 'overstock'
          ? await mlApi.predictOverstock(payload)
          : await mlApi.predictSupplierRisk(payload)
      setResult(res)
      const hist = await mlApi.predictionHistory()
      setHistory(hist || [])
    } catch (err) {
      toast.error(err.response?.data?.message || 'Prediction failed')
    } finally {
      setRunning(false)
    }
  }

  useEffect(() => {
    setLoading(true)
    Promise.all([mlApi.listDatasets(), mlApi.predictionHistory()])
      .then(async ([dsList, hist]) => {
        setDatasets(dsList || [])
        setHistory(hist || [])
        const ds = dsList?.[0]?.datasetId || ''
        setDatasetId(ds)
        await runPrediction('demand', ds, 1)
      })
      .catch((err) => setError(err.response?.data?.message || err.message))
      .finally(() => setLoading(false))
  }, [])

  const exportCsv = () => {
    if (!result?.predictions?.length) return
    const cols = Object.keys(result.predictions[0])
    const lines = [
      cols.join(','),
      ...result.predictions.map((r) =>
        cols.map((c) => {
          const val = String(r[c] ?? '')
          return val.includes(',') ? `"${val.replaceAll('"', '""')}"` : val
        }).join(',')
      ),
    ]
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `ml_predictions_${mode}.csv`
    a.click()
    URL.revokeObjectURL(url)
    toast.success('Exported predictions CSV')
  }

  if (loading) return <PageLoader />
  if (error) return <ErrorState message={error} />

  const rows = (result?.predictions || []).filter((r) => {
    if (!search.trim()) return true
    return JSON.stringify(r).toLowerCase().includes(search.trim().toLowerCase())
  })
  const cols = rows.length ? Object.keys(rows[0]) : []

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-[#2563EB]/10 p-2.5 text-[#2563EB]">
              <Crosshair className="h-5 w-5" />
            </div>
            <div>
              <CardTitle className="text-base">Real ML Prediction Engine</CardTitle>
              <CardDescription>
                Executes inference using persisted active Joblib models &amp; preprocessing pipelines (persisted to PostgreSQL ml_predictions)
              </CardDescription>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Select value={datasetId} onChange={(e) => setDatasetId(e.target.value)}>
              {datasets.map((d) => <option key={d.datasetId} value={d.datasetId}>{d.filename}</option>)}
            </Select>
            <Select value={mode} onChange={(e) => { setMode(e.target.value); runPrediction(e.target.value, datasetId, horizonMonths) }}>
              {PREDICTION_MODES.map((m) => <option key={m.key} value={m.key}>{m.label}</option>)}
            </Select>
            {mode === 'demand' && (
              <Select value={horizonMonths} onChange={(e) => setHorizonMonths(Number(e.target.value))}>
                <option value={1}>1 Month</option>
                <option value={3}>3 Months</option>
                <option value={6}>6 Months</option>
              </Select>
            )}
            <Button size="sm" onClick={() => runPrediction(mode, datasetId, horizonMonths)} disabled={running}>
              <Play className="h-3.5 w-3.5" /> {running ? 'Running...' : 'Run Inference'}
            </Button>
            <Button variant="outline" size="sm" onClick={exportCsv} disabled={!rows.length}>
              <Download className="h-3.5 w-3.5" /> Export CSV
            </Button>
          </div>
        </CardHeader>
      </Card>

      {result && (
        <Card className="border-[#2563EB]/25 bg-[#2563EB]/5">
          <CardContent className="p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2.5">
              <Info className="h-4 w-4 text-[#2563EB] shrink-0" />
              <div>
                <span className="font-semibold">Inference Source: </span>
                <Badge status={result.source === 'TRAINED_ML_MODEL' ? 'HEALTHY' : 'WARNING'}>{result.source}</Badge>
                {result.model && (
                  <span className="ml-2 text-muted-foreground">
                    Model: <strong className="text-foreground">{result.model.algorithm}</strong> (<span className="font-mono">{result.model.modelId}</span>)
                  </span>
                )}
                {result.note && <div className="text-muted-foreground mt-1">{result.note}</div>}
              </div>
            </div>
            <div className="text-muted-foreground font-mono">{rows.length} predictions</div>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-3">
          <CardTitle>Prediction Output</CardTitle>
          <div className="relative w-64">
            <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
            <Input
              placeholder="Filter part, machine, risk..."
              className="pl-8 h-8 text-xs"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto rounded-xl border border-border">
            <table className="w-full text-xs">
              <thead className="bg-muted/60 text-muted-foreground uppercase text-[10px]">
                <tr>
                  {cols.map((c) => <th key={c} className="p-2.5 text-left whitespace-nowrap">{c}</th>)}
                </tr>
              </thead>
              <tbody className="divide-y divide-border tabular-nums">
                {rows.map((r, idx) => (
                  <tr key={idx} className="hover:bg-muted/40">
                    {cols.map((c) => {
                      const val = r[c]
                      const isBadge = ['predictedRisk', 'ruleCalculatedRisk', 'ruleBasedPriority', 'mlPredictedPriority', 'classification', 'riskTier', 'source'].includes(c)
                      return (
                        <td key={c} className="p-2.5 whitespace-nowrap">
                          {isBadge && val ? <Badge status={String(val)}>{String(val)}</Badge> : String(val ?? '-')}
                        </td>
                      )
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* PostgreSQL Prediction History */}
      <Card>
        <CardHeader>
          <CardTitle>Prediction Execution Log (PostgreSQL)</CardTitle>
          <CardDescription>Audit trail of saved prediction batches in ml_prediction_history</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto rounded-xl border border-border">
            <table className="w-full text-xs">
              <thead className="bg-muted/60 text-muted-foreground uppercase text-[10px]">
                <tr>
                  <th className="p-2.5 text-left">Task</th>
                  <th className="p-2.5 text-left">Model Code</th>
                  <th className="p-2.5 text-center">Source</th>
                  <th className="p-2.5 text-right">Rows</th>
                  <th className="p-2.5 text-left">Executed By</th>
                  <th className="p-2.5 text-left">Executed At</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border tabular-nums">
                {history.slice(0, 10).map((h) => (
                  <tr key={h.id}>
                    <td className="p-2.5 font-semibold">{h.taskType}</td>
                    <td className="p-2.5 font-mono">{h.modelCode || 'Rule-Based'}</td>
                    <td className="p-2.5 text-center"><Badge status={h.sourceType === 'TRAINED_ML_MODEL' ? 'HEALTHY' : 'WARNING'}>{h.sourceType}</Badge></td>
                    <td className="p-2.5 text-right">{h.recordsPredicted}</td>
                    <td className="p-2.5">{h.executedBy}</td>
                    <td className="p-2.5 text-muted-foreground">{h.executedAt?.replace('T', ' ').slice(0, 19)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
