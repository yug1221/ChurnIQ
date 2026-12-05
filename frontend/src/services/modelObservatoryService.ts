
const API_BASE_URL = 'http://127.0.0.1:8000/api/model-observatory'

export interface ModelMetrics {
  accuracy: number
  precision: number
  recall: number
  f1_score: number
  roc_auc: number
  confusion_matrix: number[][]
}

export interface ModelVersion {
  id: number
  version_name: string
  algorithm: string
  metrics: ModelMetrics | null
  is_active: boolean
  created_at: string
}

export interface TrainingInformation {
  dataset: string
  total_records: number
  training_records: number
  testing_records: number
  trained_at: string
}

export interface ModelObservatoryData {
  selected_model: string
  selected_model_metrics: ModelMetrics
  model_comparison: Record<string, ModelMetrics>
  training_information: TrainingInformation
  model_versions: ModelVersion[]
  total_model_versions: number
  status: string
}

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

export const getModelObservatory =
  async (): Promise<ModelObservatoryData> => {
    const response = await fetch(`${API_BASE_URL}/overview`)

    if (!response.ok) {
      const error = await response.json().catch(() => null)

      throw new Error(
        error?.detail || 'Failed to fetch Model Observatory data.'
      )
    }

    return response.json()
  }

export const getDriftAlerts = async (
  datasetId: number,
  page = 1,
  pageSize = 20
): Promise<DriftAlertsResponse> => {
  const params = new URLSearchParams({
    dataset_id: String(datasetId),
    page: String(page),
    page_size: String(pageSize),
  })

  const response = await fetch(
    `${API_BASE_URL}/drift/alerts?${params.toString()}`
  )

  if (!response.ok) {
    const error = await response.json().catch(() => null)

    throw new Error(
      error?.detail || 'Failed to fetch drift alerts.'
    )
  }

  return response.json()
}

export const acknowledgeDriftAlert = async (
  alertId: number
): Promise<unknown> => {
  const response = await fetch(
    `${API_BASE_URL}/drift/alerts/${alertId}/acknowledge`,
    {
      method: 'PATCH',
      headers: {
        Accept: 'application/json',
      },
    }
  )

  if (!response.ok) {
    const error = await response.json().catch(() => null)

    throw new Error(
      error?.detail || 'Failed to acknowledge drift alert.'
    )
  }

  return response.json()
}

export const resolveDriftAlert = async (
  alertId: number
): Promise<unknown> => {
  const response = await fetch(
    `${API_BASE_URL}/drift/alerts/${alertId}/resolve`,
    {
      method: 'PATCH',
      headers: {
        Accept: 'application/json',
      },
    }
  )

  if (!response.ok) {
    const error = await response.json().catch(() => null)

    throw new Error(
      error?.detail || 'Failed to resolve drift alert.'
    )
  }

  return response.json()
}
