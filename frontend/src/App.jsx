import React from 'react'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { MotionConfig } from 'framer-motion'
import { Toaster } from 'sonner'
import { AuthProvider, useAuth } from '@/context/AuthContext'
import { ThemeProvider } from '@/context/ThemeContext'
import AppLayout from '@/layouts/AppLayout'
import LoginPage from '@/pages/LoginPage'
import OverviewDashboardPage from '@/pages/OverviewDashboardPage'
import InventoryPage from '@/pages/InventoryPage'
import SparePartDetailPage from '@/pages/SparePartDetailPage'
import DemandForecastingPage from '@/pages/DemandForecastingPage'
import ShortageIntelligencePage from '@/pages/ShortageIntelligencePage'
import OverstockAnalysisPage from '@/pages/OverstockAnalysisPage'
import MaintenancePlannerPage from '@/pages/MaintenancePlannerPage'
import SupplierIntelligencePage from '@/pages/SupplierIntelligencePage'
import AiInsightsPage from '@/pages/AiInsightsPage'
import AiChatAssistantPage from '@/pages/AiChatAssistantPage'
import ReportsAnalyticsPage from '@/pages/ReportsAnalyticsPage'
import DatasetManagementPage from '@/pages/DatasetManagementPage'
import SettingsPage from '@/pages/SettingsPage'
import MlOverviewPage from '@/pages/ml/MlOverviewPage'
import MlDatasetExplorerPage from '@/pages/ml/MlDatasetExplorerPage'
import MlPreprocessingPage from '@/pages/ml/MlPreprocessingPage'
import MlModelTrainingPage from '@/pages/ml/MlModelTrainingPage'
import MlModelEvaluationPage from '@/pages/ml/MlModelEvaluationPage'
import MlPredictionsPage from '@/pages/ml/MlPredictionsPage'
import MlModelRegistryPage from '@/pages/ml/MlModelRegistryPage'
import MlInsightsPage from '@/pages/ml/MlInsightsPage'

class AppErrorBoundary extends React.Component {
  constructor(props) {
    super(props)
    this.state = { error: null }
  }
  static getDerivedStateFromError(error) {
    return { error }
  }
  render() {
    if (this.state.error) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-background p-6">
          <div className="max-w-md w-full rounded-2xl border border-red-500/30 bg-card p-6 space-y-3 text-center shadow-lg">
            <h2 className="text-base font-bold text-foreground">Something went wrong rendering this view</h2>
            <p className="text-xs text-muted-foreground font-mono break-words">{this.state.error.message}</p>
            <button
              onClick={() => window.location.reload()}
              className="rounded-xl bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1D4ED8]"
            >
              Reload Application
            </button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}

function ProtectedRoute({ children }) {
  const { isAuthenticated, loading } = useAuth()
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background text-sm text-muted-foreground">
        Initializing SpareIQ AI session...
      </div>
    )
  }
  return isAuthenticated ? children : <Navigate to="/login" replace />
}

export default function App() {
  return (
    <AppErrorBoundary>
      <MotionConfig reducedMotion="user">
        <ThemeProvider>
          <AuthProvider>
            <BrowserRouter>
              <Routes>
                <Route path="/login" element={<LoginPage />} />
                <Route
                  path="/"
                  element={
                    <ProtectedRoute>
                      <AppLayout />
                    </ProtectedRoute>
                  }
                >
                  <Route index element={<OverviewDashboardPage />} />
                  <Route path="inventory" element={<InventoryPage />} />
                  <Route path="inventory/:id" element={<SparePartDetailPage />} />
                  <Route path="forecasting" element={<DemandForecastingPage />} />
                  <Route path="shortages" element={<ShortageIntelligencePage />} />
                  <Route path="overstock" element={<OverstockAnalysisPage />} />
                  <Route path="maintenance" element={<MaintenancePlannerPage />} />
                  <Route path="suppliers" element={<SupplierIntelligencePage />} />
                  <Route path="insights" element={<AiInsightsPage />} />
                  <Route path="chat" element={<AiChatAssistantPage />} />
                  <Route path="reports" element={<ReportsAnalyticsPage />} />
                  <Route path="datasets" element={<DatasetManagementPage />} />
                  <Route path="settings" element={<SettingsPage />} />
                  <Route path="ml/overview" element={<MlOverviewPage />} />
                  <Route path="ml/datasets" element={<MlDatasetExplorerPage />} />
                  <Route path="ml/preprocessing" element={<MlPreprocessingPage />} />
                  <Route path="ml/training" element={<MlModelTrainingPage />} />
                  <Route path="ml/evaluation" element={<MlModelEvaluationPage />} />
                  <Route path="ml/predictions" element={<MlPredictionsPage />} />
                  <Route path="ml/registry" element={<MlModelRegistryPage />} />
                  <Route path="ml/insights" element={<MlInsightsPage />} />
                </Route>
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </BrowserRouter>
            <Toaster richColors position="top-right" />
          </AuthProvider>
        </ThemeProvider>
      </MotionConfig>
    </AppErrorBoundary>
  )
}
