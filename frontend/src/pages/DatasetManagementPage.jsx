import React, { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { toast } from 'sonner'
import { Upload, Database, RefreshCw, Download, CheckCircle2, AlertTriangle, FileSpreadsheet } from 'lucide-react'
import { datasetApi } from '@/services/api'
import { AnimatedNumber } from '@/components/ui/motion'
import { PageLoader, ErrorState } from '@/components/ui/state-views'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Select } from '@/components/ui/input'

export default function DatasetManagementPage() {
  const [status, setStatus] = useState(null)
  const [file, setFile] = useState(null)
  const [mode, setMode] = useState('REFRESH')
  const [previewData, setPreviewData] = useState(null)
  const [activeSheet, setActiveSheet] = useState('parts_master')
  const [importSummary, setImportSummary] = useState(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState(0)
  const [error, setError] = useState(null)

  const loadStatus = () => {
    setLoading(true)
    datasetApi
      .status()
      .then(setStatus)
      .catch((err) => setError(err.response?.data?.message || err.message))
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    loadStatus()
  }, [])

  const startProgress = () => {
    setProgress(15)
    return setInterval(() => {
      setProgress((p) => (p < 88 ? p + 12 : p))
    }, 180)
  }

  const handleFileChange = async (e) => {
    const f = e.target.files?.[0]
    if (!f) return
    setFile(f)
    setImportSummary(null)
    setBusy(true)
    const timer = startProgress()
    try {
      const val = await datasetApi.preview(f)
      setPreviewData(val)
      if (val.presentSheets?.length) {
        setActiveSheet(val.presentSheets[0])
      }
      setProgress(100)
      if (val.valid) toast.success('Workbook validated successfully — ready to import')
      else toast.error(`Validation found ${val.errors?.length || 0} error(s)`)
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to validate Excel file')
    } finally {
      clearInterval(timer)
      setBusy(false)
      setTimeout(() => setProgress(0), 600)
    }
  }

  const handleImport = async () => {
    if (!file) return
    setBusy(true)
    const timer = startProgress()
    try {
      const res = await datasetApi.upload(file, mode)
      setImportSummary(res)
      setProgress(100)
      if (res.success) {
        toast.success(res.message)
        loadStatus()
      } else {
        toast.error(res.message)
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Import failed')
    } finally {
      clearInterval(timer)
      setBusy(false)
      setTimeout(() => setProgress(0), 600)
    }
  }

  const handleRefreshSample = async () => {
    setBusy(true)
    const timer = startProgress()
    try {
      const res = await datasetApi.refreshSample()
      setImportSummary(res)
      setProgress(100)
      toast.success(res.message)
      loadStatus()
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to reload sample dataset')
    } finally {
      clearInterval(timer)
      setBusy(false)
      setTimeout(() => setProgress(0), 600)
    }
  }

  const handleDownloadSample = async () => {
    try {
      const blob = await datasetApi.downloadSample()
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = 'spareiq_sample_dataset.xlsx'
      a.click()
      URL.revokeObjectURL(url)
      toast.success('Downloaded 7-sheet sample workbook')
    } catch {
      toast.error('Download failed')
    }
  }

  if (loading) return <PageLoader />
  if (error) return <ErrorState message={error} onRetry={loadStatus} />

  const sheetRows = previewData?.previewRows?.[activeSheet] || []
  const sheetCols = sheetRows.length > 0 ? Object.keys(sheetRows[0]) : []

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
        {[
          ['Parts', status?.partsCount],
          ['Assets', status?.assetsCount],
          ['Suppliers', status?.suppliersCount],
          ['Transactions', status?.transactionsCount],
          ['Work Orders', status?.workOrdersCount],
          ['Demand History', status?.demandHistoryCount],
          ['Purchase Orders', status?.purchaseOrdersCount],
          ['Keywords', status?.keywordsCount],
        ].map(([label, val]) => (
          <Card key={label}>
            <CardContent className="p-4">
              <div className="text-xs text-muted-foreground">{label}</div>
              <div className="text-xl font-bold tabular-nums mt-1">
                <AnimatedNumber value={Number(val ?? 0)} />
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-[#2563EB]/10 p-2.5 text-[#2563EB]">
              <Database className="h-5 w-5" />
            </div>
            <div>
              <CardTitle className="text-base">Excel Workbook Upload &amp; Validation</CardTitle>
              <CardDescription>
                Supports: parts_master, asset_master, supplier_master, inventory_transactions, maintenance_work_orders, demand_history, keyword_dictionary
              </CardDescription>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={handleDownloadSample}>
              <Download className="h-3.5 w-3.5" /> Download Sample .xlsx
            </Button>
            <Button variant="outline" size="sm" onClick={handleRefreshSample} disabled={busy}>
              <RefreshCw className={`h-3.5 w-3.5 ${busy ? 'animate-spin' : ''}`} /> Reload Demo Dataset
            </Button>
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          <div className="rounded-2xl border-2 border-dashed border-border p-6 text-center space-y-3 bg-muted/20">
            <FileSpreadsheet className="h-9 w-9 text-[#2563EB] mx-auto" />
            <div className="text-xs text-muted-foreground">
              {file ? (
                <span className="font-semibold text-foreground">{file.name} ({Math.round(file.size / 1024)} KB)</span>
              ) : (
                'Select an Excel workbook (.xlsx) to validate sheets, mandatory columns, duplicates, and preview rows'
              )}
            </div>
            <div className="flex flex-wrap items-center justify-center gap-3">
              <label className="inline-flex items-center gap-2 rounded-xl bg-[#2563EB] px-4 py-2 text-xs font-medium text-white cursor-pointer hover:bg-[#1D4ED8] transition-colors">
                <Upload className="h-3.5 w-3.5" /> Choose .xlsx File
                <input type="file" accept=".xlsx" className="hidden" onChange={handleFileChange} />
              </label>

              {file && (
                <>
                  <Select value={mode} onChange={(e) => setMode(e.target.value)} className="h-9 text-xs">
                    <option value="REFRESH">Full Dataset Refresh (Replace)</option>
                    <option value="MERGE">Merge / Upsert Records</option>
                  </Select>
                  <Button size="sm" onClick={handleImport} disabled={busy || (previewData && !previewData.valid)}>
                    Import into PostgreSQL
                  </Button>
                </>
              )}
            </div>

            {progress > 0 && (
              <div className="max-w-md mx-auto pt-2 space-y-1">
                <div className="h-2 w-full rounded-full bg-muted overflow-hidden">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${progress}%` }}
                    transition={{ duration: 0.2 }}
                    className="h-full bg-gradient-to-r from-[#2563EB] to-[#06B6D4] rounded-full"
                  />
                </div>
                <div className="text-[11px] text-muted-foreground">Processing workbook ({progress}%)...</div>
              </div>
            )}
          </div>

          {previewData && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <Badge status={previewData.valid ? 'HEALTHY' : 'CRITICAL'}>
                  {previewData.valid ? 'Validation Passed' : 'Validation Failed'}
                </Badge>
                {previewData.presentSheets?.map((s) => (
                  <Badge key={s} className="font-mono">{s} ({previewData.rowCounts?.[s] ?? 0})</Badge>
                ))}
                {previewData.missingSheets?.map((s) => (
                  <Badge key={s} status="CRITICAL">Missing: {s}</Badge>
                ))}
              </div>

              {previewData.errors?.length > 0 && (
                <div className="rounded-xl border border-[#DC2626]/30 bg-[#DC2626]/5 p-3.5 space-y-1 text-xs">
                  <div className="font-semibold text-[#DC2626] flex items-center gap-1.5">
                    <AlertTriangle className="h-4 w-4" /> Validation Errors ({previewData.errors.length})
                  </div>
                  {previewData.errors.slice(0, 10).map((err, i) => (
                    <div key={i} className="text-muted-foreground">
                      [{err.sheet} row {err.rowNumber}] {err.column}: {err.message}
                    </div>
                  ))}
                </div>
              )}

              {previewData.duplicates?.length > 0 && (
                <div className="rounded-xl border border-[#D97706]/30 bg-[#D97706]/5 p-3.5 space-y-1 text-xs">
                  <div className="font-semibold text-[#D97706]">
                    Duplicate Keys Detected ({previewData.duplicates.length})
                  </div>
                  {previewData.duplicates.slice(0, 8).map((d, i) => (
                    <div key={i} className="text-muted-foreground">
                      [{d.sheet} row {d.rowNumber}] {d.identifier} — {d.detail}
                    </div>
                  ))}
                </div>
              )}

              {previewData.presentSheets?.length > 0 && (
                <div className="space-y-2">
                  <div className="flex flex-wrap gap-1.5">
                    {previewData.presentSheets.map((s) => (
                      <Button
                        key={s}
                        size="sm"
                        variant={activeSheet === s ? 'default' : 'outline'}
                        onClick={() => setActiveSheet(s)}
                      >
                        {s}
                      </Button>
                    ))}
                  </div>
                  <div className="overflow-x-auto rounded-xl border border-border">
                    <table className="w-full text-[11px]">
                      <thead className="bg-muted/60 text-muted-foreground">
                        <tr>
                          {sheetCols.map((c) => <th key={c} className="p-2.5 text-left whitespace-nowrap">{c}</th>)}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {sheetRows.map((r, i) => (
                          <tr key={i}>
                            {sheetCols.map((c) => <td key={c} className="p-2.5 whitespace-nowrap">{r[c]}</td>)}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}

          {importSummary && (
            <div className="rounded-xl border border-[#059669]/30 bg-[#059669]/5 p-4 text-xs space-y-2">
              <div className="font-semibold text-[#059669] flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4" /> {importSummary.message}
              </div>
              <div className="flex flex-wrap gap-2">
                {Object.entries(importSummary.importedByEntity || {}).map(([k, v]) => (
                  <Badge key={k} status="HEALTHY">{k}: {v}</Badge>
                ))}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Dataset Import History</CardTitle>
          <CardDescription>Audit log of PostgreSQL dataset loads</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto rounded-xl border border-border">
            <table className="w-full text-xs">
              <thead className="bg-muted/60 text-muted-foreground uppercase text-[10px]">
                <tr>
                  <th className="p-3 text-left">Filename</th>
                  <th className="p-3 text-left">Uploaded By</th>
                  <th className="p-3 text-center">Status</th>
                  <th className="p-3 text-right">Records</th>
                  <th className="p-3 text-left">Imported At</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {status?.history?.map((h) => (
                  <tr key={h.id}>
                    <td className="p-3 font-mono">{h.filename}</td>
                    <td className="p-3">{h.uploadedBy}</td>
                    <td className="p-3 text-center"><Badge status={h.status}>{h.status}</Badge></td>
                    <td className="p-3 text-right font-semibold">{h.recordsImported}</td>
                    <td className="p-3 text-muted-foreground">{h.importedAt?.replace('T', ' ').slice(0, 19)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
