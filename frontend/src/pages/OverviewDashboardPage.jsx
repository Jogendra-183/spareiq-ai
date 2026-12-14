import React, { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import {
  Package, AlertTriangle, Cpu, Truck, ArrowLeft, ArrowRight, EyeOff, BrainCircuit, PlayCircle, Crosshair
} from 'lucide-react'
import {
  dashboardApi, forecastApi, maintenanceApi, mlApi, overstockApi, shortageApi, sparePartsApi, supplierApi
} from '@/services/api'
import { useAuth } from '@/context/AuthContext'
import { cleanPoLabel, formatCurrency } from '@/lib/utils'
import { StaggerContainer, StaggerItem } from '@/components/ui/motion'
import { PageLoader, ErrorState } from '@/components/ui/state-views'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import HeroHeader from '@/components/dashboard/HeroHeader'
import GlobalFilters from '@/components/dashboard/GlobalFilters'
import KPICard from '@/components/dashboard/KPICard'
import DemandForecastChart from '@/components/dashboard/DemandForecastChart'
import InventoryHealthChart from '@/components/dashboard/InventoryHealthChart'
import PrioritizedAlerts from '@/components/dashboard/PrioritizedAlerts'
import AIOperationalInsights from '@/components/dashboard/AIOperationalInsights'
import QuickActions from '@/components/dashboard/QuickActions'
import DashboardCustomizer from '@/components/dashboard/DashboardCustomizer'

const DEFAULT_FILTERS = {
  dateRange: '12m',
  machineCode: 'ALL',
  category: 'ALL',
  supplierName: 'ALL',
  criticality: 'ALL',
}

const DEFAULT_PREFS = {
  density: 'comfortable',
  widgets: [
    { id: 'kpis', title: 'Primary KPI Row', visible: true, span: 12, resizable: false },
    { id: 'demand_forecast', title: 'Demand Forecast Chart', visible: true, span: 5, resizable: true },
    { id: 'inventory_health', title: 'Inventory Health Donut', visible: true, span: 4, resizable: true },
    { id: 'prioritized_alerts', title: 'Prioritized Alerts Feed', visible: true, span: 3, resizable: true },
    { id: 'ai_insights', title: 'AI Operational Insight', visible: true, span: 6, resizable: true },
    { id: 'quick_actions', title: 'Quick Actions Panel', visible: true, span: 6, resizable: true },
    { id: 'ml_intelligence', title: 'ML Intelligence & Active Models', visible: true, span: 12, resizable: true },
    { id: 'overstock_widget', title: 'Overstock & Dead Stock Summary', visible: false, span: 6, resizable: true },
    { id: 'machine_risk_widget', title: 'Top High-Risk Machines', visible: false, span: 6, resizable: true },
  ],
}

const SPAN_CLASS = {
  3: 'col-span-12 lg:col-span-3',
  4: 'col-span-12 lg:col-span-4',
  5: 'col-span-12 lg:col-span-5',
  6: 'col-span-12 lg:col-span-6',
  8: 'col-span-12 lg:col-span-8',
  12: 'col-span-12',
}

export default function OverviewDashboardPage() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const userKey = user?.username || 'default'

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [bundle, setBundle] = useState(null)

  const [filters, setFilters] = useState(() => {
    try {
      const saved = localStorage.getItem(`spareiq_filter_preset_${userKey}`)
      return saved ? { ...DEFAULT_FILTERS, ...JSON.parse(saved) } : DEFAULT_FILTERS
    } catch {
      return DEFAULT_FILTERS
    }
  })

  const [prefs, setPrefs] = useState(() => {
    try {
      const saved = localStorage.getItem(`spareiq_dashboard_prefs_${userKey}`)
      return saved ? JSON.parse(saved) : DEFAULT_PREFS
    } catch {
      return DEFAULT_PREFS
    }
  })

  const [customizerOpen, setCustomizerOpen] = useState(false)
  const [editLayout, setEditLayout] = useState(false)

  const loadAll = () => {
    setLoading(true)
    setError(null)
    Promise.all([
      dashboardApi.getSummary(),
      sparePartsApi.list({ size: 200 }),
      shortageApi.summary('ALL'),
      maintenanceApi.summary(),
      supplierApi.performance(),
      forecastApi.summary(),
      overstockApi.summary(),
      mlApi.analyticsSummary().catch(() => null),
    ])
      .then(([dash, partsRes, shortages, maintenance, suppliers, forecast, overstock, mlSummary]) => {
        setBundle({
          dash,
          parts: partsRes.content || [],
          shortages,
          maintenance,
          suppliers,
          forecast,
          overstock,
          mlSummary,
        })
      })
      .catch((err) => setError(err.response?.data?.message || err.message))
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    loadAll()
  }, [])

  const categories = useMemo(() => {
    if (!bundle) return []
    return Array.from(new Set(bundle.parts.map((p) => p.category).filter(Boolean))).sort()
  }, [bundle])

  // Apply live client filters across real PostgreSQL records
  const filtered = useMemo(() => {
    if (!bundle) return null
    const { machineCode, category, supplierName, criticality, dateRange } = filters

    const parts = bundle.parts.filter((p) => {
      if (machineCode !== 'ALL' && p.compatibleMachineCode !== machineCode) return false
      if (category !== 'ALL' && p.category !== category) return false
      if (supplierName !== 'ALL' && p.supplierName !== supplierName) return false
      if (criticality !== 'ALL' && p.criticality !== criticality) return false
      return true
    })

    const partCodes = new Set(parts.map((p) => p.partCode))
    const shortageItems = (bundle.shortages?.items || []).filter((s) => partCodes.has(s.partCode))
    const criticalShortages = shortageItems.filter((s) => s.stockoutRisk === 'CRITICAL')

    const machines = (bundle.maintenance?.machinePriorities || []).filter((m) => {
      if (machineCode !== 'ALL' && m.machineCode !== machineCode) return false
      if (criticality !== 'ALL' && m.assetCriticality !== criticality) return false
      if ((category !== 'ALL' || supplierName !== 'ALL') && !m.associatedPartCodes?.some((c) => partCodes.has(c))) {
        return false
      }
      return true
    })
    const highRiskMachines = machines.filter((m) => m.ruleBasedRiskScore >= 60)

    const suppliers = (bundle.suppliers?.suppliers || []).filter((s) => {
      if (supplierName !== 'ALL' && s.supplierName !== supplierName) return false
      if ((machineCode !== 'ALL' || category !== 'ALL' || criticality !== 'ALL') && !s.suppliedPartCodes?.some((c) => partCodes.has(c))) {
        return false
      }
      return true
    })
    const delayedSuppliers = suppliers.filter((s) => s.delayedPoCount > 0 || (s.recordedOnTimeDeliveryRate != null && s.recordedOnTimeDeliveryRate < 80))

    // Slice forecast & consumption series based on dateRange
    const rawSeries = bundle.forecast?.aggregateMonthlySeries || []
    const sliceCount = dateRange === '30d' ? 6 : dateRange === '90d' ? 8 : dateRange === '6m' ? 10 : rawSeries.length
    const forecastSeries = rawSeries.slice(-sliceCount)

    const monthlyCons = bundle.dash?.monthlyConsumption || []
    let consumptionDeltaText = null
    let consumptionTrendPositive = true
    if (monthlyCons.length >= 2) {
      const last = monthlyCons[monthlyCons.length - 1].consumption
      const prev = monthlyCons[monthlyCons.length - 2].consumption || 1
      const pct = Math.round(((last - prev) / prev) * 1000) / 10
      consumptionDeltaText = `${pct >= 0 ? '+' : ''}${pct}%`
      consumptionTrendPositive = pct <= 0
    }

    // Build Prioritized Alerts feed from filtered real records
    const alerts = []
    criticalShortages.slice(0, 3).forEach((s) => {
      alerts.push({
        id: `al-short-${s.partCode}`,
        category: 'SHORTAGE',
        severity: 'CRITICAL',
        headline: `${s.partCode} — ${s.partName}`,
        summary: `Stockout risk (${s.availableStock} avail) • Reorder ${s.recommendedReorderQty} • ${cleanPoLabel(s.openPoStatus)}`,
        tag: `${s.leadTimeDays}d lead`,
        targetPath: `/inventory/${s.partId}`,
      })
    })
    highRiskMachines.slice(0, 2).forEach((m) => {
      alerts.push({
        id: `al-mach-${m.machineCode}`,
        category: 'MACHINE_RISK',
        severity: m.ruleBasedRiskScore >= 75 ? 'CRITICAL' : 'HIGH',
        headline: `${m.machineCode} — ${m.machineName}`,
        summary: `Risk score: ${m.ruleBasedRiskScore}/100 • ${m.primaryFailureMode || 'Inspect promptly'}`,
        tag: m.maintenancePriority,
        targetPath: '/maintenance',
      })
    })
    const delayedPos = bundle.suppliers?.delayedPurchaseOrders || []
    delayedPos
      .filter((po) => supplierName === 'ALL' || po.supplierName === supplierName)
      .slice(0, 2)
      .forEach((po) => {
        alerts.push({
          id: `al-po-${po.poNumber}-${po.partCode}`,
          category: 'SUPPLIER_DELAY',
          severity: 'HIGH',
          headline: `Supplier ${po.supplierCode} — Delay`,
          summary: `${cleanPoLabel(po.poNumber)} (${po.partCode}) • ${po.delayDays ?? 0} days behind schedule`,
          tag: 'Delayed PO',
          targetPath: '/suppliers',
        })
      })

    const overstockItems = bundle.overstock?.items || []
    overstockItems
      .filter((o) => partCodes.has(o.partCode))
      .slice(0, 2)
      .forEach((o) => {
        alerts.push({
          id: `al-over-${o.partCode}`,
          category: 'OVERSTOCK',
          severity: 'MEDIUM',
          headline: `${o.partCode} — Overstock`,
          summary: `${o.availableStock} avail • ${o.excessQuantity} excess (${formatCurrency(o.excessInventoryValue)})`,
          tag: o.classification === 'NON_MOVING_DEAD_STOCK' ? 'Dead stock' : 'Slow moving',
          targetPath: `/inventory/${o.partId}`,
        })
      })

    return {
      parts,
      shortageItems,
      criticalShortages,
      machines,
      highRiskMachines,
      suppliers,
      delayedSuppliers,
      forecastSeries,
      monthlyCons,
      consumptionDeltaText,
      consumptionTrendPositive,
      alerts,
    }
  }, [bundle, filters])

  const savePrefs = () => {
    localStorage.setItem(`spareiq_dashboard_prefs_${userKey}`, JSON.stringify(prefs))
    toast.success('Personalized dashboard layout saved')
    setCustomizerOpen(false)
    setEditLayout(false)
  }

  const restoreDefaultPrefs = () => {
    localStorage.removeItem(`spareiq_dashboard_prefs_${userKey}`)
    setPrefs(DEFAULT_PREFS)
    toast.success('Restored default Command Center layout')
  }

  const saveFilterPreset = () => {
    localStorage.setItem(`spareiq_filter_preset_${userKey}`, JSON.stringify(filters))
    toast.success('Filter preset saved for your account')
  }

  const moveWidget = (idx, dir) => {
    setPrefs((prev) => {
      const next = [...prev.widgets]
      const target = idx + dir
      if (target < 0 || target >= next.length) return prev
      const [item] = next.splice(idx, 1)
      next.splice(target, 0, item)
      return { ...prev, widgets: next }
    })
  }

  const hideWidget = (id) => {
    setPrefs((prev) => ({
      ...prev,
      widgets: prev.widgets.map((w) => (w.id === id ? { ...w, visible: false } : w)),
    }))
  }

  if (loading) return <PageLoader cards={4} />
  if (error) return <ErrorState message={error} onRetry={loadAll} />
  if (!bundle || !filtered) return null

  const densityGap =
    prefs.density === 'compact' ? 'gap-3 space-y-3' : prefs.density === 'spacious' ? 'gap-6 space-y-6' : 'gap-4 space-y-4'

  const renderWidget = (w) => {
    switch (w.id) {
      case 'kpis':
        return (
          <StaggerContainer className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <StaggerItem>
              <KPICard
                id="parts"
                title="Spare Parts"
                value={filtered.parts.length}
                trendText={filtered.consumptionDeltaText}
                trendPositive={!filtered.consumptionTrendPositive}
                comparisonText="demand vs prior mo"
                icon={Package}
                tone="blue"
                compact={prefs.density === 'compact'}
                sparklineData={filtered.monthlyCons.slice(-7).map((m) => ({ v: m.consumption }))}
                onClick={() => navigate('/inventory')}
              />
            </StaggerItem>
            <StaggerItem>
              <KPICard
                id="shortages"
                title="Critical Shortages"
                value={filtered.criticalShortages.length}
                trendText={`${filtered.shortageItems.filter((s) => s.stockoutRisk === 'HIGH').length} high`}
                trendPositive={filtered.criticalShortages.length === 0}
                comparisonText={`of ${filtered.parts.length} parts`}
                icon={AlertTriangle}
                tone="red"
                compact={prefs.density === 'compact'}
                sparklineData={filtered.shortageItems.slice(0, 7).map((s) => ({ v: s.reorderPoint - s.availableStock }))}
                onClick={() => navigate('/shortages')}
              />
            </StaggerItem>
            <StaggerItem>
              <KPICard
                id="machines"
                title="High-Risk Machines"
                value={filtered.highRiskMachines.length}
                trendText={`${Math.round(filtered.machines.reduce((s, m) => s + m.ruleBasedRiskScore, 0) / Math.max(1, filtered.machines.length))}/100`}
                trendPositive={false}
                comparisonText="avg risk score"
                icon={Cpu}
                tone="orange"
                compact={prefs.density === 'compact'}
                sparklineData={filtered.machines.slice(0, 7).map((m) => ({ v: m.ruleBasedRiskScore }))}
                onClick={() => navigate('/maintenance')}
              />
            </StaggerItem>
            <StaggerItem>
              <KPICard
                id="suppliers"
                title="Delayed Suppliers"
                value={filtered.delayedSuppliers.length}
                trendText={`${bundle.suppliers?.delayedPurchaseOrders?.length || 0} POs`}
                trendPositive={filtered.delayedSuppliers.length === 0}
                comparisonText={`of ${filtered.suppliers.length} vendors`}
                icon={Truck}
                tone="purple"
                compact={prefs.density === 'compact'}
                sparklineData={filtered.suppliers.slice(0, 7).map((s) => ({ v: s.estimatedLeadTimeDays }))}
                onClick={() => navigate('/suppliers')}
              />
            </StaggerItem>
          </StaggerContainer>
        )
      case 'demand_forecast':
        return <DemandForecastChart series={filtered.forecastSeries} />
      case 'inventory_health':
        return <InventoryHealthChart parts={filtered.parts} />
      case 'prioritized_alerts':
        return <PrioritizedAlerts alerts={filtered.alerts} />
      case 'ai_insights':
        return (
          <AIOperationalInsights
            criticalShortages={filtered.criticalShortages}
            highRiskMachines={filtered.highRiskMachines}
            delayedSuppliers={filtered.delayedSuppliers}
          />
        )
      case 'quick_actions':
        return (
          <QuickActions
            shortages={filtered.shortageItems}
            machines={filtered.machines}
            parts={filtered.parts}
            onRefreshAll={loadAll}
          />
        )
      case 'ml_intelligence': {
        const ml = bundle.mlSummary
        return (
          <Card>
            <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="rounded-xl bg-[#2563EB]/10 p-2 text-[#2563EB]">
                  <BrainCircuit className="h-4 w-4" />
                </div>
                <div>
                  <CardTitle className="text-base">ML Intelligence &amp; Trained Models</CardTitle>
                  <CardDescription>
                    Real Scikit-learn, XGBoost &amp; K-Means model metrics and predictions stored in PostgreSQL
                  </CardDescription>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => navigate('/ml/training')}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-background px-3 py-1.5 text-xs font-semibold hover:bg-muted transition-colors"
                >
                  <PlayCircle className="h-3.5 w-3.5 text-[#2563EB]" /> Train Models
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/ml/predictions')}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#2563EB] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#1D4ED8] transition-colors"
                >
                  <Crosshair className="h-3.5 w-3.5" /> View Predictions
                </button>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              {!ml ? (
                <div className="rounded-xl border border-dashed border-border p-4 text-xs text-muted-foreground">
                  Python ML Engine is currently offline. Start <code className="font-mono">ml-service</code> on port 8001 to train models and run inference.
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
                    <div className="rounded-xl border border-border bg-background/60 p-3.5">
                      <span className="text-muted-foreground">Total Trained Models</span>
                      <div className="text-xl font-bold tabular-nums mt-1">{ml.totalTrainedModels ?? 0}</div>
                    </div>
                    <div className="rounded-xl border border-border bg-background/60 p-3.5">
                      <span className="text-muted-foreground">Active ML Models</span>
                      <div className="text-xl font-bold text-[#059669] tabular-nums mt-1">{ml.activeModelsCount ?? 0}</div>
                    </div>
                    <div className="rounded-xl border border-border bg-background/60 p-3.5">
                      <span className="text-muted-foreground">Latest Training Date</span>
                      <div className="text-xs font-bold tabular-nums mt-1.5">
                        {ml.latestTrainingDate ? ml.latestTrainingDate.replace('T', ' ').slice(0, 16) : 'Not trained'}
                      </div>
                    </div>
                    <div className="rounded-xl border border-border bg-background/60 p-3.5">
                      <span className="text-muted-foreground">Best Model Performance</span>
                      <div className="text-xs font-bold text-[#2563EB] mt-1.5 leading-snug">{ml.bestModelPerformance}</div>
                    </div>
                    <div className="rounded-xl border border-border bg-background/60 p-3.5">
                      <span className="text-muted-foreground">Predictions Generated</span>
                      <div className="text-xl font-bold text-[#0D9488] tabular-nums mt-1">{ml.predictionsGenerated ?? 0}</div>
                    </div>
                  </div>
                  {ml.activeModels?.length > 0 && (
                    <div className="flex flex-wrap gap-2 text-xs">
                      {ml.activeModels.map((m) => (
                        <button
                          key={m.modelId}
                          type="button"
                          onClick={() => navigate('/ml/evaluation')}
                          className="inline-flex items-center gap-2 rounded-xl border border-border bg-muted/40 px-3 py-1.5 hover:border-[#2563EB]/45 transition-colors"
                        >
                          <Badge status="HEALTHY">{m.taskType.replace('_', ' ')}</Badge>
                          <span className="font-semibold text-foreground">{m.algorithm}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </>
              )}
            </CardContent>
          </Card>
        )
      }
      case 'overstock_widget':
        return (
          <Card className="h-full">
            <CardHeader>
              <CardTitle>Overstock &amp; Dead Stock Summary</CardTitle>
              <CardDescription>20% annual carrying cost savings opportunity</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3 tabular-nums">
                <div className="rounded-xl border p-3">
                  <span className="text-muted-foreground">Excess Holding Value</span>
                  <div className="text-lg font-bold text-[#D97706]">{formatCurrency(bundle.overstock?.totalExcessInventoryValue)}</div>
                </div>
                <div className="rounded-xl border p-3">
                  <span className="text-muted-foreground">Annual Savings Est.</span>
                  <div className="text-lg font-bold text-[#059669]">{formatCurrency(bundle.overstock?.potentialAnnualSavings)}</div>
                </div>
              </div>
              <div className="space-y-1.5">
                {bundle.overstock?.items?.slice(0, 3).map((o) => (
                  <div key={o.partId} className="flex items-center justify-between rounded-lg bg-muted/50 px-3 py-2">
                    <span className="font-medium">{o.partCode} — {o.partName}</span>
                    <Badge status={o.classification}>{o.excessQuantity} excess</Badge>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )
      case 'machine_risk_widget':
        return (
          <Card className="h-full">
            <CardHeader>
              <CardTitle>Top High-Risk Machines</CardTitle>
              <CardDescription>Explainable rule-based operational risk score (0–100)</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2 text-xs">
              {filtered.machines.slice(0, 4).map((m) => (
                <div key={m.assetId} className="flex items-center justify-between rounded-xl border border-border px-3 py-2">
                  <div>
                    <div className="font-semibold">{m.machineCode} — {m.machineName}</div>
                    <div className="text-[11px] text-muted-foreground">{m.primaryFailureMode}</div>
                  </div>
                  <Badge status={m.maintenancePriority}>{m.ruleBasedRiskScore}/100</Badge>
                </div>
              ))}
            </CardContent>
          </Card>
        )
      default:
        return null
    }
  }

  return (
    <div className={densityGap.split(' ')[1]}>
      <HeroHeader />

      <GlobalFilters
        filters={filters}
        setFilters={setFilters}
        onClearAll={() => setFilters(DEFAULT_FILTERS)}
        onSavePreset={saveFilterPreset}
        machines={bundle.maintenance?.machinePriorities || []}
        categories={categories}
        suppliers={bundle.suppliers?.suppliers || []}
        editLayout={editLayout}
        onToggleEditLayout={() => {
          if (editLayout) {
            savePrefs()
          } else {
            setEditLayout(true)
          }
        }}
        onOpenCustomizer={() => setCustomizerOpen(true)}
      />

      {/* Customizable 12-Column Command Center Grid */}
      <div className={`grid grid-cols-12 ${densityGap.split(' ')[0]}`}>
        {prefs.widgets
          .filter((w) => w.visible)
          .map((w, idx) => (
            <div key={w.id} className={`${SPAN_CLASS[w.span] || 'col-span-12'} relative`}>
              {editLayout && (
                <div className="mb-1.5 flex items-center justify-between rounded-xl border border-[#2563EB]/40 bg-[#2563EB]/10 px-3 py-1 text-[11px]">
                  <span className="font-semibold text-[#2563EB]">{w.title}</span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => moveWidget(idx, -1)}
                      className="p-1 rounded hover:bg-card"
                      title="Move earlier"
                    >
                      <ArrowLeft className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveWidget(idx, 1)}
                      className="p-1 rounded hover:bg-card"
                      title="Move later"
                    >
                      <ArrowRight className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => hideWidget(w.id)}
                      className="p-1 rounded hover:bg-card text-[#DC2626]"
                      title="Hide widget"
                    >
                      <EyeOff className="h-3 w-3" />
                    </button>
                  </div>
                </div>
              )}
              {renderWidget(w)}
            </div>
          ))}
      </div>

      <DashboardCustomizer
        open={customizerOpen}
        onClose={() => setCustomizerOpen(false)}
        prefs={prefs}
        setPrefs={setPrefs}
        onSave={savePrefs}
        onRestoreDefault={restoreDefaultPrefs}
      />
    </div>
  )
}
