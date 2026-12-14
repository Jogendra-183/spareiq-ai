import React, { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { Sliders, Play, ShieldCheck, AlertTriangle } from 'lucide-react'
import { mlApi } from '@/services/api'
import { PageLoader, ErrorState } from '@/components/ui/state-views'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Select } from '@/components/ui/input'

const TASKS = [
  { key: 'DEMAND_FORECASTING', label: 'Demand Forecasting (Regression)' },
  { key: 'SHORTAGE_RISK', label: 'Shortage Risk Prediction (Classification)' },
  { key: 'MAINTENANCE_PRIORITY', label: 'Maintenance Prioritization (Classification)' },
  { key: 'OVERSTOCK_CLUSTERING', label: 'Overstock & Slow-Moving (Clustering)' },
  { key: 'SUPPLIER_RISK', label: 'Supplier Risk Analysis (Clustering)' },
]

export default function MlPreprocessingPage() {
  const [datasets, setDatasets] = useState([])
  const [datasetId, setDatasetId] = useState('')
  const [taskType, setTaskType] = useState('DEMAND_FORECASTING')
  const [scaleNumeric, setScaleNumeric] = useState(true)
  const [selectedFeatures, setSelectedFeatures] = useState([])
  const [analysis, setAnalysis] = useState(null)
  const [execResult, setExecResult] = useState(null)
  const [loading, setLoading] = useState(true)
  const [running, setRunning] = useState(false)
  const [error, setError] = useState(null)

  const analyze = async (dsId, task) => {
    const res = await mlApi.analyzePreprocessing({ datasetId: dsId, taskType: task })
    setAnalysis(res)
    setSelectedFeatures(res.defaultFeatures || [])
    setExecResult(null)
  }

  useEffect(() => {
    setLoading(true)
    mlApi
      .listDatasets()
      .then(async (list) => {
        setDatasets(list || [])
        const ds = list?.[0]?.datasetId || ''
        setDatasetId(ds)
        if (ds) await analyze(ds, taskType)
      })
      .catch((err) => setError(err.response?.data?.message || err.message))
      .finally(() => setLoading(false))
  }, [])

  const onChangeSelection = async (nextDs, nextTask) => {
    setDatasetId(nextDs)
    setTaskType(nextTask)
    try {
      await analyze(nextDs, nextTask)
    } catch (err) {
      toast.error(err.response?.data?.message || 'Preprocessing analysis failed')
    }
  }

  const toggleFeature = (feat) => {
    setSelectedFeatures((prev) =>
      prev.includes(feat) ? prev.filter((f) => f !== feat) : [...prev, feat]
    )
  }

  const runPipeline = async () => {
    setRunning(true)
    try {
      const res = await mlApi.executePreprocessing({
        datasetId,
        taskType,
        features: selectedFeatures,
        scaleNumeric,
      })
      setExecResult(res)
      toast.success(`ColumnTransformer fitted on ${res.trainRowsFitted} train rows -> ${res.transformedFeatureCount} encoded features`)
    } catch (err) {
      toast.error(err.response?.data?.message || 'Preprocessing pipeline execution failed')
    } finally {
      setRunning(false)
    }
  }

  if (loading) return <PageLoader />
  if (error) return <ErrorState message={error} />

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-[#2563EB]/10 p-2.5 text-[#2563EB]">
              <Sliders className="h-5 w-5" />
            </div>
            <div>
              <CardTitle className="text-base">Data Preprocessing Engine (Pandas &amp; Scikit-learn)</CardTitle>
              <CardDescription>
                Inspect missing values, IQR outliers, engineered features, and execute leak-free ColumnTransformer pipelines
              </CardDescription>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Select value={datasetId} onChange={(e) => onChangeSelection(e.target.value, taskType)}>
              {datasets.map((d) => <option key={d.datasetId} value={d.datasetId}>{d.filename}</option>)}
            </Select>
            <Select value={taskType} onChange={(e) => onChangeSelection(datasetId, e.target.value)}>
              {TASKS.map((t) => <option key={t.key} value={t.key}>{t.label}</option>)}
            </Select>
            <Button size="sm" onClick={runPipeline} disabled={running || !selectedFeatures.length}>
              <Play className="h-3.5 w-3.5" /> {running ? 'Executing...' : 'Execute Pipeline'}
            </Button>
          </div>
        </CardHeader>
      </Card>

      {analysis && (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <Card><CardContent className="p-4"><div className="text-xs text-muted-foreground">Joined Rows</div><div className="text-2xl font-bold tabular-nums">{analysis.rowCount}</div></CardContent></Card>
            <Card><CardContent className="p-4"><div className="text-xs text-muted-foreground">Duplicate Rows</div><div className="text-2xl font-bold tabular-nums">{analysis.duplicateRows}</div></CardContent></Card>
            <Card><CardContent className="p-4"><div className="text-xs text-muted-foreground">Target Column</div><div className="text-sm font-mono font-bold text-[#2563EB] mt-1">{analysis.targetColumn || 'Unsupervised'}</div></CardContent></Card>
            <Card><CardContent className="p-4"><div className="text-xs text-muted-foreground">Engineered Features</div><div className="text-2xl font-bold text-[#0D9488] tabular-nums">{analysis.engineeredFeatures?.length || 0}</div></CardContent></Card>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Feature Selection & Scaling */}
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle>Feature Selection ({selectedFeatures.length} selected)</CardTitle>
                  <CardDescription>Toggle input features passed into ColumnTransformer</CardDescription>
                </div>
                <label className="inline-flex items-center gap-2 text-xs font-medium cursor-pointer">
                  <input type="checkbox" checked={scaleNumeric} onChange={(e) => setScaleNumeric(e.target.checked)} />
                  StandardScaler
                </label>
              </CardHeader>
              <CardContent className="flex flex-wrap gap-2">
                {analysis.availableFeatures?.map((f) => {
                  const active = selectedFeatures.includes(f)
                  return (
                    <button
                      key={f}
                      type="button"
                      onClick={() => toggleFeature(f)}
                      className={`rounded-xl border px-3 py-1.5 text-xs font-mono transition-colors ${
                        active
                          ? 'border-[#2563EB] bg-[#2563EB]/10 text-[#2563EB] font-semibold'
                          : 'border-border bg-background text-muted-foreground hover:bg-muted'
                      }`}
                    >
                      {f}
                    </button>
                  )
                })}
              </CardContent>
            </Card>

            {/* Outliers & Missing Values */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2"><AlertTriangle className="h-4 w-4 text-[#D97706]" /> Missing Values &amp; IQR Outliers</CardTitle>
                <CardDescription>Detected anomalies prior to median / mode imputation</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3 text-xs">
                <div>
                  <div className="font-semibold mb-1">Missing Value Counts</div>
                  {Object.keys(analysis.missingSummary || {}).length === 0 ? (
                    <span className="text-[#059669]">Zero missing values detected across selected table columns.</span>
                  ) : (
                    <div className="flex flex-wrap gap-1.5">
                      {Object.entries(analysis.missingSummary).map(([col, cnt]) => (
                        <Badge key={col} status="WARNING">{col}: {cnt}</Badge>
                      ))}
                    </div>
                  )}
                </div>

                <div>
                  <div className="font-semibold mb-1">IQR Outlier Columns ({analysis.outliers?.length || 0})</div>
                  <div className="space-y-1.5 max-h-40 overflow-y-auto">
                    {analysis.outliers?.map((o) => (
                      <div key={o.column} className="flex items-center justify-between rounded-lg bg-muted/60 px-3 py-1.5">
                        <span className="font-mono font-semibold">{o.column}</span>
                        <span className="text-muted-foreground tabular-nums">{o.outlierCount} outliers (IQR [{o.iqrLower}, {o.iqrUpper}])</span>
                      </div>
                    ))}
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </>
      )}

      {execResult && (
        <Card className="border-[#059669]/30 bg-[#059669]/5">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-[#059669]">
              <ShieldCheck className="h-5 w-5" /> Preprocessing Pipeline Executed (Leak-Free)
            </CardTitle>
            <CardDescription>{execResult.leakagePrevention}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-xs">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 tabular-nums">
              <div className="rounded-xl bg-card border p-3"><span className="text-muted-foreground">Input Features</span><div className="text-lg font-bold">{execResult.inputFeatureCount}</div></div>
              <div className="rounded-xl bg-card border p-3"><span className="text-muted-foreground">Encoded Features</span><div className="text-lg font-bold text-[#2563EB]">{execResult.transformedFeatureCount}</div></div>
              <div className="rounded-xl bg-card border p-3"><span className="text-muted-foreground">Train Fitted Rows</span><div className="text-lg font-bold">{execResult.trainRowsFitted}</div></div>
              <div className="rounded-xl bg-card border p-3"><span className="text-muted-foreground">Val Transformed Rows</span><div className="text-lg font-bold">{execResult.validationRowsTransformed}</div></div>
            </div>
            <div>
              <div className="font-semibold mb-1.5">Transformed ColumnTransformer Output Columns (preview)</div>
              <div className="flex flex-wrap gap-1.5">
                {execResult.transformedFeatureNames?.map((n) => (
                  <Badge key={n} className="font-mono text-[10px]">{n}</Badge>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
