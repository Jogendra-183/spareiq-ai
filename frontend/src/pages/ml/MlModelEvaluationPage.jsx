import React, { useEffect, useState } from 'react'
import { BarChart3, Info } from 'lucide-react'
import {
  ResponsiveContainer, LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend
} from 'recharts'
import { mlApi } from '@/services/api'
import { PageLoader, ErrorState, EmptyState } from '@/components/ui/state-views'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Select } from '@/components/ui/input'
import { ChartCard } from '@/components/charts/ChartCard'

export default function MlModelEvaluationPage() {
  const [models, setModels] = useState([])
  const [selectedModelId, setSelectedModelId] = useState('')
  const [detail, setDetail] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const loadModels = async () => {
    setLoading(true)
    try {
      const list = await mlApi.listModels(undefined, false)
      setModels(list || [])
      if (list?.length) {
        setSelectedModelId(list[0].modelId)
        setDetail(await mlApi.getModel(list[0].modelId))
      }
    } catch (err) {
      setError(err.response?.data?.message || err.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadModels()
  }, [])

  const onSelectModel = async (id) => {
    setSelectedModelId(id)
    const d = await mlApi.getModel(id)
    setDetail(d)
  }

  if (loading) return <PageLoader />
  if (error) return <ErrorState message={error} onRetry={loadModels} />
  if (!models.length) {
    return <EmptyState title="No Trained Models Yet" description="Train a model on the Model Training page to inspect real evaluation metrics and charts." />
  }

  const sameTaskModels = models.filter((m) => m.taskType === detail?.taskType)
  const metrics = detail?.metrics || {}
  const cm = metrics.confusionMatrix

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-[#2563EB]/10 p-2.5 text-[#2563EB]">
              <BarChart3 className="h-5 w-5" />
            </div>
            <div>
              <CardTitle className="text-base">Model Evaluation &amp; Comparison</CardTitle>
              <CardDescription>Task-appropriate metrics, actual-vs-predicted curves, residuals &amp; feature importance</CardDescription>
            </div>
          </div>
          <Select value={selectedModelId} onChange={(e) => onSelectModel(e.target.value)}>
            {models.map((m) => (
              <option key={m.modelId} value={m.modelId}>
                [{m.taskType}] {m.algorithm} ({m.status})
              </option>
            ))}
          </Select>
        </CardHeader>
      </Card>

      {detail && (
        <>
          {/* Validation Note */}
          <Card className="border-[#2563EB]/30 bg-[#2563EB]/5">
            <CardContent className="p-4 flex items-start gap-2.5 text-xs">
              <Info className="h-4 w-4 text-[#2563EB] shrink-0 mt-0.5" />
              <div>
                <strong>{detail.algorithm}</strong> ({detail.modelType}) • {detail.validationNote}
              </div>
            </CardContent>
          </Card>

          {/* Metrics Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-5 gap-4">
            {Object.entries(metrics)
              .filter(([, v]) => typeof v === 'number')
              .map(([k, v]) => (
                <Card key={k}>
                  <CardContent className="p-4">
                    <div className="text-xs text-muted-foreground uppercase">{k}</div>
                    <div className="text-2xl font-bold tabular-nums mt-1">{v}</div>
                  </CardContent>
                </Card>
              ))}
          </div>

          {/* Regression Charts: Actual vs Predicted + Residuals */}
          {detail.actualVsPredicted?.length > 0 && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <ChartCard title="Actual vs Predicted (Validation Holdout)" description="Chronological test period comparison">
                <div className="h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={detail.actualVsPredicted}>
                      <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                      <XAxis dataKey="label" tick={{ fontSize: 10 }} interval="preserveStartEnd" />
                      <YAxis tick={{ fontSize: 11 }} />
                      <Tooltip />
                      <Legend />
                      <Line type="monotone" dataKey="actual" name="Actual" stroke="#2563EB" strokeWidth={2.5} dot={{ r: 2.5 }} />
                      <Line type="monotone" dataKey="predicted" name="Predicted" stroke="#0D9488" strokeWidth={2} strokeDasharray="5 4" dot={{ r: 2.5 }} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </ChartCard>

              <ChartCard title="Residual Analysis (Actual - Predicted)" description="Prediction error distribution across validation points">
                <div className="h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={detail.residuals}>
                      <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                      <XAxis dataKey="label" tick={{ fontSize: 10 }} interval="preserveStartEnd" />
                      <YAxis tick={{ fontSize: 11 }} />
                      <Tooltip />
                      <Bar dataKey="residual" name="Residual" fill="#D97706" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </ChartCard>
            </div>
          )}

          {/* Classification Confusion Matrix */}
          {cm && (
            <Card>
              <CardHeader>
                <CardTitle>Confusion Matrix (Validation Holdout)</CardTitle>
                <CardDescription>Rows = Actual class • Columns = Predicted class</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="overflow-x-auto">
                  <table className="text-xs border border-border rounded-xl">
                    <thead className="bg-muted/60">
                      <tr>
                        <th className="p-2.5 text-left">Actual \ Pred</th>
                        {cm.labels.map((l) => <th key={l} className="p-2.5 text-center font-mono">{l}</th>)}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border tabular-nums">
                      {cm.matrix.map((row, ri) => (
                        <tr key={ri}>
                          <td className="p-2.5 font-mono font-semibold bg-muted/30">{cm.labels[ri]}</td>
                          {row.map((val, ci) => (
                            <td key={ci} className={`p-2.5 text-center font-bold ${ri === ci ? 'bg-[#059669]/10 text-[#059669]' : ''}`}>
                              {val}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Clustering Distribution */}
          {metrics.clusterDistribution && (
            <ChartCard title="Cluster Distribution" description={`K-Means (Silhouette Score: ${metrics.silhouetteScore})`}>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={metrics.clusterDistribution}>
                    <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                    <XAxis dataKey="cluster" tick={{ fontSize: 11 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar dataKey="count" name="Items" fill="#2563EB" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </ChartCard>
          )}

          {/* Feature Importance + Same-Task Comparison */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <ChartCard title="Feature Importance" description="Relative contribution of encoded features in trained model">
              {detail.featureImportance?.length ? (
                <div className="h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={detail.featureImportance} layout="vertical" margin={{ left: 30 }}>
                      <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                      <XAxis type="number" tick={{ fontSize: 11 }} />
                      <YAxis dataKey="feature" type="category" width={140} tick={{ fontSize: 11 }} />
                      <Tooltip />
                      <Bar dataKey="importance" name="Importance" fill="#0D9488" radius={[0, 6, 6, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="py-12 text-center text-xs text-muted-foreground">
                  Feature importance is not applicable for {detail.algorithm}.
                </div>
              )}
            </ChartCard>

            <Card>
              <CardHeader>
                <CardTitle>Same-Task Model Comparison ({detail.taskType})</CardTitle>
                <CardDescription>Comparing models evaluated with matching task metrics</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="overflow-x-auto rounded-xl border border-border">
                  <table className="w-full text-xs">
                    <thead className="bg-muted/60 text-muted-foreground text-[10px] uppercase">
                      <tr>
                        <th className="p-2.5 text-left">Algorithm</th>
                        <th className="p-2.5 text-left">Metrics</th>
                        <th className="p-2.5 text-center">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border tabular-nums">
                      {sameTaskModels.map((m) => (
                        <tr key={m.modelId} onClick={() => onSelectModel(m.modelId)} className="cursor-pointer hover:bg-muted/40">
                          <td className="p-2.5 font-semibold">{m.algorithm}</td>
                          <td className="p-2.5">
                            {Object.entries(m.metrics || {})
                              .filter(([, v]) => typeof v === 'number')
                              .map(([k, v]) => `${k.toUpperCase()}=${v}`)
                              .join(' • ')}
                          </td>
                          <td className="p-2.5 text-center"><Badge status={m.status === 'ACTIVE' ? 'HEALTHY' : 'MEDIUM'}>{m.status}</Badge></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </div>
  )
}
