import React from 'react'
import { useNavigate } from 'react-router-dom'
import { motion, useReducedMotion } from 'framer-motion'
import { Bell, AlertTriangle, Wrench, Truck, Info, ArrowRight } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { cn } from '@/lib/utils'

export default function PrioritizedAlerts({ alerts = [] }) {
  const navigate = useNavigate()
  const reduced = useReducedMotion()

  const iconFor = (cat, sev) => {
    if (cat === 'MACHINE_RISK') return { Icon: Wrench, tone: 'bg-[#D97706]/10 text-[#D97706]' }
    if (cat === 'SUPPLIER_DELAY') return { Icon: Truck, tone: 'bg-[#D97706]/10 text-[#D97706]' }
    if (cat === 'OVERSTOCK') return { Icon: Info, tone: 'bg-[#2563EB]/10 text-[#2563EB]' }
    if (sev === 'CRITICAL') return { Icon: AlertTriangle, tone: 'bg-[#DC2626]/10 text-[#DC2626]' }
    return { Icon: AlertTriangle, tone: 'bg-[#D97706]/10 text-[#D97706]' }
  }

  return (
    <Card className="h-full flex flex-col justify-between">
      <CardHeader className="flex flex-row items-center justify-between pb-3">
        <div className="flex items-center gap-2">
          <div className="rounded-xl bg-[#2563EB]/10 p-2 text-[#2563EB]">
            <Bell className="h-4 w-4" />
          </div>
          <CardTitle>Prioritized Alerts</CardTitle>
        </div>
        <span className="rounded-full bg-[#DC2626]/10 border border-[#DC2626]/25 px-2.5 py-0.5 text-[11px] font-semibold text-[#DC2626]">
          {alerts.length} Active
        </span>
      </CardHeader>

      <CardContent className="pt-0 flex-1 flex flex-col justify-between space-y-3">
        <div className="space-y-2.5 max-h-[260px] overflow-y-auto pr-1">
          {alerts.length === 0 ? (
            <div className="py-8 text-center text-xs text-muted-foreground">
              No active alerts match the selected filters.
            </div>
          ) : (
            alerts.slice(0, 6).map((a, idx) => {
              const { Icon, tone } = iconFor(a.category, a.severity)
              return (
                <motion.button
                  key={a.id}
                  type="button"
                  initial={reduced ? false : { opacity: 0, x: 8 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.2, delay: reduced ? 0 : idx * 0.04 }}
                  onClick={() => navigate(a.targetPath)}
                  className={cn(
                    'w-full text-left flex items-start gap-3 rounded-xl border border-border bg-background/60 p-3 hover:border-[#2563EB]/45 hover:bg-muted/40 transition-all'
                  )}
                >
                  <div className={cn('rounded-lg p-2 shrink-0 mt-0.5', tone)}>
                    <Icon className="h-3.5 w-3.5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-foreground leading-snug">
                        {a.headline}
                      </span>
                      <span className="text-[11px] text-muted-foreground shrink-0">{a.tag}</span>
                    </div>
                    <p className="text-[11px] text-muted-foreground mt-0.5 leading-snug line-clamp-2">
                      {a.summary}
                    </p>
                  </div>
                </motion.button>
              )
            })
          )}
        </div>

        <button
          type="button"
          onClick={() => navigate('/shortages')}
          className="w-full flex items-center justify-center gap-1.5 pt-2 border-t border-border text-xs font-semibold text-[#2563EB] hover:underline"
        >
          View All Alerts <ArrowRight className="h-3.5 w-3.5" />
        </button>
      </CardContent>
    </Card>
  )
}
