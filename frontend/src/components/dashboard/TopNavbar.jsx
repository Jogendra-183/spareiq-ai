import React, { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion'
import {
  Search, Bell, Moon, Sun, Menu, ChevronDown, Settings, Database, LogOut,
  Package, Cpu, Truck, Wrench
} from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import { useTheme } from '@/context/ThemeContext'
import { dashboardApi, maintenanceApi, settingsApi, sparePartsApi, supplierApi } from '@/services/api'
import { Badge } from '@/components/ui/badge'
import { Dialog, DialogContent } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'

export default function TopNavbar({ onOpenMobile }) {
  const [ollamaInfo, setOllamaInfo] = useState(null)
  const [alerts, setAlerts] = useState([])
  const [notifOpen, setNotifOpen] = useState(false)
  const [profileOpen, setProfileOpen] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [searchPool, setSearchPool] = useState({ parts: [], machines: [], suppliers: [], orders: [] })
  const { user, logout } = useAuth()
  const { theme, toggleTheme } = useTheme()
  const navigate = useNavigate()
  const reduced = useReducedMotion()
  const notifRef = useRef(null)
  const profileRef = useRef(null)

  useEffect(() => {
    settingsApi.getOllama().then(setOllamaInfo).catch(() => {})
    dashboardApi.getAlerts().then((res) => setAlerts(res || [])).catch(() => {})
  }, [])

  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        openSearch()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (notifRef.current && !notifRef.current.contains(e.target)) setNotifOpen(false)
      if (profileRef.current && !profileRef.current.contains(e.target)) setProfileOpen(false)
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  const openSearch = async () => {
    setSearchOpen(true)
    if (searchPool.parts.length === 0) {
      try {
        const [p, m, s] = await Promise.all([
          sparePartsApi.list({ size: 100 }),
          maintenanceApi.summary(),
          supplierApi.performance(),
        ])
        setSearchPool({
          parts: p.content || [],
          machines: m.machinePriorities || [],
          suppliers: s.suppliers || [],
          orders: m.workOrders || [],
        })
      } catch {
        // fail gracefully
      }
    }
  }

  const q = searchQuery.trim().toLowerCase()
  const matchedParts = q
    ? searchPool.parts.filter((p) => `${p.partCode} ${p.partName} ${p.category}`.toLowerCase().includes(q)).slice(0, 5)
    : searchPool.parts.slice(0, 4)
  const matchedMachines = q
    ? searchPool.machines.filter((m) => `${m.machineCode} ${m.machineName}`.toLowerCase().includes(q)).slice(0, 4)
    : []
  const matchedSuppliers = q
    ? searchPool.suppliers.filter((s) => `${s.supplierCode} ${s.supplierName}`.toLowerCase().includes(q)).slice(0, 3)
    : []
  const matchedOrders = q
    ? searchPool.orders.filter((w) => `${w.workOrderCode} ${w.title}`.toLowerCase().includes(q)).slice(0, 3)
    : []

  const initials = (user?.fullName || user?.username || 'U')
    .split(' ')
    .map((s) => s[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()

  return (
    <>
      <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-3 border-b border-border bg-white/95 dark:bg-[#0B1426]/90 backdrop-blur-md px-4 lg:px-6">
        {/* Left: Mobile Trigger + Global Search */}
        <div className="flex items-center gap-3 flex-1 min-w-0 max-w-xl">
          <button
            onClick={onOpenMobile}
            className="lg:hidden p-2 rounded-xl border border-border hover:bg-muted shrink-0"
            aria-label="Open navigation menu"
          >
            <Menu className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={openSearch}
            className="w-full flex items-center justify-between gap-2 h-10 rounded-xl border border-border bg-[#F8FAFC] dark:bg-slate-900/70 px-3.5 text-xs text-muted-foreground hover:border-[#2563EB]/50 transition-colors"
          >
            <span className="flex items-center gap-2 min-w-0">
              <Search className="h-4 w-4 shrink-0 text-muted-foreground" />
              <span className="truncate">Search spare parts, machines, suppliers, work orders...</span>
            </span>
            <kbd className="hidden sm:inline-flex items-center rounded-md border border-border bg-card px-2 py-0.5 text-[11px] font-medium text-muted-foreground shrink-0">
              Ctrl + K
            </kbd>
          </button>
        </div>

        {/* Right: Ollama Status, Notifications, Theme, User Profile */}
        <div className="flex items-center gap-2.5 shrink-0">
          {/* Ollama Status */}
          <button
            type="button"
            onClick={() => navigate('/settings')}
            title={ollamaInfo?.reachable ? `Ollama model: ${ollamaInfo.model}` : 'Ollama offline — click to configure'}
            className={cn(
              'hidden sm:flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors',
              ollamaInfo?.reachable
                ? 'border-[#059669]/25 bg-[#059669]/10 text-[#059669] dark:text-emerald-300'
                : 'border-border bg-muted text-muted-foreground'
            )}
          >
            <span className="relative flex h-2 w-2" aria-hidden="true">
              {ollamaInfo?.reachable ? (
                <>
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#059669] opacity-75" />
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-[#059669]" />
                </>
              ) : (
                <span className="relative inline-flex rounded-full h-2 w-2 bg-slate-400" />
              )}
            </span>
            <span>{ollamaInfo?.reachable ? 'AI Online' : 'AI Offline'}</span>
          </button>

          {/* Notification Bell */}
          <div className="relative" ref={notifRef}>
            <button
              type="button"
              onClick={() => setNotifOpen((o) => !o)}
              className="relative flex h-9 w-9 items-center justify-center rounded-full border border-border bg-card hover:bg-muted transition-colors"
              aria-label="Notifications"
            >
              <Bell className="h-4 w-4 text-foreground" />
              {alerts.length > 0 && (
                <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#DC2626] px-1 text-[10px] font-bold text-white tabular-nums">
                  {alerts.length}
                </span>
              )}
            </button>

            <AnimatePresence>
              {notifOpen && (
                <motion.div
                  initial={reduced ? false : { opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={reduced ? undefined : { opacity: 0, y: 4 }}
                  className="absolute right-0 mt-2 w-80 rounded-2xl border border-border bg-card p-3 shadow-xl z-40"
                >
                  <div className="flex items-center justify-between pb-2 border-b border-border">
                    <span className="text-xs font-semibold">Live Operational Alerts ({alerts.length})</span>
                    <button
                      onClick={() => {
                        setNotifOpen(false)
                        navigate('/shortages')
                      }}
                      className="text-[11px] font-medium text-[#2563EB] hover:underline"
                    >
                      View Shortages
                    </button>
                  </div>
                  <div className="max-h-72 overflow-y-auto divide-y divide-border mt-1">
                    {alerts.length === 0 ? (
                      <div className="py-6 text-center text-xs text-muted-foreground">No unread alerts</div>
                    ) : (
                      alerts.slice(0, 6).map((a) => (
                        <button
                          key={a.id}
                          onClick={() => {
                            setNotifOpen(false)
                            navigate(a.category === 'MACHINE_RISK' ? '/maintenance' : a.category === 'SUPPLIER_DELAY' ? '/suppliers' : '/shortages')
                          }}
                          className="w-full text-left py-2.5 px-1.5 hover:bg-muted/50 rounded-lg transition-colors space-y-1"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-foreground">{a.title}</span>
                            <Badge status={a.severity}>{a.severity}</Badge>
                          </div>
                          <p className="text-[11px] text-muted-foreground line-clamp-2">{a.message}</p>
                        </button>
                      ))
                    )}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Theme Toggle */}
          <button
            type="button"
            onClick={toggleTheme}
            className="flex h-9 w-9 items-center justify-center rounded-full border border-border bg-card hover:bg-muted transition-colors"
            title="Toggle Dark / Light Mode"
            aria-label="Toggle Dark / Light Mode"
          >
            <motion.div
              key={theme}
              initial={reduced ? false : { rotate: -30, scale: 0.85, opacity: 0 }}
              animate={{ rotate: 0, scale: 1, opacity: 1 }}
              transition={{ duration: 0.2 }}
            >
              {theme === 'dark' ? (
                <Sun className="h-4 w-4 text-amber-400" />
              ) : (
                <Moon className="h-4 w-4 text-slate-700" />
              )}
            </motion.div>
          </button>

          {/* User Profile & Dropdown */}
          <div className="relative" ref={profileRef}>
            <button
              type="button"
              onClick={() => setProfileOpen((o) => !o)}
              className="flex items-center gap-2.5 rounded-full pl-1 pr-2.5 py-1 hover:bg-muted/70 transition-colors"
            >
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#2563EB] to-[#06B6D4] text-xs font-bold text-white shadow-sm">
                {initials}
              </div>
              <div className="hidden md:block text-left leading-tight">
                <div className="text-xs font-semibold text-foreground">{user?.fullName || user?.username}</div>
                <div className="text-[11px] text-muted-foreground">{user?.department || 'Operations'}</div>
              </div>
              <ChevronDown className="hidden md:block h-3.5 w-3.5 text-muted-foreground" />
            </button>

            <AnimatePresence>
              {profileOpen && (
                <motion.div
                  initial={reduced ? false : { opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={reduced ? undefined : { opacity: 0, y: 4 }}
                  className="absolute right-0 mt-2 w-56 rounded-2xl border border-border bg-card p-1.5 shadow-xl z-40 text-xs"
                >
                  <div className="px-2.5 py-2 border-b border-border mb-1">
                    <div className="font-semibold text-foreground">{user?.fullName || user?.username}</div>
                    <div className="text-[11px] text-muted-foreground">{user?.email || user?.roles?.join(', ')}</div>
                  </div>
                  <button
                    onClick={() => {
                      setProfileOpen(false)
                      navigate('/settings')
                    }}
                    className="w-full flex items-center gap-2 rounded-lg px-2.5 py-2 hover:bg-muted text-foreground"
                  >
                    <Settings className="h-3.5 w-3.5 text-[#2563EB]" /> Settings &amp; Ollama
                  </button>
                  <button
                    onClick={() => {
                      setProfileOpen(false)
                      navigate('/datasets')
                    }}
                    className="w-full flex items-center gap-2 rounded-lg px-2.5 py-2 hover:bg-muted text-foreground"
                  >
                    <Database className="h-3.5 w-3.5 text-[#0D9488]" /> Dataset Management
                  </button>
                  <button
                    onClick={logout}
                    className="w-full flex items-center gap-2 rounded-lg px-2.5 py-2 hover:bg-muted text-[#DC2626]"
                  >
                    <LogOut className="h-3.5 w-3.5" /> Sign Out
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </header>

      {/* Global Command Search Modal (Ctrl + K) */}
      <Dialog open={searchOpen} onOpenChange={setSearchOpen}>
        <DialogContent title="Command Search" description="Jump directly to spare parts, machines, suppliers, or work orders.">
          <div className="space-y-4">
            <Input
              autoFocus
              placeholder="Type part code (SP0003), machine (MCH001), supplier, or work order..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            <div className="max-h-80 overflow-y-auto space-y-3 text-xs">
              {matchedParts.length > 0 && (
                <div className="space-y-1">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Spare Parts</div>
                  {matchedParts.map((p) => (
                    <button
                      key={p.id}
                      onClick={() => {
                        setSearchOpen(false)
                        navigate(`/inventory/${p.id}`)
                      }}
                      className="w-full flex items-center justify-between rounded-xl px-3 py-2 hover:bg-muted text-left"
                    >
                      <span className="flex items-center gap-2">
                        <Package className="h-3.5 w-3.5 text-[#2563EB]" />
                        <strong className="font-mono">{p.partCode}</strong> {p.partName}
                      </span>
                      <Badge status={p.stockoutRisk}>{p.availableStock} avail</Badge>
                    </button>
                  ))}
                </div>
              )}

              {matchedMachines.length > 0 && (
                <div className="space-y-1">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Machines</div>
                  {matchedMachines.map((m) => (
                    <button
                      key={m.assetId}
                      onClick={() => {
                        setSearchOpen(false)
                        navigate('/maintenance')
                      }}
                      className="w-full flex items-center justify-between rounded-xl px-3 py-2 hover:bg-muted text-left"
                    >
                      <span className="flex items-center gap-2">
                        <Cpu className="h-3.5 w-3.5 text-[#D97706]" />
                        <strong className="font-mono">{m.machineCode}</strong> {m.machineName}
                      </span>
                      <Badge status={m.maintenancePriority}>Score {m.ruleBasedRiskScore}</Badge>
                    </button>
                  ))}
                </div>
              )}

              {matchedSuppliers.length > 0 && (
                <div className="space-y-1">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Suppliers</div>
                  {matchedSuppliers.map((s) => (
                    <button
                      key={s.id}
                      onClick={() => {
                        setSearchOpen(false)
                        navigate('/suppliers')
                      }}
                      className="w-full flex items-center justify-between rounded-xl px-3 py-2 hover:bg-muted text-left"
                    >
                      <span className="flex items-center gap-2">
                        <Truck className="h-3.5 w-3.5 text-[#0D9488]" />
                        <strong className="font-mono">{s.supplierCode}</strong> {s.supplierName}
                      </span>
                      <span className="text-muted-foreground">{s.estimatedLeadTimeDays}d lead</span>
                    </button>
                  ))}
                </div>
              )}

              {matchedOrders.length > 0 && (
                <div className="space-y-1">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Work Orders</div>
                  {matchedOrders.map((w) => (
                    <button
                      key={w.id}
                      onClick={() => {
                        setSearchOpen(false)
                        navigate('/maintenance')
                      }}
                      className="w-full flex items-center justify-between rounded-xl px-3 py-2 hover:bg-muted text-left"
                    >
                      <span className="flex items-center gap-2">
                        <Wrench className="h-3.5 w-3.5 text-[#6366F1]" />
                        <strong className="font-mono">{w.workOrderCode}</strong> {w.title}
                      </span>
                      <Badge status={w.status}>{w.status}</Badge>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}
