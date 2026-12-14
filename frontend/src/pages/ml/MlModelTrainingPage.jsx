import React, { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { toast } from 'sonner'
import { PlayCircle, CheckCircle2, AlertCircle, BarChart3 } from 'lucide-react'
import { mlApi } from '@/services/api'
import { PageLoader, ErrorState } from '@/components/ui/state-views'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input, Select } from '@/components/ui/input'

const OBJECTIVES = [
  { key: 'DEMAND_FORECASTING', label: 'A. Spare Parts Demand Forecasting (Regression / Time-Series)' },
  { key: 'SHORTAGE_RISK', label: 'B. Spare Parts Shortage Risk Prediction (Classification)' },
  { key: 'MAINTENANCE_PRIORITY', label: 'C. Machine Maintenance Prioritization (Classification)' },
  { key: 'OVERSTOCK_CLUSTERING', label: 'D. Overstock & Slow-Moving Detection (K-Means Clustering)' },
  { key: 'SUPPLIER_RISK', label: 'E. Supplier Delivery Risk Analysis (Clustering)' },
]

const STATUS_STEPS = [
  'Preparing Dataset',
  'Preprocessing',
  'Training',
  'Evaluating',
  'Saving Model',
  'Completed',
]

export default function MlModelTrainingPage() {
  const [datasets, setDatasets] = useState([])
  const [datasetId, setDatasetId] = useState('')
  const [taskType, setTaskType] = useState('DEMAND_FORECASTING')
  const [analysis, setAnalysis] = useState(null)
  const [selectedFeatures, setSelectedFeatures] = useState([])
  const [selectedAlgos, setSelectedAlgos] = useState([])
  const [hyperparams, setHyperparams] = useState({ nEstimators: 120, maxDepth: 6, learningRate: 0.08, nClusters: 3 })
  const [trainSplit, setTrainSplit] = useState(0.78)
  const [job, setJob] = useState(null)
  const [jobResults, setJobResults] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const pollRef = useRef(null)
  const navigate = useNavigate()

  const loadTaskMetadata = async (dsId, task) => {
    const res = await mlApi.analyzePreprocessing({ datasetId: dsId, taskType: task })
    setAnalysis(res)
    setSelectedFeatures(res.defaultFeatures || [])
    setSelectedAlgos(res.recommendedAlgorithms || [])
  }

  useEffect(() => {
    mlApi
      .listDatasets()
      .then(async (list) => {
        setDatasets(list || [])
        const ds = list?.[0]?.datasetId || ''
        setDatasetId(ds)
        if (ds) await loadTaskMetadata(ds, taskType)
      })
      .catch((err) => setError(err.response?.data?.message || err.message))
      .finally(() => setLoading(false))

    return () => {
      if (pollRef.current) clearInterval(pollRef.current)
    }
  }, [])

  const onSelectTaskOrDataset = async (nextDs, nextTask) => {
    setDatasetId(nextDs)
    setTaskType(nextTask)
    setJob(null)
    setJobResults(null)
    try {
      await loadTaskMetadata(nextDs, nextTask)
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to inspect task features')
    }
  }

  const toggleItem = (list, setList, val) => {
    setList(list.includes(val) ? list.filter((x) => x !== val) : [...list, val])
  }

  const startTraining = async () => {
    if (!selectedFeatures.length || !selectedAlgos.length) {
      toast.error('Select at least one feature and one algorithm')
      return
    }
    setJobResults(null)
    try {
      const started = await mlApi.startTraining({
        datasetId,
        taskType,
        targetColumn: analysis?.targetColumn,
        features: selectedFeatures,
        algorithms: selectedAlgos,
        hyperparameters: {
          nEstimators: Number(hyperparams.nEstimators),
          maxDepth: Number(hyperparams.maxDepth),
          learningRate: Number(hyperparams.learningRate),
          nClusters: Number(hyperparams.nClusters),
        },
        trainSplitRatio: Number(trainSplit),
        autoActivate: true,
      })
      setJob(started)
      if (pollRef.current) clearInterval(pollRef.current)

      pollRef.current = setInterval(async () => {
        try {
          const st = await mlApi.trainingStatus(started.jobId)
          setJob(st)
          if (st.status === 'Completed' || st.status === 'Failed') {
            clearInterval(pollRef.current)
            const full = await mlApi.trainingResults(started.jobId)
            setJob(full)
            setJobResults(full.results)
            if (st.status === 'Completed') {
              toast.success('Training completed and best model activated in Joblib + PostgreSQL')
            } else {
              toast.error(st.error || 'Training failed')
            }
          }
        } catch {
          clearInterval(pollRef.current)
        }
      }, 600)
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to start training')
    }
  }

  const activateCandidate = async (modelId) => {
    try {
      await mlApi.activateModel(modelId)
      toast.success(`Activated model ${modelId}`)
      if (job?.jobId) {
        const full = await mlApi.trainingResults(job.jobId)
        setJobResults(full.results)
      }
    } catch {
      toast.error('Activation failed')
    }
  }

  if (loading) return <PageLoader />
  if (error) return <ErrorState message={error} />

  const isRunning = job && !['Completed', 'Failed'].includes(job.status)

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <PlayCircle className="h-5 w-5 text-[#2563EB]" /> ML Model Training Studio
          </CardTitle>
          <CardDescription>
            Configure dataset, prediction objective, features, candidate algorithms &amp; hyperparameters — executes real Scikit-learn / XGBoost / K-Means training
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5 text-xs">
          {/* 1-3: Dataset, Objective, Target */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="font-semibold block mb-1">1. Dataset</label>
              <Select className="w-full" value={datasetId} onChange={(e) => onSelectTaskOrDataset(e.target.value, taskType)}>
                {datasets.map((d) => <option key={d.datasetId} value={d.datasetId}>{d.filename}</option>)}
              </Select>
            </div>
            <div>
              <label className="font-semibold block mb-1">2. Prediction Objective</label>
              <Select className="w-full" value={taskType} onChange={(e) => onSelectTaskOrDataset(datasetId, e.target.value)}>
                {OBJECTIVES.map((o) => <option key={o.key} value={o.key}>{o.label}</option>)}
              </Select>
            </div>
            <div>
              <label className="font-semibold block mb-1">3. Target Column</label>
              <Input readOnly value={analysis?.targetColumn || 'Unsupervised Clustering'} className="font-mono bg-muted/50" />
            </div>
          </div>

          {/* 4: Input Features */}
          <div>
            <div className="font-semibold mb-2">4. Input Features ({selectedFeatures.length} selected)</div>
            <div className="flex flex-wrap gap-1.5">
              {analysis?.availableFeatures?.map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => toggleItem(selectedFeatures, setSelectedFeatures, f)}
                  className={`rounded-xl border px-2.5 py-1 font-mono transition-colors ${
                    selectedFeatures.includes(f)
                      ? 'border-[#2563EB] bg-[#2563EB]/10 text-[#2563EB] font-semibold'
                      : 'border-border text-muted-foreground hover:bg-muted'
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>
          </div>

          {/* 5 & 6: Candidate Algorithms & Hyperparameters */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div>
              <div className="font-semibold mb-2">5. Recommended Candidate Algorithms</div>
              <div className="flex flex-wrap gap-2">
                {analysis?.recommendedAlgorithms?.map((alg) => (
                  <button
                    key={alg}
                    type="button"
                    onClick={() => toggleItem(selectedAlgos, setSelectedAlgos, alg)}
                    className={`rounded-xl border px-3 py-2 font-medium transition-colors ${
                      selectedAlgos.includes(alg)
                        ? 'border-[#0D9488] bg-[#0D9488]/10 text-[#0D9488] font-semibold'
                        : 'border-border text-muted-foreground hover:bg-muted'
                    }`}
                  >
                    {alg}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <label className="font-semibold block mb-1">Estimators</label>
                <Input type="number" min="20" max="500" value={hyperparams.nEstimators} onChange={(e) => setHyperparams({ ...hyperparams, nEstimators: e.target.value })} />
              </div>
              <div>
                <label className="font-semibold block mb-1">Max Depth</label>
                <Input type="number" min="2" max="20" value={hyperparams.maxDepth} onChange={(e) => setHyperparams({ ...hyperparams, maxDepth: e.target.value })} />
              </div>
              <div>
                <label className="font-semibold block mb-1">Learning Rate</label>
                <Input type="number" step="0.01" min="0.01" max="0.5" value={hyperparams.learningRate} onChange={(e) => setHyperparams({ ...hyperparams, learningRate: e.target.value })} />
              </div>
              <div>
                <label className="font-semibold block mb-1">Train Split</label>
                <Input type="number" step="0.05" min="0.6" max="0.9" value={trainSplit} onChange={(e) => setTrainSplit(e.target.value)} />
              </div>
            </div>
          </div>

          <div className="flex justify-end pt-2 border-t border-border">
            <Button onClick={startTraining} disabled={Boolean(isRunning)}>
              <PlayCircle className="h-4 w-4" />
              {isRunning ? `Training (${job.status})...` : 'Start Real ML Training'}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Live Backend Training Progress */}
      {job && (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-3">
            <div>
              <CardTitle>Training Pipeline Status — {job.jobId}</CardTitle>
              <CardDescription>Real-time execution state from Python FastAPI backend</CardDescription>
            </div>
            <Badge status={job.status === 'Completed' ? 'HEALTHY' : job.status === 'Failed' ? 'CRITICAL' : 'MEDIUM'}>
              {job.status} ({job.progressPct}%)
            </Badge>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="h-2.5 w-full rounded-full bg-muted overflow-hidden">
              <motion.div
                animate={{ width: `${job.progressPct || 0}%` }}
                transition={{ duration: 0.3 }}
                className={`h-full rounded-full ${job.status === 'Failed' ? 'bg-[#DC2626]' : 'bg-gradient-to-r from-[#2563EB] to-[#06B6D4]'}`}
              />
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-6 gap-2 text-[11px]">
              {STATUS_STEPS.map((st) => {
                const active = job.status === st
                const idxCur = STATUS_STEPS.indexOf(job.status)
                const idxStep = STATUS_STEPS.indexOf(st)
                const done = job.status === 'Completed' || (idxCur > idxStep)
                return (
                  <div
                    key={st}
                    className={`rounded-xl border px-2.5 py-2 text-center font-medium ${
                      active
                        ? 'border-[#2563EB] bg-[#2563EB]/10 text-[#2563EB]'
                        : done
                        ? 'border-[#059669]/30 bg-[#059669]/10 text-[#059669]'
                        : 'border-border text-muted-foreground'
                    }`}
                  >
                    {st}
                  </div>
                )
              })}
            </div>

            {job.error && (
              <div className="rounded-xl border border-[#DC2626]/30 bg-[#DC2626]/5 p-3 text-xs text-[#DC2626] flex items-center gap-2">
                <AlertCircle className="h-4 w-4 shrink-0" /> {job.error}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Trained Candidate Comparison */}
      {jobResults && (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-[#059669]" /> Trained Models Comparison</CardTitle>
              <CardDescription>
                {jobResults.validationStrategy} • Train rows: {jobResults.trainRows} • Validation rows: {jobResults.validationRows}
              </CardDescription>
            </div>
            <Button variant="outline" size="sm" onClick={() => navigate('/ml/evaluation')}>
              <BarChart3 className="h-3.5 w-3.5" /> Inspect Evaluation Charts
            </Button>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto rounded-xl border border-border">
              <table className="w-full text-xs">
                <thead className="bg-muted/60 text-muted-foreground uppercase text-[10px]">
                  <tr>
                    <th className="p-3 text-left">Model ID</th>
                    <th className="p-3 text-left">Algorithm</th>
                    <th className="p-3 text-left">Evaluation Metrics</th>
                    <th className="p-3 text-center">Status</th>
                    <th className="p-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border tabular-nums">
                  {jobResults.models?.map((m) => (
                    <tr key={m.modelId}>
                      <td className="p-3 font-mono font-semibold">{m.modelId}</td>
                      <td className="p-3 font-semibold">{m.algorithm}</td>
                      <td className="p-3">
                        <div className="flex flex-wrap gap-1.5">
                          {Object.entries(m.metrics || {})
                            .filter(([, v]) => typeof v === 'number')
                            .map(([k, v]) => (
                              <span key={k} className="rounded-md bg-muted px-2 py-0.5 text-[11px]">
                                {k.toUpperCase()}: <strong>{v}</strong>
                              </span>
                            ))}
                        </div>
                      </td>
                      <td className="p-3 text-center"><Badge status={m.status === 'ACTIVE' ? 'HEALTHY' : 'MEDIUM'}>{m.status}</Badge></td>
                      <td className="p-3 text-right">
                        {m.status !== 'ACTIVE' && (
                          <Button size="sm" variant="outline" onClick={() => activateCandidate(m.modelId)}>
                            Set Active
                          </Button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
