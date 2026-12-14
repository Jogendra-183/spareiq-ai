import React, { useState } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { motion, useReducedMotion } from 'framer-motion'
import { Sparkles } from 'lucide-react'
import Sidebar from '@/components/dashboard/Sidebar'
import TopNavbar from '@/components/dashboard/TopNavbar'
import AICopilotDrawer from '@/components/dashboard/AICopilotDrawer'

export default function AppLayout() {
  const [collapsed, setCollapsed] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [copilotOpen, setCopilotOpen] = useState(false)
  const location = useLocation()
  const reduced = useReducedMotion()

  return (
    <div className="flex h-screen overflow-hidden bg-background">
      <Sidebar
        collapsed={collapsed}
        setCollapsed={setCollapsed}
        mobileOpen={mobileOpen}
        setMobileOpen={setMobileOpen}
      />

      <div className="flex flex-1 flex-col min-w-0 overflow-hidden">
        <TopNavbar onOpenMobile={() => setMobileOpen(true)} />

        <main className="flex-1 overflow-y-auto p-4 lg:p-6">
          <motion.div
            key={location.pathname}
            initial={reduced ? { opacity: 1 } : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
            className="mx-auto max-w-[1600px]"
          >
            <Outlet />
          </motion.div>
        </main>
      </div>

      {/* Floating AI Copilot Button (visible across pages, opens right-side Ollama drawer) */}
      {location.pathname !== '/chat' && (
        <motion.button
          type="button"
          onClick={() => setCopilotOpen(true)}
          whileHover={reduced ? undefined : { scale: 1.04, y: -2 }}
          whileTap={reduced ? undefined : { scale: 0.97 }}
          className="fixed bottom-5 right-6 z-30 inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-[#2563EB] via-[#4F46E5] to-[#7C3AED] px-4 py-2.5 text-xs font-semibold text-white shadow-[0_8px_28px_rgba(79,70,229,0.45)] hover:shadow-[0_12px_36px_rgba(79,70,229,0.65)] transition-shadow"
        >
          <Sparkles className="h-4 w-4" />
          <span>AI Copilot</span>
        </motion.button>
      )}

      <AICopilotDrawer open={copilotOpen} onClose={() => setCopilotOpen(false)} />
    </div>
  )
}
