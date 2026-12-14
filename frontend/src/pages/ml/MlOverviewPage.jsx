import React, { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  BrainCircuit, CheckCircle2, PlayCircle, Table2, Sliders, Crosshair,
  Archive, BarChart3, Lightbulb, Sparkles, Clock
} from 'lucide-react'
import { mlApi } from '@/services/api'
import { PageLoader, ErrorState } from '@/components/ui/state-views'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { AnimatedNumber } from '@/components/ui/motion'

export default function MlOverviewPage() {
  const [health, setHealth] = useState(null)
  const [summary, setSummary] = useState(null)
  const [datasets, setDatasets] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const navigate = useNavigate()

  const load = () => {
    setLoading(true)
    setError(null)
    Promise.all([mlApi.health(), mlApi.analyticsSummary(), mlApi.listDatasets()])
      .then(([h, s, d]) => {
        setHealth(h)
        setSummary(s)
        setDatasets(d || [])
      })
      .catch((err) => setError(err.response?.data?.message || err.message))
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    load()
  }, [])

  if (loading) return <PageLoader />
  if (error) return <ErrorState message={error} onRetry={load} />

  const quickLinks = [
    { label: 'Dataset Explorer', desc: 'Upload Excel/CSV & inspect joins', to: '/ml/datasets', icon: Table2 },
    { label: 'Data Preprocessing', desc: 'Scikit-learn pipelines & scaling', to: '/ml/preprocessing', icon: Sliders },
    { label: 'Model Training', desc: 'Train RF, XGBoost, GB & K-Means', to: '/ml/training', icon: PlayCircle },
    { label: 'Model Evaluation', desc: 'RMSE, R², F1, Confusion Matrix', to: '/ml/evaluation', icon: BarChart3 },
    { label: 'Predictions', desc: 'Run active saved models', to: '/ml/predictions', icon: Crosshair },
    { label: 'Model Registry', desc: 'Activate, retrain & archive', to: '/ml/registry', icon: Archive },
    { label: 'ML Insights', desc: 'Ollama explanation of ML outputs', to: '/ml/insights', icon: Lightbulb },
  ]

  return (
    <div className="space-y-6">
      {/* ML Engine Status Header */}
      <Card className="border-[#2563EB]/25 bg-gradient-to-r from-[#2563EB]/5 via-cyan-500/5 to-transparent">
        <CardContent className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#2563EB] to-[#06B6D4] text-white shadow-md">
              <BrainCircuit className="h-5 w-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-bold text-foreground">ML Intelligence &amp; Model Training Engine</h2>
                <Badge status={health?.status === 'UP' ? 'HEALTHY' : 'CRITICAL'}>
                  Python FastAPI: {health?.status || 'UNKNOWN'}
                </Badge>
                {health?.xgboostAvailable && <Badge status="MEDIUM">XGBoost Ready</Badge>}
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                Dataset-driven Scikit-learn, XGBoost, Croston SBA, and K-Means pipelines persisted with Joblib and indexed in PostgreSQL.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2 shrink-0">
            <Button variant="outline" size="sm" onClick={() => navigate('/ml/datasets')}>
              <Table2 className="h-3.5 w-3.5" /> Explore Dataset
            </Button>
            <Button size="sm" onClick={() => navigate('/ml/training')}>
              <PlayCircle className="h-3.5 w-3.5" /> Train Models
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* 5 Model Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <Card><CardContent className="p-4">
          <div className="text-xs text-muted-foreground">Total Trained Models</div>
          <div className="text-2xl font-bold tabular-nums mt-1"><AnimatedNumber value={Number(summary?.totalTrainedModels ?? 0)} /></div>
          <div className="text-[11px] text-muted-foreground mt-1">{datasets.length} registered dataset(s)</div>
        </CardContent></Card>
        <Card><CardContent className="p-4">
          <div className="text-xs text-muted-foreground">Active ML Models</div>
          <div className="text-2xl font-bold text-[#059669] tabular-nums mt-1"><AnimatedNumber value={Number(summary?.activeModelsCount ?? 0)} /></div>
          <div className="text-[11px] text-muted-foreground mt-1">Ready for inference</div>
        </CardContent></Card>
        <Card><CardContent className="p-4">
          <div className="text-xs text-muted-foreground">Latest Training Date</div>
          <div className="text-sm font-bold tabular-nums mt-2 flex items-center gap-1.5">
            <Clock className="h-3.5 w-3.5 text-[#2563EB]" />
            {summary?.latestTrainingDate ? summary.latestTrainingDate.replace('T', ' ').slice(0, 16) : 'Not trained yet'}
          </div>
        </CardContent></Card>
        <Card><CardContent className="p-4">
          <div className="text-xs text-muted-foreground">Best Model Performance</div>
          <div className="text-xs font-bold text-[#2563EB] mt-2 leading-snug">{summary?.bestModelPerformance || 'Train a model to evaluate'}</div>
        </CardContent></Card>
        <Card><CardContent className="p-4">
          <div className="text-xs text-muted-foreground">Predictions Generated</div>
          <div className="text-2xl font-bold text-[#0D9488] tabular-nums mt-1"><AnimatedNumber value={Number(summary?.predictionsGenerated ?? 0)} /></div>
          <div className="text-[11px] text-muted-foreground mt-1">Persisted snapshots</div>
        </CardContent></Card>
      </div>

      {/* Active Models List */}
      <Card>
        <CardHeader>
          <CardTitle>Active Production ML Models</CardTitle>
          <CardDescription>Currently deployed Joblib models serving live SpareIQ predictions</CardDescription>
        </CardHeader>
        <CardContent>
          {(!summary?.activeModels || summary.activeModels.length === 0) ? (
            <div className="rounded-xl border border-dashed border-border p-8 text-center text-xs text-muted-foreground space-y-3">
              <p>No active ML models trained yet. Start a training job to persist and activate your first model.</p>
              <Button size="sm" onClick={() => navigate('/ml/training')}>
                <PlayCircle className="h-3.5 w-3.5" /> Start Model Training
              </Button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {summary.activeModels.map((m) => (
                <div key={m.modelId} className="rounded-xl border border-border bg-background/70 p-4 text-xs space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-foreground">{m.taskType.replace('_', ' ')}</span>
                    <Badge status="HEALTHY"><CheckCircle2 className="h-3 w-3" /> ACTIVE</Badge>
                  </div>
                  <div className="font-bold text-sm text-[#2563EB]">{m.algorithm}</div>
                  <div className="font-mono text-[11px] text-muted-foreground">{m.modelId}</div>
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {Object.entries(m.metrics || {})
                      .filter(([, v]) => typeof v === 'number')
                      .slice(0, 4)
                      .map(([k, v]) => (
                        <span key={k} className="rounded-md bg-muted px-2 py-0.5 text-[11px] tabular-nums">
                          {k.toUpperCase()}: <strong>{v}</strong>
                        </span>
                      ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* ML Workflow Navigation Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {quickLinks.map((ql) => {
          const Icon = ql.icon
          return (
            <button
              key={ql.to}
              onClick={() => navigate(ql.to)}
              className="text-left rounded-2xl border border-border bg-card p-4 shadow-card hover:shadow-card-hover hover:border-[#2563EB]/45 transition-all space-y-2"
            >
              <div className="rounded-xl bg-[#2563EB]/10 p-2.5 text-[#2563EB] w-fit">
                <Icon className="h-4 w-4" />
              </div>
              <div className="text-sm font-semibold text-foreground">{ql.label}</div>
              <div className="text-xs text-muted-foreground">{ql.desc}</div>
            </button>
          )
        })}
      </div>
    </div>
  )
}
