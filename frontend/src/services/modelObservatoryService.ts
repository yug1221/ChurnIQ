
import API_ORIGIN from './apiConfig'

const API_BASE_URL = `${API_ORIGIN}/api/model-observatory`

// --------------------------------------------------
// MODEL METRICS
// --------------------------------------------------

export interface ModelMetrics {
  accuracy: number
  precision: number
  recall: number
  f1_score: number
  roc_auc: number
  confusion_matrix: number[][]
}

// --------------------------------------------------
// MODEL VERSION
// --------------------------------------------------

export interface ModelVersion {
  id: number
  version_name: string
  algorithm: string
  metrics: ModelMetrics | null
  is_active: boolean
  created_at: string
}

// --------------------------------------------------
// TRAINING INFORMATION
// --------------------------------------------------

export interface TrainingInformation {
  dataset: string
  total_records: number
  training_records: number
  testing_records: number
  trained_at: string
}

// --------------------------------------------------
// MODEL OBSERVATORY DATA
// --------------------------------------------------

export interface ModelObservatoryData {
  selected_model: string
  selected_model_metrics: ModelMetrics
  model_comparison: Record<string, ModelMetrics>
  training_information: TrainingInformation
  model_versions: ModelVersion[]
  total_model_versions: number
  status: string
}

// --------------------------------------------------
// DRIFT ALERTS
// --------------------------------------------------

export interface DriftAlert {
  id: number
  analysis_id: number
  dataset_id: number
  feature_name: string
  psi_score: number
  severity: 'Low' | 'Moderate' | 'High'
  message: string
  status: 'Active' | 'Acknowledged' | 'Resolved'
  created_at: string
  acknowledged_at: string | null
  resolved_at: string | null
}

export interface DriftAlertsResponse {
  status: string
  dataset_id: number
  total_alerts: number
  total_pages: number
  page: number
  page_size: number
  alerts: DriftAlert[]
}

// --------------------------------------------------
// GET MODEL OBSERVATORY OVERVIEW
// --------------------------------------------------

export const getModelObservatory =
  async (): Promise<ModelObservatoryData> => {
    const response = await fetch(`${API_BASE_URL}/overview`)

    if (!response.ok) {
      const error = await response.json().catch(() => null)

      throw new Error(
        error?.detail || 'Failed to fetch Model Observatory data.',
      )
    }

    return response.json()
  }

// --------------------------------------------------
// GET DRIFT ALERTS
// --------------------------------------------------

export const getDriftAlerts = async (
  datasetId: number,
  page = 1,
  pageSize = 20,
): Promise<DriftAlertsResponse> => {
  const params = new URLSearchParams({
    dataset_id: String(datasetId),
    page: String(page),
    page_size: String(pageSize),
  })

  const response = await fetch(
    `${API_BASE_URL}/drift/alerts?${params.toString()}`,
  )

  if (!response.ok) {
    const error = await response.json().catch(() => null)

    throw new Error(
      error?.detail || 'Failed to fetch drift alerts.',
    )
  }

  return response.json()
}

// --------------------------------------------------
// ACKNOWLEDGE DRIFT ALERT
// --------------------------------------------------

export const acknowledgeDriftAlert = async (
  alertId: number,
): Promise<unknown> => {
  const response = await fetch(
    `${API_BASE_URL}/drift/alerts/${alertId}/acknowledge`,
    {
      method: 'PATCH',
      headers: {
        Accept: 'application/json',
      },
    },
  )

  if (!response.ok) {
    const error = await response.json().catch(() => null)

    throw new Error(
      error?.detail || 'Failed to acknowledge drift alert.',
    )
  }

  return response.json()
}

// --------------------------------------------------
// RESOLVE DRIFT ALERT
// --------------------------------------------------

export const resolveDriftAlert = async (
  alertId: number,
): Promise<unknown> => {
  const response = await fetch(
    `${API_BASE_URL}/drift/alerts/${alertId}/resolve`,
    {
      method: 'PATCH',
      headers: {
        Accept: 'application/json',
      },
    },
  )

  if (!response.ok) {
    const error = await response.json().catch(() => null)

    throw new Error(
      error?.detail || 'Failed to resolve drift alert.',
    )
  }

  return response.json()
}
