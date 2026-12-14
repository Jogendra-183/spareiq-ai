import React, { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion, useReducedMotion } from 'framer-motion'
import { toast } from 'sonner'
import {
  Lock, User, Mail, Building2, ArrowRight, Eye, EyeOff, Cpu, Activity, ShieldCheck, Layers
} from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import { getApiBaseUrl } from '@/services/api'
import f1Background from '@/assets/f1-exploded-bg.jpg'

export default function LoginPage() {
  const [mode, setMode] = useState('login')
  const [form, setForm] = useState(() => ({
    username: localStorage.getItem('spareiq_remember_user') || '',
    password: '',
    email: '',
    fullName: '',
    department: '',
  }))
  const [rememberMe, setRememberMe] = useState(() => Boolean(localStorage.getItem('spareiq_remember_user')))
  const [showPassword, setShowPassword] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [backendLive, setBackendLive] = useState(true)
  const { login, register } = useAuth()
  const navigate = useNavigate()
  const reduced = useReducedMotion()

  useEffect(() => {
    fetch(`${getApiBaseUrl()}/health`)
      .then((r) => setBackendLive(r.ok))
      .catch(() => setBackendLive(false))
  }, [])

  const handleSubmit = async (e) => {
    e.preventDefault()
    setSubmitting(true)
    try {
      if (mode === 'login') {
        if (rememberMe) {
          localStorage.setItem('spareiq_remember_user', form.username.trim())
        } else {
          localStorage.removeItem('spareiq_remember_user')
        }
        await login({ username: form.username, password: form.password })
        toast.success('Signed in to SpareIQ AI')
      } else {
        await register({
          username: form.username,
          email: form.email,
          fullName: form.fullName,
          password: form.password,
          department: form.department,
        })
        toast.success('Account created successfully')
      }
      navigate('/')
    } catch (err) {
      toast.error(err.response?.data?.message || 'Authentication failed')
    } finally {
      setSubmitting(false)
    }
  }

  const fillDemo = (u, p) => setForm((f) => ({ ...f, username: u, password: p }))

  return (
    <div
      className="relative min-h-screen w-full overflow-x-hidden flex items-center justify-center lg:justify-start bg-[#060C18] text-slate-100"
      style={{
        backgroundImage: `url(${f1Background})`,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
        backgroundRepeat: 'no-repeat',
      }}
    >
      {/* Subtle directional vignette so the left glass card stays crisp while the F1 car remains clear and bright */}
      <div
        className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#050B16]/80 via-[#050B16]/35 to-[#050B16]/10"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-[#050B16]/60 to-transparent"
        aria-hidden="true"
      />

      {/* Top-Right Compact Industrial System Status Indicator */}
      <motion.div
        initial={reduced ? false : { opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
        className="hidden md:flex fixed top-5 right-6 z-20 items-center gap-2.5"
      >
        <div className="flex items-center gap-2 rounded-full border border-cyan-400/25 bg-[#0B1426]/75 backdrop-blur-md px-3.5 py-1.5 text-[11px] font-medium tracking-wide text-slate-200 shadow-lg">
          <span className="relative flex h-2 w-2" aria-hidden="true">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
            <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-400" />
          </span>
          <span className="text-slate-400">SYSTEM STATUS:</span>
          <span className="font-semibold text-emerald-400">{backendLive ? 'OPERATIONAL' : 'CONNECTING'}</span>
        </div>
        <div className="flex items-center gap-2 rounded-full border border-cyan-400/25 bg-[#0B1426]/75 backdrop-blur-md px-3.5 py-1.5 text-[11px] font-medium tracking-wide text-slate-200 shadow-lg">
          <Cpu className="h-3.5 w-3.5 text-cyan-400" />
          <span className="text-slate-400">AI ENGINE:</span>
          <span className="font-semibold text-cyan-300">ACTIVE</span>
        </div>
      </motion.div>

      {/* Bottom-Right Subtle Module Indicators (positioned at corner so the F1 car stays unobstructed) */}
      <motion.div
        initial={reduced ? false : { opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, delay: 0.1 }}
        className="hidden xl:flex fixed bottom-5 right-6 z-20 items-center gap-2.5"
      >
        <div className="flex items-center gap-2 rounded-xl border border-cyan-400/20 bg-[#0B1426]/70 backdrop-blur-md px-3 py-2 text-[11px] text-slate-200 shadow-lg">
          <Layers className="h-3.5 w-3.5 text-cyan-400" />
          <span className="text-slate-400">INVENTORY MONITORING:</span>
          <span className="font-semibold text-teal-300">ACTIVE</span>
        </div>
        <div className="flex items-center gap-2 rounded-xl border border-cyan-400/20 bg-[#0B1426]/70 backdrop-blur-md px-3 py-2 text-[11px] text-slate-200 shadow-lg">
          <Activity className="h-3.5 w-3.5 text-blue-400" />
          <span className="text-slate-400">MAINTENANCE INTELLIGENCE:</span>
          <span className="font-semibold text-cyan-300">ACTIVE</span>
        </div>
      </motion.div>

      {/* Left Floating Translucent Navy Glass Login Card (400-450px width) */}
      <div className="relative z-10 w-full px-4 py-8 sm:px-8 lg:pl-14 xl:pl-20">
        <motion.div
          initial={reduced ? false : { opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
          className="w-full max-w-[430px] mx-auto lg:mx-0 rounded-2xl border border-cyan-400/25 bg-[#0B1426]/82 backdrop-blur-xl p-7 sm:p-8 shadow-[0_24px_64px_rgba(2,6,23,0.72)]"
        >
          {/* SpareIQ AI Logo & Subtitle */}
          <div className="flex items-center justify-between gap-3 mb-5">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#06B6D4] to-[#2563EB] text-white font-bold shadow-lg shadow-cyan-500/25">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <div>
                <div className="text-base font-bold tracking-tight text-white">SpareIQ AI</div>
                <div className="text-[11px] text-cyan-300/90 font-medium">Manufacturing Operations Intelligence</div>
              </div>
            </div>
          </div>

          {/* Heading & Description */}
          <div className="mb-5 space-y-1.5">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-white">
              {mode === 'login' ? 'Welcome to SpareIQ AI' : 'Create Operator Account'}
            </h1>
            <p className="text-xs text-slate-300 leading-relaxed">
              Predict demand. Prevent downtime. Optimize manufacturing operations with intelligent insights.
            </p>
          </div>

          {/* Mode Toggle */}
          <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-900/80 border border-slate-700/70 p-1 mb-5">
            <button
              type="button"
              onClick={() => setMode('login')}
              className={`rounded-lg py-1.5 text-xs font-semibold transition-all ${
                mode === 'login'
                  ? 'bg-gradient-to-r from-[#06B6D4]/25 to-[#2563EB]/30 text-white border border-cyan-400/30 shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => setMode('register')}
              className={`rounded-lg py-1.5 text-xs font-semibold transition-all ${
                mode === 'register'
                  ? 'bg-gradient-to-r from-[#06B6D4]/25 to-[#2563EB]/30 text-white border border-cyan-400/30 shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Register
            </button>
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-3.5">
            <div>
              <label htmlFor="username" className="block text-xs font-medium text-slate-300 mb-1">
                Username
              </label>
              <div className="relative">
                <User className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <input
                  id="username"
                  required
                  type="text"
                  autoComplete="username"
                  placeholder="Enter your username"
                  value={form.username}
                  onChange={(e) => setForm({ ...form, username: e.target.value })}
                  className="w-full h-10 rounded-xl border border-slate-700/80 bg-slate-900/75 pl-9 pr-3 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-400 focus:ring-2 focus:ring-cyan-400/25 transition-colors"
                />
              </div>
            </div>

            {mode === 'register' && (
              <>
                <div>
                  <label htmlFor="fullName" className="block text-xs font-medium text-slate-300 mb-1">
                    Full Name
                  </label>
                  <input
                    id="fullName"
                    required
                    type="text"
                    placeholder="Alex Rivera"
                    value={form.fullName}
                    onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                    className="w-full h-10 rounded-xl border border-slate-700/80 bg-slate-900/75 px-3 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-400 focus:ring-2 focus:ring-cyan-400/25 transition-colors"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="email" className="block text-xs font-medium text-slate-300 mb-1">
                      Work Email
                    </label>
                    <div className="relative">
                      <Mail className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                      <input
                        id="email"
                        required
                        type="email"
                        placeholder="alex@plant.com"
                        value={form.email}
                        onChange={(e) => setForm({ ...form, email: e.target.value })}
                        className="w-full h-10 rounded-xl border border-slate-700/80 bg-slate-900/75 pl-9 pr-3 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-400 focus:ring-2 focus:ring-cyan-400/25 transition-colors"
                      />
                    </div>
                  </div>
                  <div>
                    <label htmlFor="department" className="block text-xs font-medium text-slate-300 mb-1">
                      Department
                    </label>
                    <div className="relative">
                      <Building2 className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                      <input
                        id="department"
                        type="text"
                        placeholder="Reliability"
                        value={form.department}
                        onChange={(e) => setForm({ ...form, department: e.target.value })}
                        className="w-full h-10 rounded-xl border border-slate-700/80 bg-slate-900/75 pl-9 pr-3 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-400 focus:ring-2 focus:ring-cyan-400/25 transition-colors"
                      />
                    </div>
                  </div>
                </div>
              </>
            )}

            <div>
              <label htmlFor="password" className="block text-xs font-medium text-slate-300 mb-1">
                Password
              </label>
              <div className="relative">
                <Lock className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <input
                  id="password"
                  required
                  minLength={mode === 'register' ? 6 : undefined}
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  placeholder="••••••••"
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  className="w-full h-10 rounded-xl border border-slate-700/80 bg-slate-900/75 pl-9 pr-10 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-400 focus:ring-2 focus:ring-cyan-400/25 transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-2.5 p-0.5 text-slate-400 hover:text-cyan-300 transition-colors"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {mode === 'login' && (
              <div className="flex items-center justify-between text-xs pt-0.5">
                <label className="inline-flex items-center gap-2 text-slate-300 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="h-3.5 w-3.5 rounded border-slate-600 bg-slate-900 text-cyan-500 focus:ring-cyan-400"
                  />
                  Remember me
                </label>
                <button
                  type="button"
                  onClick={() => toast.info('Contact your Plant Administrator or use a demo account below to sign in.')}
                  className="text-cyan-400 hover:text-cyan-300 font-medium transition-colors"
                >
                  Forgot password?
                </button>
              </div>
            )}

            <motion.button
              type="submit"
              disabled={submitting}
              whileHover={reduced ? undefined : { scale: 1.01 }}
              whileTap={reduced ? undefined : { scale: 0.99 }}
              className="w-full h-10 mt-1 rounded-xl bg-gradient-to-r from-[#06B6D4] to-[#2563EB] text-sm font-semibold text-white shadow-[0_0_24px_rgba(6,182,212,0.35)] hover:shadow-[0_0_30px_rgba(6,182,212,0.55)] transition-all flex items-center justify-center gap-2 disabled:opacity-60"
            >
              {submitting ? 'Authenticating...' : mode === 'login' ? 'Sign In' : 'Create Account'}
              <ArrowRight className="h-4 w-4" />
            </motion.button>
          </form>

          {/* Demo Credentials & Register Switch */}
          {mode === 'login' ? (
            <div className="mt-5 pt-4 border-t border-slate-700/70 space-y-2.5">
              <div className="flex items-center justify-between text-[11px] text-slate-400">
                <span>Quick Demo Fill</span>
                <button
                  type="button"
                  onClick={() => setMode('register')}
                  className="text-cyan-400 hover:text-cyan-300 font-medium"
                >
                  Need an account? Register
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => fillDemo('admin', 'Admin@123')}
                  className="rounded-xl border border-slate-700/80 bg-slate-900/60 py-1.5 px-3 text-xs font-medium text-slate-200 hover:border-cyan-400/40 hover:bg-slate-800/80 transition-colors"
                >
                  Admin (admin)
                </button>
                <button
                  type="button"
                  onClick={() => fillDemo('engineer', 'Engineer@123')}
                  className="rounded-xl border border-slate-700/80 bg-slate-900/60 py-1.5 px-3 text-xs font-medium text-slate-200 hover:border-cyan-400/40 hover:bg-slate-800/80 transition-colors"
                >
                  Engineer (engineer)
                </button>
              </div>
            </div>
          ) : (
            <div className="mt-4 pt-3 border-t border-slate-700/70 text-center text-xs text-slate-400">
              Already have an account?{' '}
              <button type="button" onClick={() => setMode('login')} className="text-cyan-400 hover:text-cyan-300 font-medium">
                Sign In
              </button>
            </div>
          )}
        </motion.div>
      </div>
    </div>
  )
}
