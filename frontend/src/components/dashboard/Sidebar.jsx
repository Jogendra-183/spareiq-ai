import React, { useState } from 'react'
import { NavLink, useLocation, useNavigate } from 'react-router-dom'
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion'
import * as TooltipPrimitive from '@radix-ui/react-tooltip'
import {
  LayoutDashboard, Package, TrendingUp, AlertTriangle, Layers, Wrench,
  Truck, Sparkles, MessageSquareText, FileBarChart2, Database, Settings,
  ChevronsLeft, ChevronsRight, Factory, ChevronDown, LogOut, X,
  BrainCircuit, Table2, Sliders, PlayCircle, BarChart3, Crosshair, Archive, Lightbulb
} from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import { cn } from '@/lib/utils'

export const NAV_ITEMS = [
  { to: '/', label: 'Overview', icon: LayoutDashboard },
  { to: '/inventory', label: 'Spare Parts Inventory', icon: Package },
  { to: '/forecasting', label: 'Demand Forecasting', icon: TrendingUp },
  { to: '/shortages', label: 'Shortage Intelligence', icon: AlertTriangle },
  { to: '/overstock', label: 'Overstock Analysis', icon: Layers },
  { to: '/maintenance', label: 'Maintenance Planner', icon: Wrench },
  { to: '/suppliers', label: 'Supplier Intelligence', icon: Truck },
  { to: '/insights', label: 'AI Insights & Recommendations', icon: Sparkles },
  { to: '/chat', label: 'AI Chat Assistant', icon: MessageSquareText },
  { to: '/reports', label: 'Reports & Analytics', icon: FileBarChart2 },
  { to: '/datasets', label: 'Dataset Management', icon: Database },
  { to: '/settings', label: 'Settings', icon: Settings },
]

export const ML_NAV_ITEMS = [
  { to: '/ml/overview', label: 'ML Overview', icon: BrainCircuit },
  { to: '/ml/datasets', label: 'Dataset Explorer', icon: Table2 },
  { to: '/ml/preprocessing', label: 'Data Preprocessing', icon: Sliders },
  { to: '/ml/training', label: 'Model Training', icon: PlayCircle },
  { to: '/ml/evaluation', label: 'Model Evaluation', icon: BarChart3 },
  { to: '/ml/predictions', label: 'Predictions', icon: Crosshair },
  { to: '/ml/registry', label: 'Model Registry', icon: Archive },
  { to: '/ml/insights', label: 'ML Insights', icon: Lightbulb },
]

export default function Sidebar({ collapsed, setCollapsed, mobileOpen, setMobileOpen }) {
  const [workspaceOpen, setWorkspaceOpen] = useState(false)
  const [mlExpanded, setMlExpanded] = useState(true)
  const { user, logout } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const reduced = useReducedMotion()

  const isNavActive = (to) => (to === '/' ? location.pathname === '/' : location.pathname.startsWith(to))

  const renderNavLink = (item, isMobile) => {
    const Icon = item.icon
    const active = isNavActive(item.to)
    const linkEl = (
      <NavLink
        key={item.to}
        to={item.to}
        end={item.to === '/'}
        onClick={() => isMobile && setMobileOpen(false)}
        className={cn(
          'relative group flex items-center gap-2.5 rounded-xl px-3 py-1.5 text-[13px] font-medium transition-colors',
          active ? 'text-white' : 'text-slate-300/85 hover:text-white hover:bg-slate-800/55',
          collapsed && !isMobile && 'justify-center px-2 py-2'
        )}
      >
        {active && (
          <motion.div
            layoutId={isMobile ? 'sidebar-active-mobile' : 'sidebar-active-pill'}
            transition={{ type: 'spring', stiffness: 420, damping: 34 }}
            className="absolute inset-0 rounded-xl bg-gradient-to-r from-[#2563EB] to-[#0EA5E9] shadow-[0_4px_18px_rgba(37,99,235,0.45)]"
          />
        )}
        <Icon className="relative z-10 h-4 w-4 shrink-0" />
        {(!collapsed || isMobile) && (
          <span className="relative z-10 leading-tight whitespace-nowrap">{item.label}</span>
        )}
      </NavLink>
    )

    if (collapsed && !isMobile) {
      return (
        <TooltipPrimitive.Root key={item.to}>
          <TooltipPrimitive.Trigger asChild>{linkEl}</TooltipPrimitive.Trigger>
          <TooltipPrimitive.Portal>
            <TooltipPrimitive.Content
              side="right"
              sideOffset={10}
              className="z-50 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white shadow-xl border border-slate-700"
            >
              {item.label}
              <TooltipPrimitive.Arrow className="fill-slate-900" />
            </TooltipPrimitive.Content>
          </TooltipPrimitive.Portal>
        </TooltipPrimitive.Root>
      )
    }
    return linkEl
  }

  const SidebarContent = ({ isMobile = false }) => (
    <TooltipPrimitive.Provider delayDuration={120}>
      <div className="relative flex h-full flex-col overflow-hidden bg-gradient-to-b from-[#091326] via-[#0B172F] to-[#061022] text-slate-300 border-r border-slate-800/80 select-none">
        {(!collapsed || isMobile) && (
          <svg
            aria-hidden="true"
            viewBox="0 0 280 120"
            className="pointer-events-none absolute bottom-0 left-0 w-full opacity-20"
          >
            <defs>
              <linearGradient id="factoryGlow" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#06B6D4" stopOpacity="0.8" />
                <stop offset="100%" stopColor="#2563EB" stopOpacity="0.15" />
              </linearGradient>
            </defs>
            <path
              d="M0 120 L0 68 L36 68 L36 42 L74 68 L74 42 L112 68 L112 42 L150 68 L175 68 L175 26 L195 26 L195 68 L220 68 L220 18 L242 18 L242 68 L280 68 L280 120 Z"
              fill="url(#factoryGlow)"
            />
          </svg>
        )}

        {/* Top Brand Header */}
        <div className="relative z-10 flex h-16 shrink-0 items-center justify-between px-4 border-b border-slate-800/70">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#06B6D4] to-[#2563EB] text-white shadow-[0_0_18px_rgba(6,182,212,0.45)]">
              <Factory className="h-5 w-5" />
            </div>
            {(!collapsed || isMobile) && (
              <div className="leading-tight">
                <div className="text-[15px] font-bold text-white tracking-tight">SpareIQ AI</div>
                <div className="text-[11px] text-cyan-300/80">Industrial Intelligence</div>
              </div>
            )}
          </div>
          {isMobile ? (
            <button
              onClick={() => setMobileOpen(false)}
              className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white"
              aria-label="Close navigation menu"
            >
              <X className="h-4 w-4" />
            </button>
          ) : (
            <button
              onClick={() => setCollapsed((c) => !c)}
              className="p-1.5 rounded-lg border border-slate-700/70 bg-slate-900/60 hover:bg-slate-800 text-slate-400 hover:text-white transition-colors"
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            >
              {collapsed ? <ChevronsRight className="h-3.5 w-3.5" /> : <ChevronsLeft className="h-3.5 w-3.5" />}
            </button>
          )}
        </div>

        {/* Navigation Links */}
        <nav className="relative z-10 flex-1 overflow-y-auto px-3 py-2.5 space-y-0.5" aria-label="Main Navigation">
          {NAV_ITEMS.map((item) => renderNavLink(item, isMobile))}

          {/* ML Intelligence & Model Training Section */}
          <div className="pt-3 mt-2 border-t border-slate-800/80">
            {(!collapsed || isMobile) ? (
              <button
                type="button"
                onClick={() => setMlExpanded((e) => !e)}
                className="w-full flex items-center justify-between px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-cyan-300/90 hover:text-cyan-200"
              >
                <span>ML Intelligence &amp; Model Training</span>
                <ChevronDown className={cn('h-3.5 w-3.5 transition-transform', !mlExpanded && '-rotate-90')} />
              </button>
            ) : (
              <div className="my-1 border-b border-slate-800" />
            )}

            {(mlExpanded || (collapsed && !isMobile)) && (
              <div className="space-y-0.5 mt-1">
                {ML_NAV_ITEMS.map((item) => renderNavLink(item, isMobile))}
              </div>
            )}
          </div>
        </nav>

        {/* Fixed Bottom Workspace Card */}
        <div className="relative z-10 p-3 border-t border-slate-800/70">
          <div className="relative">
            <button
              type="button"
              onClick={() => setWorkspaceOpen((o) => !o)}
              className={cn(
                'w-full flex items-center gap-2.5 rounded-xl bg-slate-900/85 backdrop-blur-md p-2.5 border border-slate-700/70 hover:border-cyan-400/40 transition-colors text-left',
                collapsed && !isMobile && 'justify-center'
              )}
            >
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-800 text-cyan-400 border border-slate-700">
                <Layers className="h-4 w-4" />
              </div>
              {(!collapsed || isMobile) && (
                <>
                  <div className="min-w-0 flex-1 leading-tight">
                    <div className="text-xs font-semibold text-white">My Workspace</div>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      {user?.fullName || 'Plant Maintenance Director'}
                    </div>
                  </div>
                  <ChevronDown className={cn('h-3.5 w-3.5 text-slate-400 transition-transform', workspaceOpen && 'rotate-180')} />
                </>
              )}
            </button>

            <AnimatePresence>
              {workspaceOpen && (!collapsed || isMobile) && (
                <motion.div
                  initial={reduced ? false : { opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={reduced ? undefined : { opacity: 0, y: 4 }}
                  className="absolute bottom-full left-0 right-0 mb-2 rounded-xl border border-slate-700 bg-[#0F1B33] p-1.5 shadow-2xl text-xs"
                >
                  <button
                    onClick={() => {
                      setWorkspaceOpen(false)
                      navigate('/settings')
                    }}
                    className="w-full flex items-center gap-2 rounded-lg px-2.5 py-2 text-slate-200 hover:bg-slate-800"
                  >
                    <Settings className="h-3.5 w-3.5 text-cyan-400" /> Workspace Settings
                  </button>
                  <button
                    onClick={logout}
                    className="w-full flex items-center gap-2 rounded-lg px-2.5 py-2 text-red-400 hover:bg-slate-800"
                  >
                    <LogOut className="h-3.5 w-3.5" /> Sign Out
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>
    </TooltipPrimitive.Provider>
  )

  return (
    <>
      <motion.aside
        animate={{ width: collapsed ? 76 : 284 }}
        transition={{ duration: reduced ? 0 : 0.22, ease: [0.16, 1, 0.3, 1] }}
        className="hidden lg:block shrink-0 overflow-hidden"
      >
        <SidebarContent />
      </motion.aside>

      <AnimatePresence>
        {mobileOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm"
              onClick={() => setMobileOpen(false)}
            />
            <motion.div
              initial={reduced ? { opacity: 0 } : { x: -290 }}
              animate={reduced ? { opacity: 1 } : { x: 0 }}
              exit={reduced ? { opacity: 0 } : { x: -290 }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              className="relative z-10 w-[284px] h-full"
            >
              <SidebarContent isMobile />
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  )
}
