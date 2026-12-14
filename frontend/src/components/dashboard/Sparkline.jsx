import React from 'react'
import { ResponsiveContainer, AreaChart, Area } from 'recharts'

export default function Sparkline({ data = [], color = '#2563EB', id = 'spark' }) {
  const safeData = data.length > 1 ? data : [{ v: 0 }, { v: 1 }, { v: 1 }]
  return (
    <div className="h-11 w-24 shrink-0">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={safeData} margin={{ top: 4, right: 2, bottom: 2, left: 2 }}>
          <defs>
            <linearGradient id={`grad-${id}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor={color} stopOpacity={0.28} />
              <stop offset="95%" stopColor={color} stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <Area
            type="monotone"
            dataKey="v"
            stroke={color}
            strokeWidth={2}
            fill={`url(#grad-${id})`}
            dot={false}
            isAnimationActive
            animationDuration={700}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  )
}
