import React from 'react'
import { useAuth } from '@/context/AuthContext'
import heroFactory from '@/assets/hero-factory.jpg'

export default function HeroHeader() {
  const { user } = useAuth()
  const rawName = user?.fullName?.split(' ')[0]
  const displayName = rawName && rawName.toLowerCase() !== 'plant' ? rawName : 'Rohit'

  const hour = new Date().getHours()
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening'

  return (
    <section
      aria-label="Command Center Hero"
      className="relative overflow-hidden rounded-2xl border border-border bg-card shadow-card"
    >
      {/* Right-aligned automated manufacturing factory photograph */}
      <div
        className="pointer-events-none absolute inset-y-0 right-0 w-full md:w-[62%] bg-cover bg-center opacity-35 md:opacity-95"
        style={{ backgroundImage: `url(${heroFactory})` }}
        aria-hidden="true"
      />
      {/* Smooth directional gradient scrim so left typography stays crisp in both light & dark modes */}
      <div
        className="pointer-events-none absolute inset-0 bg-gradient-to-r from-card via-card/95 md:via-card/85 to-card/20 dark:from-card dark:via-card/95 dark:to-card/30"
        aria-hidden="true"
      />

      <div className="relative z-10 px-6 py-6 sm:px-7 sm:py-7 max-w-2xl space-y-1.5">
        <p className="text-xs sm:text-sm font-medium text-muted-foreground flex items-center gap-1.5">
          <span>{greeting}, {displayName}!</span>
          <span aria-hidden="true">👋</span>
        </p>
        <h1 className="text-xl sm:text-2xl lg:text-[26px] font-bold tracking-tight text-foreground leading-tight">
          Your Manufacturing Operations Command Center
        </h1>
        <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
          AI-powered spare parts, inventory and maintenance intelligence for higher uptime and lower cost.
        </p>
      </div>
    </section>
  )
}
