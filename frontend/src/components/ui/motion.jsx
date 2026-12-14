import React, { useEffect, useRef, useState } from 'react'
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion'
import { X } from 'lucide-react'
import { formatCurrency, formatNumber } from '@/lib/utils'

export function AnimatedNumber({ value, type = 'number', decimals = 0, suffix = '' }) {
  const reduced = useReducedMotion()
  const target = Number(value ?? 0)
  const [display, setDisplay] = useState(reduced ? target : 0)
  const rafRef = useRef(null)

  useEffect(() => {
    if (reduced || Number.isNaN(target)) {
      setDisplay(target)
      return
    }
    const startVal = 0
    const duration = 600
    const startTime = performance.now()
    const step = (now) => {
      const elapsed = Math.min(1, (now - startTime) / duration)
      const eased = 1 - Math.pow(1 - elapsed, 3)
      setDisplay(startVal + (target - startVal) * eased)
      if (elapsed < 1) {
        rafRef.current = requestAnimationFrame(step)
      } else {
        setDisplay(target)
      }
    }
    rafRef.current = requestAnimationFrame(step)
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current)
    }
  }, [target, reduced])

  const formatted =
    type === 'currency'
      ? formatCurrency(display)
      : `${formatNumber(display, decimals)}${suffix}`

  return <span className="tabular-nums">{formatted}</span>
}

export function StaggerContainer({ children, className }) {
  const reduced = useReducedMotion()
  return (
    <motion.div
      initial={reduced ? false : 'hidden'}
      animate="visible"
      variants={{
        hidden: {},
        visible: {
          transition: { staggerChildren: 0.05 },
        },
      }}
      className={className}
    >
      {children}
    </motion.div>
  )
}

export function StaggerItem({ children, className }) {
  const reduced = useReducedMotion()
  return (
    <motion.div
      variants={
        reduced
          ? { hidden: { opacity: 1 }, visible: { opacity: 1 } }
          : {
              hidden: { opacity: 0, y: 10 },
              visible: { opacity: 1, y: 0, transition: { duration: 0.24, ease: [0.16, 1, 0.3, 1] } },
            }
      }
      className={className}
    >
      {children}
    </motion.div>
  )
}

export function SlideOverDrawer({ open, onClose, title, subtitle, children }) {
  const reduced = useReducedMotion()

  useEffect(() => {
    if (!open) return
    const onKey = (e) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label={title}>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reduced ? 0 : 0.2 }}
            className="fixed inset-0 bg-slate-950/55 backdrop-blur-[2px]"
            onClick={onClose}
          />
          <motion.div
            initial={reduced ? { opacity: 0 } : { x: '100%' }}
            animate={reduced ? { opacity: 1 } : { x: 0 }}
            exit={reduced ? { opacity: 0 } : { x: '100%' }}
            transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 w-full max-w-xl h-full bg-card border-l border-border shadow-2xl flex flex-col"
          >
            <div className="flex items-start justify-between gap-4 px-6 py-4 border-b border-border">
              <div className="min-w-0">
                <h2 className="text-base font-semibold text-foreground">{title}</h2>
                {subtitle && <p className="text-xs text-muted-foreground mt-0.5">{subtitle}</p>}
              </div>
              <button
                onClick={onClose}
                className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
                aria-label="Close drawer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-6 space-y-5">{children}</div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  )
}

export function AnimatedGauge({ score = 0, size = 64 }) {
  const reduced = useReducedMotion()
  const clamped = Math.max(0, Math.min(100, Number(score) || 0))
  const stroke = 6
  const radius = (size - stroke) / 2
  const circumference = 2 * Math.PI * radius
  const targetOffset = circumference - (clamped / 100) * circumference

  const color =
    clamped >= 75 ? '#DC2626' : clamped >= 55 ? '#D97706' : clamped >= 35 ? '#2563EB' : '#059669'

  return (
    <div className="relative inline-flex items-center justify-center shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth={stroke}
          className="text-muted/70"
        />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          initial={reduced ? { strokeDashoffset: targetOffset } : { strokeDashoffset: circumference }}
          animate={{ strokeDashoffset: targetOffset }}
          transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
        />
      </svg>
      <span className="absolute text-xs font-bold tabular-nums text-foreground">{clamped}</span>
    </div>
  )
}
