import axios from 'axios'

export function getApiBaseUrl() {
  const raw = import.meta.env.VITE_API_BASE_URL?.trim()
  if (!raw) return '/api'
  const withScheme = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`
  const normalized = withScheme.replace(/\/+$/, '')
  return normalized.endsWith('/api') ? normalized : `${normalized}/api`
}

const api = axios.create({
  baseURL: getApiBaseUrl(),
  timeout: 200000,
})

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('spareiq_token')
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401 || err.response?.status === 403) {
      const isAuthRoute = err.config?.url?.includes('/auth/')
      if (!isAuthRoute && localStorage.getItem('spareiq_token')) {
        localStorage.removeItem('spareiq_token')
        localStorage.removeItem('spareiq_user')
        window.location.href = '/login'
      }
    }
    return Promise.reject(err)
  }
)

export const authApi = {
  login: (data) => api.post('/auth/login', data).then((r) => r.data),
  register: (data) => api.post('/auth/register', data).then((r) => r.data),
  me: () => api.get('/auth/me').then((r) => r.data),
}

export const dashboardApi = {
  getSummary: () => api.get('/dashboard/summary').then((r) => r.data),
  getAlerts: () => api.get('/dashboard/alerts').then((r) => r.data),
  getTrends: () => api.get('/dashboard/inventory-trends').then((r) => r.data),
}

export const sparePartsApi = {
  list: (params) => api.get('/spare-parts', { params }).then((r) => r.data),
  getOne: (id) => api.get(`/spare-parts/${id}`).then((r) => r.data),
  create: (data) => api.post('/spare-parts', data).then((r) => r.data),
  update: (id, data) => api.put(`/spare-parts/${id}`, data).then((r) => r.data),
  remove: (id) => api.delete(`/spare-parts/${id}`).then((r) => r.data),
  metadata: () => api.get('/spare-parts/metadata').then((r) => r.data),
  exportFile: (format = 'xlsx') =>
    api.get(`/spare-parts/export?format=${format}`, { responseType: 'blob' }).then((r) => r.data),
}

export const forecastApi = {
  summary: () => api.get('/forecast/summary').then((r) => r.data),
  byPart: (partId) => api.get(`/forecast/${partId}`).then((r) => r.data),
}

export const shortageApi = {
  summary: (risk = 'ALL') => api.get('/shortages', { params: { risk } }).then((r) => r.data),
  recommendations: () => api.get('/shortages/recommendations').then((r) => r.data),
}

export const overstockApi = {
  summary: () => api.get('/overstock/summary').then((r) => r.data),
}

export const maintenanceApi = {
  summary: () => api.get('/maintenance').then((r) => r.data),
  priorities: () => api.get('/maintenance/priorities').then((r) => r.data),
  createWorkOrder: (data) => api.post('/maintenance/work-orders', data).then((r) => r.data),
  updateWorkOrderStatus: (id, status) =>
    api.patch(`/maintenance/work-orders/${id}/status`, { status }).then((r) => r.data),
}

export const supplierApi = {
  performance: () => api.get('/suppliers/performance').then((r) => r.data),
}

export const aiApi = {
  chat: (data) => api.post('/ai/chat', data).then((r) => r.data),
  history: () => api.get('/ai/chat/history').then((r) => r.data),
  deleteSession: (sessionKey) => api.delete(`/ai/chat/history/${sessionKey}`),
  clearHistory: () => api.delete('/ai/chat/history'),
  insights: () => api.get('/ai/insights').then((r) => r.data),
  refreshInsights: () => api.post('/ai/insights/refresh').then((r) => r.data),
  updateInsightStatus: (id, status) =>
    api.patch(`/ai/insights/${id}/status`, { status }).then((r) => r.data),
  models: () => api.get('/ai/models').then((r) => r.data),
}

export const datasetApi = {
  status: () => api.get('/dataset/status').then((r) => r.data),
  validation: () => api.get('/dataset/validation').then((r) => r.data),
  preview: (file) => {
    const fd = new FormData()
    fd.append('file', file)
    return api.post('/dataset/preview', fd).then((r) => r.data)
  },
  upload: (file, mode = 'REFRESH') => {
    const fd = new FormData()
    fd.append('file', file)
    return api.post(`/dataset/upload?mode=${mode}`, fd).then((r) => r.data)
  },
  refreshSample: () => api.post('/dataset/refresh-sample').then((r) => r.data),
  downloadSample: () => api.get('/dataset/sample-workbook', { responseType: 'blob' }).then((r) => r.data),
}

export const reportsApi = {
  getReport: (type) => api.get(`/reports/${type}`).then((r) => r.data),
  exportReport: (type, format = 'xlsx') =>
    api.get(`/reports/${type}/export?format=${format}`, { responseType: 'blob' }).then((r) => r.data),
}

export const settingsApi = {
  getOllama: () => api.get('/settings/ollama').then((r) => r.data),
  updateOllama: (data) => api.put('/settings/ollama', data).then((r) => r.data),
}

export const mlApi = {
  health: () => api.get('/ml/health').then((r) => r.data),
  listDatasets: () => api.get('/ml/datasets').then((r) => r.data),
  uploadDataset: (file) => {
    const fd = new FormData()
    fd.append('file', file)
    return api.post('/ml/datasets/upload', fd).then((r) => r.data)
  },
  previewDataset: (id, sheet, limit = 25) =>
    api.get(`/ml/datasets/${id}/preview`, { params: { sheet, limit } }).then((r) => r.data),
  profileDataset: (id) => api.get(`/ml/datasets/${id}/profile`).then((r) => r.data),
  analyzePreprocessing: (data) => api.post('/ml/preprocessing/analyze', data).then((r) => r.data),
  executePreprocessing: (data) => api.post('/ml/preprocessing/execute', data).then((r) => r.data),
  startTraining: (data) => api.post('/ml/training/start', data).then((r) => r.data),
  trainingStatus: (jobId) => api.get(`/ml/training/${jobId}/status`).then((r) => r.data),
  trainingResults: (jobId) => api.get(`/ml/training/${jobId}/results`).then((r) => r.data),
  listModels: (taskType, includeArchived = true) =>
    api.get('/ml/models', { params: { taskType, includeArchived } }).then((r) => r.data),
  getModel: (modelId) => api.get(`/ml/models/${modelId}`).then((r) => r.data),
  activateModel: (modelId) => api.post(`/ml/models/${modelId}/activate`).then((r) => r.data),
  archiveModel: (modelId) => api.post(`/ml/models/${modelId}/archive`).then((r) => r.data),
  retrainModel: (modelId) => api.post(`/ml/models/${modelId}/retrain`).then((r) => r.data),
  predictDemand: (data = {}) => api.post('/ml/predict/demand', data).then((r) => r.data),
  predictShortage: (data = {}) => api.post('/ml/predict/shortage', data).then((r) => r.data),
  predictMaintenance: (data = {}) => api.post('/ml/predict/maintenance', data).then((r) => r.data),
  predictOverstock: (data = {}) => api.post('/ml/predict/overstock', data).then((r) => r.data),
  predictSupplierRisk: (data = {}) => api.post('/ml/predict/supplier-risk', data).then((r) => r.data),
  analyticsSummary: () => api.get('/ml/analytics/summary').then((r) => r.data),
  analyticsForecast: () => api.get('/ml/analytics/forecast').then((r) => r.data),
  analyticsFeatureImportance: (taskType = 'DEMAND_FORECASTING') =>
    api.get('/ml/analytics/feature-importance', { params: { taskType } }).then((r) => r.data),
  predictionHistory: () => api.get('/ml/predictions/history').then((r) => r.data),
  getPreferences: () => api.get('/ml/preferences').then((r) => r.data),
  savePreferences: (data) => api.put('/ml/preferences', data).then((r) => r.data),
  explainInsights: (question) => api.post('/ml/insights/explain', { question }).then((r) => r.data),
}

export default api
