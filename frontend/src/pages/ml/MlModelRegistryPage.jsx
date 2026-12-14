import React, { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { Archive, CheckCircle2, RefreshCw } from 'lucide-react'
import { mlApi } from '@/services/api'
import { PageLoader, ErrorState, EmptyState } from '@/components/ui/state-views'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Select } from '@/components/ui/input'

export default function MlModelRegistryPage() {
  const [models, setModels] = useState([])
  const [taskFilter, setTaskFilter] = useState('ALL')
  const [includeArchived, setIncludeArchived] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const load = () => {
    setLoading(true)
    mlApi
      .listModels(taskFilter === 'ALL' ? undefined : taskFilter, includeArchived)
      .then(setModels)
      .catch((err) => setError(err.response?.data?.message || err.message))
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    load()
  }, [taskFilter, includeArchived])

  const activate = async (id) => {
    try {
      await mlApi.activateModel(id)
      toast.success(`Model ${id} set to ACTIVE`)
      load()
    } catch {
      toast.error('Activation failed')
    }
  }

  const archive = async (id) => {
    try {
      await mlApi.archiveModel(id)
      toast.success(`Model ${id} archived`)
      load()
    } catch {
      toast.error('Archive failed')
    }
  }

  const retrain = async (id) => {
    try {
      const job = await mlApi.retrainModel(id)
      toast.success(`Retraining job started: ${job.jobId}`)
      setTimeout(load, 1500)
    } catch {
      toast.error('Retrain failed')
    }
  }

  if (loading) return <PageLoader />
  if (error) return <ErrorState message={error} onRetry={load} />

  return (
    <div className="space-y-5">
      <Card>
        <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-[#2563EB]/10 p-2.5 text-[#2563EB]">
              <Archive className="h-5 w-5" />
            </div>
            <div>
              <CardTitle className="text-base">ML Model Registry ({models.length})</CardTitle>
              <CardDescription>
                Manage Joblib-persisted models &amp; ColumnTransformer pipelines across PostgreSQL metadata
              </CardDescription>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <Select value={taskFilter} onChange={(e) => setTaskFilter(e.target.value)}>
              <option value="ALL">All Tasks</option>
              <option value="DEMAND_FORECASTING">Demand Forecasting</option>
              <option value="SHORTAGE_RISK">Shortage Risk</option>
              <option value="MAINTENANCE_PRIORITY">Maintenance Priority</option>
              <option value="OVERSTOCK_CLUSTERING">Overstock Clustering</option>
              <option value="SUPPLIER_RISK">Supplier Risk</option>
            </Select>
            <label className="inline-flex items-center gap-1.5 text-xs">
              <input type="checkbox" checked={includeArchived} onChange={(e) => setIncludeArchived(e.target.checked)} />
              Show Archived
            </label>
          </div>
        </CardHeader>
      </Card>

      {models.length === 0 ? (
        <EmptyState title="No Models in Registry" description="Train a model on the Model Training page to register it here." />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {models.map((m) => (
            <Card key={m.modelId} className="flex flex-col justify-between">
              <CardHeader className="pb-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-[11px] font-mono text-muted-foreground">{m.modelId}</div>
                    <CardTitle className="text-sm mt-0.5">{m.algorithm} — {m.taskType.replace('_', ' ')}</CardTitle>
                  </div>
                  <Badge status={m.status === 'ACTIVE' ? 'HEALTHY' : m.status === 'ARCHIVED' ? 'WARNING' : 'MEDIUM'}>
                    {m.status}
                  </Badge>
                </div>
                <CardDescription>
                  Dataset: {m.datasetName} • Target: {m.targetColumn || 'Unsupervised'} • Trained: {m.trainedAt?.replace('T', ' ').slice(0, 16)}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3 text-xs">
                <div className="flex flex-wrap gap-1.5">
                  {Object.entries(m.metrics || {})
                    .filter(([, v]) => typeof v === 'number')
                    .map(([k, v]) => (
                      <span key={k} className="rounded-lg bg-muted px-2.5 py-1 tabular-nums">
                        {k.toUpperCase()}: <strong>{v}</strong>
                      </span>
                    ))}
                </div>
                <div className="text-[11px] text-muted-foreground">
                  Features ({m.features?.length || 0}): <span className="font-mono">{m.features?.slice(0, 6).join(', ')}{m.features?.length > 6 ? '...' : ''}</span>
                </div>
                <div className="flex flex-wrap justify-end gap-2 pt-2 border-t border-border">
                  {m.status !== 'ACTIVE' && m.status !== 'ARCHIVED' && (
                    <Button size="sm" onClick={() => activate(m.modelId)}>
                      <CheckCircle2 className="h-3.5 w-3.5" /> Activate
                    </Button>
                  )}
                  <Button size="sm" variant="outline" onClick={() => retrain(m.modelId)}>
                    <RefreshCw className="h-3.5 w-3.5" /> Retrain
                  </Button>
                  {m.status !== 'ARCHIVED' && (
                    <Button size="sm" variant="outline" onClick={() => archive(m.modelId)}>
                      Archive
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
