import React from 'react'
import { useNavigate } from 'react-router-dom'
import { Sparkles, CheckCircle2 } from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'
import aiChipImg from '@/assets/ai-chip.jpg'

export default function AIOperationalInsights({
  criticalShortages = [],
  highRiskMachines = [],
  delayedSuppliers = [],
}) {
  const navigate = useNavigate()

  const topShort = criticalShortages[0]
  const topMachine = highRiskMachines[0]
  const topSup = delayedSuppliers[0]

  const machineCodes = highRiskMachines.slice(0, 2).map((m) => m.machineCode).join(', ')

  return (
    <Card className="h-full overflow-hidden">
      <CardContent className="p-6 flex flex-col md:flex-row items-center justify-between gap-5 h-full">
        <div className="flex-1 space-y-4">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="rounded-xl bg-[#2563EB]/10 p-2 text-[#2563EB]">
              <Sparkles className="h-4 w-4" />
            </div>
            <h3 className="text-base font-semibold text-foreground">AI Operational Insight</h3>
            <span className="rounded-full border border-[#2563EB]/25 bg-[#2563EB]/10 px-2.5 py-0.5 text-[11px] font-semibold text-[#2563EB]">
              AI Generated
            </span>
          </div>

          <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
            <strong className="text-foreground">Preventive action recommended: </strong>
            {criticalShortages.length > 0 ? (
              <>
                <strong className="text-[#DC2626]">{criticalShortages.length} critical spare part(s)</strong> are below safe reorder coverage
                {highRiskMachines.length > 0 && (
                  <>
                    , impacting <strong className="text-[#2563EB]">{highRiskMachines.length} high-risk machine(s)</strong>
                    {machineCodes ? ` (${machineCodes})` : ''}
                  </>
                )}
                .
              </>
            ) : (
              'Inventory buffers currently cover near-term predicted demand across active machines.'
            )}
          </p>

          <div className="flex flex-wrap gap-2">
            {topShort && (
              <button
                type="button"
                onClick={() => navigate(`/inventory/${topShort.partId}`)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#059669]/25 bg-[#059669]/10 px-3 py-1.5 text-xs font-medium text-[#059669] dark:text-emerald-300 hover:bg-[#059669]/15 transition-colors"
              >
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                Reorder {topShort.recommendedReorderQty} units of {topShort.partCode}
              </button>
            )}
            {topMachine && (
              <button
                type="button"
                onClick={() => navigate('/maintenance')}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#059669]/25 bg-[#059669]/10 px-3 py-1.5 text-xs font-medium text-[#059669] dark:text-emerald-300 hover:bg-[#059669]/15 transition-colors"
              >
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                Schedule maintenance for {topMachine.machineCode}
              </button>
            )}
            {topSup && (
              <button
                type="button"
                onClick={() => navigate('/suppliers')}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#059669]/25 bg-[#059669]/10 px-3 py-1.5 text-xs font-medium text-[#059669] dark:text-emerald-300 hover:bg-[#059669]/15 transition-colors"
              >
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                Follow up with {topSup.supplierCode}
              </button>
            )}
          </div>
        </div>

        {/* Isometric Glowing AI Chip Visual */}
        <div className="hidden sm:block shrink-0 w-36 h-28 rounded-2xl overflow-hidden border border-border/70 shadow-sm">
          <img
            src={aiChipImg}
            alt="SpareIQ AI Analytics Processor"
            className="h-full w-full object-cover"
          />
        </div>
      </CardContent>
    </Card>
  )
}
