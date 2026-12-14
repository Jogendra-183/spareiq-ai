import React from 'react'
import { ArrowUp, ArrowDown, RotateCcw, Sun, Moon, Eye, EyeOff } from 'lucide-react'
import { SlideOverDrawer } from '@/components/ui/motion'
import { Button } from '@/components/ui/button'
import { useTheme } from '@/context/ThemeContext'

export default function DashboardCustomizer({
  open,
  onClose,
  prefs,
  setPrefs,
  onSave,
  onRestoreDefault,
}) {
  const { theme, setTheme } = useTheme()

  const toggleWidget = (id) => {
    setPrefs((prev) => ({
      ...prev,
      widgets: prev.widgets.map((w) => (w.id === id ? { ...w, visible: !w.visible } : w)),
    }))
  }

  const moveWidget = (idx, dir) => {
    setPrefs((prev) => {
      const next = [...prev.widgets]
      const target = idx + dir
      if (target < 0 || target >= next.length) return prev
      const [item] = next.splice(idx, 1)
      next.splice(target, 0, item)
      return { ...prev, widgets: next }
    })
  }

  const resizeWidget = (id, span) => {
    setPrefs((prev) => ({
      ...prev,
      widgets: prev.widgets.map((w) => (w.id === id ? { ...w, span } : w)),
    }))
  }

  return (
    <SlideOverDrawer
      open={open}
      onClose={onClose}
      title="Customize Command Center"
      subtitle="Add/remove widgets, rearrange order, resize spans, and choose density or theme."
    >
      <div className="space-y-6 text-xs">
        {/* Theme & Density */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="rounded-xl border border-border p-3.5 space-y-2">
            <div className="font-semibold">Theme</div>
            <div className="grid grid-cols-2 gap-1.5">
              <Button size="sm" variant={theme === 'light' ? 'default' : 'outline'} onClick={() => setTheme('light')}>
                <Sun className="h-3.5 w-3.5" /> Light
              </Button>
              <Button size="sm" variant={theme === 'dark' ? 'default' : 'outline'} onClick={() => setTheme('dark')}>
                <Moon className="h-3.5 w-3.5" /> Dark
              </Button>
            </div>
          </div>

          <div className="rounded-xl border border-border p-3.5 space-y-2">
            <div className="font-semibold">Layout Density</div>
            <div className="grid grid-cols-3 gap-1">
              {['compact', 'comfortable', 'spacious'].map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setPrefs((p) => ({ ...p, density: d }))}
                  className={`rounded-lg py-1.5 px-1 capitalize font-medium border transition-colors ${
                    prefs.density === d
                      ? 'bg-[#2563EB] text-white border-[#2563EB]'
                      : 'bg-background border-border hover:bg-muted'
                  }`}
                >
                  {d}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Widgets List */}
        <div className="space-y-2.5">
          <div className="font-semibold text-sm">Dashboard Widgets</div>
          {prefs.widgets.map((w, idx) => (
            <div
              key={w.id}
              className="rounded-xl border border-border bg-background/70 p-3 flex flex-wrap items-center justify-between gap-2"
            >
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => toggleWidget(w.id)}
                  className={`p-1.5 rounded-lg border ${
                    w.visible ? 'border-[#059669]/30 bg-[#059669]/10 text-[#059669]' : 'border-border text-muted-foreground'
                  }`}
                  title={w.visible ? 'Hide widget' : 'Show widget'}
                >
                  {w.visible ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                </button>
                <span className={`font-medium ${!w.visible && 'line-through text-muted-foreground'}`}>{w.title}</span>
              </div>

              <div className="flex items-center gap-1.5">
                {w.resizable && (
                  <select
                    aria-label={`Resize ${w.title}`}
                    value={w.span}
                    onChange={(e) => resizeWidget(w.id, Number(e.target.value))}
                    className="h-7 rounded-lg border border-border bg-card px-2 text-[11px]"
                  >
                    <option value={4}>1/3 Width</option>
                    <option value={6}>1/2 Width</option>
                    <option value={8}>2/3 Width</option>
                    <option value={12}>Full Width</option>
                  </select>
                )}
                <button
                  type="button"
                  disabled={idx === 0}
                  onClick={() => moveWidget(idx, -1)}
                  className="p-1.5 rounded-lg border border-border hover:bg-muted disabled:opacity-40"
                  title="Move up"
                >
                  <ArrowUp className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  disabled={idx === prefs.widgets.length - 1}
                  onClick={() => moveWidget(idx, 1)}
                  className="p-1.5 rounded-lg border border-border hover:bg-muted disabled:opacity-40"
                  title="Move down"
                >
                  <ArrowDown className="h-3 w-3" />
                </button>
              </div>
            </div>
          ))}
        </div>

        <div className="flex items-center justify-between gap-2 pt-3 border-t border-border">
          <Button variant="outline" size="sm" onClick={onRestoreDefault}>
            <RotateCcw className="h-3.5 w-3.5" /> Restore Default
          </Button>
          <Button size="sm" onClick={onSave}>
            Save Layout Preferences
          </Button>
        </div>
      </div>
    </SlideOverDrawer>
  )
}
