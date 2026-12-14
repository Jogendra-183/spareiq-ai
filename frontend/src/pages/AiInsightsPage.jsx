import React, { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { Sparkles, RefreshCw, CheckCircle2, Eye } from 'lucide-react'
import { aiApi } from '@/services/api'
import { StaggerContainer, StaggerItem } from '@/components/ui/motion'
import { PageLoader, ErrorState, EmptyState } from '@/components/ui/state-views'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Select } from '@/components/ui/input'

export default function AiInsightsPage() {
  const [insights, setInsights] = useState([])
  const [category, setCategory] = useState('ALL')
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState(null)

  const load = () => {
    setLoading(true)
    aiApi
      .insights()
      .then(setInsights)
      .catch((err) => setError(err.response?.data?.message || err.message))
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    load()
  }, [])

  const refreshEngine = async () => {
    setRefreshing(true)
    try {
      const updated = await aiApi.refreshInsights()
      setInsights(updated)
      toast.success(`Regenerated ${updated.length} recommendations from live database`)
    } catch {
      toast.error('Failed to refresh insights')
    } finally {
      setRefreshing(false)
    }
  }

  const updateStatus = async (id, status) => {
    try {
      const updated = await aiApi.updateInsightStatus(id, status)
      setInsights((prev) => prev.map((i) => (i.id === id ? updated : i)))
      toast.success(`Marked recommendation as ${status}`)
    } catch {
      toast.error('Failed to update recommendation status')
    }
  }

  if (loading) return <PageLoader />
  if (error) return <ErrorState message={error} onRetry={load} />

  const filtered = insights.filter((i) => category === 'ALL' || i.category === category)

  return (
    <div className="space-y-5">
      <Card>
        <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-[#2563EB]/10 p-2.5 text-[#2563EB]">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <CardTitle className="text-base">Centralized AI Insights &amp; Recommendations ({filtered.length})</CardTitle>
              <CardDescription>
                Cross-domain optimization engine analyzing inventory, demand forecasts, machine risk, and supplier lead times
              </CardDescription>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Select value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Filter category">
              <option value="ALL">All Categories</option>
              <option value="SHORTAGE">Shortage</option>
              <option value="SAFETY_STOCK">Safety Stock</option>
              <option value="OVERSTOCK">Overstock</option>
              <option value="MAINTENANCE">Maintenance</option>
              <option value="SUPPLIER">Supplier</option>
            </Select>
            <Button size="sm" onClick={refreshEngine} disabled={refreshing}>
              <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} /> Re-run Engine
            </Button>
          </div>
        </CardHeader>
      </Card>

      {filtered.length === 0 ? (
        <EmptyState />
      ) : (
        <StaggerContainer className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filtered.map((rec) => (
            <StaggerItem key={rec.id}>
              <Card className="flex flex-col justify-between h-full">
                <CardHeader className="pb-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[11px] font-mono text-muted-foreground">{rec.recommendationCode}</span>
                        <Badge>{rec.category.replace('_', ' ')}</Badge>
                        <Badge status={rec.riskLevel}>{rec.riskLevel}</Badge>
                        {rec.relatedCode && <Badge className="font-mono">{rec.relatedCode}</Badge>}
                      </div>
                      <CardTitle className="text-sm leading-snug">{rec.problemDetected}</CardTitle>
                    </div>
                    <Badge status={rec.status === 'RESOLVED' ? 'HEALTHY' : rec.status === 'ACKNOWLEDGED' ? 'MEDIUM' : 'WARNING'}>
                      {rec.status}
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent className="text-xs space-y-3">
                  <div className="rounded-xl bg-muted/60 p-3">
                    <div className="font-semibold text-foreground mb-1">Supporting Data</div>
                    <div className="text-muted-foreground font-mono text-[11px] leading-relaxed">{rec.supportingData}</div>
                  </div>
                  <div className="leading-relaxed">
                    <span className="font-semibold text-[#2563EB] dark:text-blue-400">Recommended Action: </span>
                    <span className="text-foreground">{rec.recommendedAction}</span>
                  </div>
                  <div className="leading-relaxed">
                    <span className="font-semibold text-muted-foreground">Reason: </span>
                    <span className="text-muted-foreground">{rec.reason}</span>
                  </div>
                  {rec.status !== 'RESOLVED' && (
                    <div className="flex justify-end gap-2 pt-2 border-t border-border">
                      {rec.status === 'ACTIVE' && (
                        <Button variant="outline" size="sm" onClick={() => updateStatus(rec.id, 'ACKNOWLEDGED')}>
                          <Eye className="h-3.5 w-3.5" /> Acknowledge
                        </Button>
                      )}
                      <Button size="sm" onClick={() => updateStatus(rec.id, 'RESOLVED')}>
                        <CheckCircle2 className="h-3.5 w-3.5" /> Mark Resolved
                      </Button>
                    </div>
                  )}
                </CardContent>
              </Card>
            </StaggerItem>
          ))}
        </StaggerContainer>
      )}
    </div>
  )
}
