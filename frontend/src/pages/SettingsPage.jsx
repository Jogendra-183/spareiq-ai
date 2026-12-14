import React, { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { Cpu, Save, RefreshCw, Sun, Moon, User } from 'lucide-react'
import { settingsApi } from '@/services/api'
import { useTheme } from '@/context/ThemeContext'
import { useAuth } from '@/context/AuthContext'
import { PageLoader, ErrorState } from '@/components/ui/state-views'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input, Select } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'

export default function SettingsPage() {
  const [ollama, setOllama] = useState(null)
  const [form, setForm] = useState({
    baseUrl: 'http://127.0.0.1:11434',
    model: 'llama3.2:3b',
    timeoutSeconds: 180,
    temperature: 0.2,
    topP: 0.9,
    numCtx: 4096,
  })
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState(null)
  const { theme, toggleTheme } = useTheme()
  const { user } = useAuth()

  const load = () => {
    setLoading(true)
    settingsApi
      .getOllama()
      .then((res) => {
        setOllama(res)
        setForm({
          baseUrl: res.baseUrl,
          model: res.model,
          timeoutSeconds: res.timeoutSeconds,
          temperature: res.temperature,
          topP: res.topP,
          numCtx: res.numCtx,
        })
      })
      .catch((err) => setError(err.response?.data?.message || err.message))
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    load()
  }, [])

  const saveSettings = async (e) => {
    e.preventDefault()
    setSaving(true)
    try {
      const updated = await settingsApi.updateOllama({
        ...form,
        timeoutSeconds: Number(form.timeoutSeconds),
        temperature: Number(form.temperature),
        topP: Number(form.topP),
        numCtx: Number(form.numCtx),
      })
      setOllama(updated)
      toast.success('Ollama configuration updated')
    } catch {
      toast.error('Failed to update settings')
    } finally {
      setSaving(false)
    }
  }

  if (loading) return <PageLoader cards={2} />
  if (error) return <ErrorState message={error} onRetry={load} />

  return (
    <div className="space-y-6 max-w-4xl">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-[#2563EB]/10 p-2.5 text-[#2563EB]">
              <Cpu className="h-5 w-5" />
            </div>
            <div>
              <CardTitle className="text-base">Ollama Local LLM Configuration</CardTitle>
              <CardDescription>Configure local Ollama REST endpoint, model selection, timeout, and generation parameters</CardDescription>
            </div>
          </div>
          <Badge status={ollama?.reachable ? 'HEALTHY' : 'WARNING'}>
            {ollama?.reachable ? 'Connected' : 'Offline'}
          </Badge>
        </CardHeader>
        <CardContent>
          <form onSubmit={saveSettings} className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div>
              <label className="font-medium">Ollama Base URL</label>
              <Input value={form.baseUrl} onChange={(e) => setForm({ ...form, baseUrl: e.target.value })} className="mt-1" />
            </div>
            <div>
              <label className="font-medium">Active Model</label>
              {ollama?.availableModels?.length > 0 ? (
                <Select className="w-full mt-1" value={form.model} onChange={(e) => setForm({ ...form, model: e.target.value })}>
                  {ollama.availableModels.map((m) => <option key={m} value={m}>{m}</option>)}
                </Select>
              ) : (
                <Input value={form.model} onChange={(e) => setForm({ ...form, model: e.target.value })} className="mt-1" />
              )}
            </div>
            <div>
              <label className="font-medium">Request Timeout (seconds)</label>
              <Input type="number" min="5" value={form.timeoutSeconds} onChange={(e) => setForm({ ...form, timeoutSeconds: e.target.value })} className="mt-1" />
            </div>
            <div>
              <label className="font-medium">Temperature (0.0 – 1.0)</label>
              <Input type="number" step="0.05" min="0" max="1.5" value={form.temperature} onChange={(e) => setForm({ ...form, temperature: e.target.value })} className="mt-1" />
            </div>
            <div>
              <label className="font-medium">Top P</label>
              <Input type="number" step="0.05" min="0.1" max="1" value={form.topP} onChange={(e) => setForm({ ...form, topP: e.target.value })} className="mt-1" />
            </div>
            <div>
              <label className="font-medium">Context Window (num_ctx)</label>
              <Input type="number" step="512" min="512" value={form.numCtx} onChange={(e) => setForm({ ...form, numCtx: e.target.value })} className="mt-1" />
            </div>
            <div className="sm:col-span-2 flex justify-between items-center pt-3 border-t border-border">
              <Button type="button" variant="outline" size="sm" onClick={load}>
                <RefreshCw className="h-3.5 w-3.5" /> Test Connection
              </Button>
              <Button type="submit" size="sm" disabled={saving}>
                <Save className="h-3.5 w-3.5" /> {saving ? 'Saving...' : 'Save Configuration'}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
        <Card>
          <CardHeader>
            <CardTitle>Appearance</CardTitle>
            <CardDescription>Switch between light enterprise and dark mode</CardDescription>
          </CardHeader>
          <CardContent className="flex items-center justify-between">
            <span className="text-xs font-medium">Current Theme: <strong className="uppercase">{theme}</strong></span>
            <Button variant="outline" size="sm" onClick={toggleTheme}>
              {theme === 'dark' ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4" />}
              Toggle Mode
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center gap-2.5">
            <User className="h-4 w-4 text-[#2563EB]" />
            <div>
              <CardTitle>Operator Profile</CardTitle>
              <CardDescription>Authenticated JWT session details</CardDescription>
            </div>
          </CardHeader>
          <CardContent className="text-xs space-y-1.5">
            <div>Name: <strong>{user?.fullName}</strong></div>
            <div>Username: <span className="font-mono">{user?.username}</span></div>
            <div>Department: {user?.department}</div>
            <div>Roles: {user?.roles?.join(', ')}</div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
