import React from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { AnimatedNumber } from '@/components/ui/motion'
import { cn } from '@/lib/utils'

export function ChartCard({ title, description, action, children, className }) {
  return (
    <Card className={className}>
      <CardHeader className="flex flex-row items-start justify-between space-y-0 pb-2">
        <div>
          <CardTitle>{title}</CardTitle>
          {description && <CardDescription className="mt-0.5">{description}</CardDescription>}
        </div>
        {action}
      </CardHeader>
      <CardContent className="pt-2">{children}</CardContent>
    </Card>
  )
}

export function KpiCard({
  title,
  value,
  valueType = 'number',
  decimals = 0,
  suffix = '',
  subtitle,
  icon: Icon,
  tone = 'blue',
  priority = false,
  onClick,
}) {
  const reduced = useReducedMotion()
  const toneStyles = {
    blue: 'bg-[#2563EB]/10 text-[#2563EB] dark:text-blue-400',
    cyan: 'bg-[#06B6D4]/10 text-[#06B6D4] dark:text-cyan-400',
    teal: 'bg-[#0D9488]/10 text-[#0D9488] dark:text-teal-400',
    green: 'bg-[#059669]/10 text-[#059669] dark:text-emerald-400',
    orange: 'bg-[#D97706]/10 text-[#D97706] dark:text-amber-400',
    red: 'bg-[#DC2626]/10 text-[#DC2626] dark:text-red-400',
  }

  const priorityBorder =
    tone === 'red'
      ? 'border-l-4 border-l-[#DC2626]'
      : tone === 'orange'
      ? 'border-l-4 border-l-[#D97706]'
      : 'border-l-4 border-l-[#2563EB]'

  return (
    <motion.div
      whileHover={reduced ? undefined : { y: -4 }}
      transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
      className="h-full"
    >
      <Card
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
          'group h-full transition-shadow duration-200',
          priority && priorityBorder,
          onClick && 'cursor-pointer hover:border-[#2563EB]/40'
        )}
      >
        <CardContent className={cn('flex items-start justify-between gap-3', priority ? 'p-5' : 'p-4')}>
          <div className="min-w-0 flex-1 space-y-1">
            <p className={cn('font-medium text-muted-foreground leading-snug', priority ? 'text-sm' : 'text-xs')}>
              {title}
            </p>
            <p className={cn('font-bold tracking-tight text-foreground tabular-nums', priority ? 'text-3xl' : 'text-2xl')}>
              {typeof value === 'number' ? (
                <AnimatedNumber value={value} type={valueType} decimals={decimals} suffix={suffix} />
              ) : (
                value
              )}
            </p>
            {subtitle && (
              <p className="text-xs text-muted-foreground leading-snug">{subtitle}</p>
            )}
          </div>
          {Icon && (
            <div
              className={cn(
                'rounded-xl shrink-0 transition-transform duration-200 group-hover:rotate-6',
                priority ? 'p-3' : 'p-2.5',
                toneStyles[tone] || toneStyles.blue
              )}
            >
              <Icon className={priority ? 'h-5 w-5' : 'h-4 w-4'} />
            </div>
          )}
        </CardContent>
      </Card>
    </motion.div>
  )
}
