
import API_ORIGIN from './apiConfig'

const API_BASE_URL = `${API_ORIGIN}/api/model-observatory`

// --------------------------------------------------
// TYPES
// --------------------------------------------------

export type DriftSeverity = 'Low' | 'Moderate' | 'High'

export type AlertStatus = 'Active' | 'Acknowledged' | 'Resolved'

export interface DriftFeatureHistory {
  feature: string
  feature_type?: 'numerical' | 'categorical'
  psi: number
  drift_level: DriftSeverity
  reference_records?: number
  incoming_records?: number
}

export interface DriftHistoryItem {
  analysis_id: number
  dataset_id: number
  incoming_filename: string
  reference_records: number
  incoming_records: number
  overall_drift_level: DriftSeverity
  features_analyzed: number
  drift_summary: {
    low: number
    moderate: number
    high: number
  }
  features: DriftFeatureHistory[]
  method: string
  created_at: string
}

export interface DriftHistoryResponse {
  status: string
  dataset_id: number
  total_analyses: number
  page: number
  page_size: number
  total_pages: number
  history: DriftHistoryItem[]
}

export interface DriftAlert {
  id: number
  analysis_id: number
  dataset_id: number
  feature_name: string
  psi_score: number
  severity: DriftSeverity
  message: string
  status: AlertStatus
  created_at: string
  acknowledged_at: string | null
  resolved_at: string | null
}

export interface DriftAlertsResponse {
  status: string
  dataset_id: number
  total_alerts: number
  page: number
  page_size: number
  total_pages: number
  alerts: DriftAlert[]
}

export interface AlertActionResponse {
  status: string
  message: string
  alert_id: number
  alert_status: AlertStatus
  acknowledged_at?: string | null
  resolved_at?: string | null
}

// --------------------------------------------------
// RESPONSE HANDLER
// --------------------------------------------------

async function handleResponse<T>(response: Response): Promise<T> {
  if (!response.ok) {
    const errorData = await response.json().catch(() => null)

    throw new Error(
      errorData?.detail ||
      `API request failed with status ${response.status}`,
    )
  }

  return response.json() as Promise<T>
}

// --------------------------------------------------
// 1. GET DRIFT ANALYSIS HISTORY
// --------------------------------------------------

export async function getDriftHistory(
  datasetId: number,
  page = 1,
  pageSize = 10,
): Promise<DriftHistoryResponse> {
  const params = new URLSearchParams({
    dataset_id: String(datasetId),
    page: String(page),
    page_size: String(pageSize),
  })

  const response = await fetch(
    `${API_BASE_URL}/drift/history?${params.toString()}`,
  )

  return handleResponse<DriftHistoryResponse>(response)
}

// --------------------------------------------------
// 2. GET DRIFT ALERTS
// --------------------------------------------------

interface DriftAlertOptions {
  status?: AlertStatus
  severity?: DriftSeverity
  page?: number
  pageSize?: number
}

export async function getDriftAlerts(
  datasetId: number,
  options: DriftAlertOptions = {},
): Promise<DriftAlertsResponse> {
  const {
    status,
    severity,
    page = 1,
    pageSize = 20,
  } = options

  const params = new URLSearchParams({
    dataset_id: String(datasetId),
    page: String(page),
    page_size: String(pageSize),
  })

  if (status) params.append('status', status)
  if (severity) params.append('severity', severity)

  const response = await fetch(
    `${API_BASE_URL}/drift/alerts?${params.toString()}`,
  )

  return handleResponse<DriftAlertsResponse>(response)
}

// --------------------------------------------------
// 3. ACKNOWLEDGE ALERT
// --------------------------------------------------

export async function acknowledgeDriftAlert(
  alertId: number,
): Promise<AlertActionResponse> {
  const response = await fetch(
    `${API_BASE_URL}/drift/alerts/${alertId}/acknowledge`,
    { method: 'PATCH' },
  )

  return handleResponse<AlertActionResponse>(response)
}

// --------------------------------------------------
// 4. RESOLVE ALERT
// --------------------------------------------------

export async function resolveDriftAlert(
  alertId: number,
): Promise<AlertActionResponse> {
  const response = await fetch(
    `${API_BASE_URL}/drift/alerts/${alertId}/resolve`,
    { method: 'PATCH' },
  )

  return handleResponse<AlertActionResponse>(response)
}
