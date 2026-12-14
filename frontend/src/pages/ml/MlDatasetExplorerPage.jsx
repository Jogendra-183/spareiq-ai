import React, { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { Upload, Table2, AlertTriangle, Link2, CheckCircle2 } from 'lucide-react'
import { mlApi } from '@/services/api'
import { PageLoader, ErrorState } from '@/components/ui/state-views'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Select } from '@/components/ui/input'

export default function MlDatasetExplorerPage() {
  const [datasets, setDatasets] = useState([])
  const [selectedId, setSelectedId] = useState('')
  const [profile, setProfile] = useState(null)
  const [preview, setPreview] = useState(null)
  const [activeSheet, setActiveSheet] = useState('')
  const [loading, setLoading] = useState(true)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState(null)

  const loadList = async (pickId) => {
    setLoading(true)
    setError(null)
    try {
      const list = await mlApi.listDatasets()
      setDatasets(list || [])
      const target = pickId || list?.[0]?.datasetId || ''
      setSelectedId(target)
      if (target) {
        await loadDatasetDetail(target)
      }
    } catch (err) {
      setError(err.response?.data?.message || err.message)
    } finally {
      setLoading(false)
    }
  }

  const loadDatasetDetail = async (id, sheetName) => {
    const [prof, prev] = await Promise.all([
      mlApi.profileDataset(id),
      mlApi.previewDataset(id, sheetName, 25),
    ])
    setProfile(prof)
    setPreview(prev)
    setActiveSheet(prev.activeSheet)
  }

  useEffect(() => {
    loadList()
  }, [])

  const handleUpload = async (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    setUploading(true)
    try {
      const res = await mlApi.uploadDataset(file)
      toast.success(`Uploaded ${res.filename} (${res.totalRows} rows)`)
      await loadList(res.datasetId)
    } catch (err) {
      toast.error(err.response?.data?.message || 'Dataset upload failed')
    } finally {
      setUploading(false)
    }
  }

  const switchDataset = async (id) => {
    setSelectedId(id)
    try {
      await loadDatasetDetail(id)
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load dataset profile')
    }
  }

  const switchSheet = async (sheet) => {
    setActiveSheet(sheet)
    try {
      const prev = await mlApi.previewDataset(selectedId, sheet, 25)
      setPreview(prev)
    } catch {
      toast.error('Failed to preview worksheet')
    }
  }

  if (loading) return <PageLoader />
  if (error) return <ErrorState message={error} onRetry={() => loadList()} />

  const activeProf = profile?.sheetProfiles?.[activeSheet]

  return (
    <div className="space-y-6">
      {/* Upload & Dataset Selector */}
      <Card>
        <CardHeader className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-[#2563EB]/10 p-2.5 text-[#2563EB]">
              <Table2 className="h-5 w-5" />
            </div>
            <div>
              <CardTitle className="text-base">ML Dataset Explorer</CardTitle>
              <CardDescription>
                Upload multi-sheet Excel (.xlsx/.xls) or CSV datasets, inspect schemas, missing values, duplicates, statistics &amp; FK joins
              </CardDescription>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Select value={selectedId} onChange={(e) => switchDataset(e.target.value)} aria-label="Select dataset">
              {datasets.map((d) => (
                <option key={d.datasetId} value={d.datasetId}>
                  {d.filename} ({d.totalRows} rows)
                </option>
              ))}
            </Select>
            <label className="inline-flex items-center gap-2 rounded-xl bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white cursor-pointer hover:bg-[#1D4ED8] transition-colors">
              <Upload className="h-3.5 w-3.5" />
              {uploading ? 'Uploading...' : 'Upload Excel / CSV'}
              <input type="file" accept=".xlsx,.xls,.csv" className="hidden" onChange={handleUpload} disabled={uploading} />
            </label>
          </div>
        </CardHeader>
      </Card>

      {/* Sheet Tabs */}
      {preview?.sheets?.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {preview.sheets.map((s) => (
            <Button
              key={s}
              size="sm"
              variant={activeSheet === s ? 'default' : 'outline'}
              onClick={() => switchSheet(s)}
            >
              {s} ({profile?.sheetProfiles?.[s]?.rowCount ?? 0})
            </Button>
          ))}
        </div>
      )}

      {/* Sheet Summary Metrics */}
      {activeProf && (
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          <Card><CardContent className="p-4"><div className="text-xs text-muted-foreground">Rows</div><div className="text-xl font-bold tabular-nums">{activeProf.rowCount}</div></CardContent></Card>
          <Card><CardContent className="p-4"><div className="text-xs text-muted-foreground">Columns</div><div className="text-xl font-bold tabular-nums">{activeProf.columnCount}</div></CardContent></Card>
          <Card><CardContent className="p-4"><div className="text-xs text-muted-foreground">Numerical / Cat</div><div className="text-xl font-bold tabular-nums">{activeProf.numericalColumns.length} / {activeProf.categoricalColumns.length}</div></CardContent></Card>
          <Card><CardContent className="p-4"><div className="text-xs text-muted-foreground">Missing Cells</div><div className="text-xl font-bold text-[#D97706] tabular-nums">{activeProf.missingValuesTotal}</div></CardContent></Card>
          <Card><CardContent className="p-4"><div className="text-xs text-muted-foreground">Duplicates</div><div className="text-xl font-bold tabular-nums">{activeProf.duplicateRows} rows / {activeProf.duplicatePrimaryKeys} PK</div></CardContent></Card>
        </div>
      )}

      {/* Validation Errors & Relational Joins */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><Link2 className="h-4 w-4 text-[#0D9488]" /> Relational Integrity &amp; Foreign Key Joins</CardTitle>
            <CardDescription>Cross-sheet key verification (part_id, asset_id, supplier_id, compatible_asset_id)</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2.5 text-xs">
            {profile?.relationships?.length ? (
              profile.relationships.map((rel, i) => (
                <div key={i} className="rounded-xl border border-border p-3 flex items-center justify-between gap-2">
                  <div>
                    <div className="font-mono font-semibold">{rel.from} → {rel.to}</div>
                    {rel.unmatchedKeys?.length > 0 && (
                      <div className="text-[#D97706] text-[11px] mt-0.5">Unmatched: {rel.unmatchedKeys.join(', ')}</div>
                    )}
                  </div>
                  <Badge status={rel.unmatchedKeys?.length ? 'WARNING' : 'HEALTHY'}>
                    {rel.matchedCount} matched
                  </Badge>
                </div>
              ))
            ) : (
              <div className="text-muted-foreground">Single-table CSV dataset (no multi-sheet FK joins).</div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><AlertTriangle className="h-4 w-4 text-[#D97706]" /> Data Validation Findings</CardTitle>
            <CardDescription>Missing sheets, duplicate keys, or orphan references</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2 text-xs">
            {profile?.validationErrors?.length ? (
              profile.validationErrors.map((err, i) => (
                <div key={i} className="rounded-xl border border-[#D97706]/30 bg-[#D97706]/5 p-3 flex items-center justify-between gap-2">
                  <span><strong className="font-mono">[{err.sheet}]</strong> {err.message}</span>
                  <Badge status={err.severity === 'ERROR' ? 'CRITICAL' : 'WARNING'}>{err.severity}</Badge>
                </div>
              ))
            ) : (
              <div className="rounded-xl border border-[#059669]/30 bg-[#059669]/5 p-4 flex items-center gap-2 text-[#059669]">
                <CheckCircle2 className="h-4 w-4" /> All core sheets, primary keys, and relationships validated cleanly.
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Column Schema & Statistical Summary */}
      {activeProf && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <Card>
            <CardHeader>
              <CardTitle>Column Data Types &amp; Missingness ({activeSheet})</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto rounded-xl border border-border max-h-72 overflow-y-auto">
                <table className="w-full text-xs">
                  <thead className="bg-muted/60 text-muted-foreground uppercase text-[10px]">
                    <tr>
                      <th className="p-2.5 text-left">Column</th>
                      <th className="p-2.5 text-left">Kind</th>
                      <th className="p-2.5 text-left">Dtype</th>
                      <th className="p-2.5 text-right">Unique</th>
                      <th className="p-2.5 text-right">Missing</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border tabular-nums">
                    {activeProf.columns.map((c) => (
                      <tr key={c.name}>
                        <td className="p-2.5 font-mono font-semibold">{c.name}</td>
                        <td className="p-2.5"><Badge status={c.kind === 'numerical' ? 'MEDIUM' : 'LOW'}>{c.kind}</Badge></td>
                        <td className="p-2.5 text-muted-foreground">{c.dtype}</td>
                        <td className="p-2.5 text-right">{c.uniqueCount}</td>
                        <td className="p-2.5 text-right">{c.missingCount} ({c.missingPct}%)</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Numerical Statistical Summary</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto rounded-xl border border-border max-h-72 overflow-y-auto">
                <table className="w-full text-xs">
                  <thead className="bg-muted/60 text-muted-foreground uppercase text-[10px]">
                    <tr>
                      <th className="p-2.5 text-left">Column</th>
                      <th className="p-2.5 text-right">Mean</th>
                      <th className="p-2.5 text-right">Std</th>
                      <th className="p-2.5 text-right">Min</th>
                      <th className="p-2.5 text-right">50%</th>
                      <th className="p-2.5 text-right">Max</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border tabular-nums">
                    {Object.entries(activeProf.numericStats || {}).map(([col, st]) => (
                      <tr key={col}>
                        <td className="p-2.5 font-mono font-semibold">{col}</td>
                        <td className="p-2.5 text-right">{st.mean}</td>
                        <td className="p-2.5 text-right">{st.std}</td>
                        <td className="p-2.5 text-right">{st.min}</td>
                        <td className="p-2.5 text-right">{st['50%']}</td>
                        <td className="p-2.5 text-right">{st.max}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Records Preview */}
      {preview && (
        <Card>
          <CardHeader>
            <CardTitle>Dataset Preview — {activeSheet} (First {preview.rows.length} of {preview.totalRows} rows)</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto rounded-xl border border-border">
              <table className="w-full text-[11px]">
                <thead className="bg-muted/60 text-muted-foreground">
                  <tr>
                    {preview.columns.map((c) => <th key={c} className="p-2 text-left whitespace-nowrap">{c}</th>)}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border tabular-nums">
                  {preview.rows.map((r, i) => (
                    <tr key={i} className="hover:bg-muted/40">
                      {preview.columns.map((c) => <td key={c} className="p-2 whitespace-nowrap">{String(r[c] ?? '')}</td>)}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
