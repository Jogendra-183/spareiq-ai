import React from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { ArrowUpRight, ArrowDownRight } from 'lucide-react'
import { AnimatedNumber } from '@/components/ui/motion'
import Sparkline from '@/components/dashboard/Sparkline'
import { cn } from '@/lib/utils'

const TONE_MAP = {
  blue: {
    box: 'bg-[#2563EB]/10 text-[#2563EB] dark:bg-blue-500/15 dark:text-blue-400 border-[#2563EB]/20',
    stroke: '#2563EB',
  },
  red: {
    box: 'bg-[#DC2626]/10 text-[#DC2626] dark:bg-red-500/15 dark:text-red-400 border-[#DC2626]/20',
    stroke: '#DC2626',
  },
  orange: {
    box: 'bg-[#D97706]/10 text-[#D97706] dark:bg-amber-500/15 dark:text-amber-400 border-[#D97706]/20',
    stroke: '#D97706',
  },
  purple: {
    box: 'bg-indigo-500/10 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-400 border-indigo-500/20',
    stroke: '#6366F1',
  },
}

export default function KPICard({
  id,
  title,
  value,
  trendText,
  trendPositive = true,
  comparisonText,
  icon: Icon,
  tone = 'blue',
  sparklineData = [],
  onClick,
  compact = false,
}) {
  const reduced = useReducedMotion()
  const palette = TONE_MAP[tone] || TONE_MAP.blue

  return (
    <motion.div
      whileHover={reduced ? undefined : { y: -4 }}
      transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
      className="h-full"
    >
      <div
        onClick={onClick}
        role={onClick ? 'button' : undefined}
        tabIndex={onClick ? 0 : undefined}
        onKeyDown={
          onClick
            ? (e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault()
                  onClick()
                }
              }
            : undefined
        }
        className={cn(
          'group h-full rounded-2xl border border-border bg-card shadow-card hover:shadow-card-hover transition-all duration-200 flex flex-col justify-between',
          compact ? 'p-4' : 'p-5',
          onClick && 'cursor-pointer hover:border-[#2563EB]/45'
        )}
      >
        {/* Top Row: Colored Icon + Title */}
        <div className="flex items-center gap-3">
          {Icon && (
            <div
              className={cn(
                'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border transition-transform duration-200 group-hover:rotate-6',
                palette.box
              )}
            >
              <Icon className="h-5 w-5" />
            </div>
          )}
          <span className="text-sm font-semibold text-foreground">{title}</span>
        </div>

        {/* Bottom Row: Large Metric + Trend + Sparkline */}
        <div className="flex items-end justify-between gap-3 pt-4">
          <div className="flex items-baseline gap-2.5 min-w-0">
            <span className="text-3xl font-bold tracking-tight text-foreground tabular-nums">
              <AnimatedNumber value={Number(value ?? 0)} />
            </span>
            <div className="text-[11px] leading-tight">
              {trendText && (
                <div
                  className={cn(
                    'inline-flex items-center gap-0.5 font-semibold tabular-nums',
                    trendPositive ? 'text-[#059669] dark:text-emerald-400' : 'text-[#DC2626] dark:text-red-400'
                  )}
                >
                  {trendPositive ? <ArrowDownRight className="h-3 w-3" /> : <ArrowUpRight className="h-3 w-3" />}
                  {trendText}
                </div>
              )}
              {comparisonText && (
                <div className="text-muted-foreground whitespace-nowrap">{comparisonText}</div>
              )}
            </div>
          </div>

          <Sparkline id={id} data={sparklineData} color={palette.stroke} />
        </div>
      </div>
    </motion.div>
  )
}
