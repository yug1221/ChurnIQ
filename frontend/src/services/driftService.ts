
import API_ORIGIN from './apiConfig'

const API_BASE_URL = `${API_ORIGIN}/api/model-observatory`

// --------------------------------------------------
// DRIFT FEATURE
// --------------------------------------------------

export interface DriftFeature {
  feature: string
  feature_type: 'numerical' | 'categorical'
  psi: number
  drift_level: 'Low' | 'Moderate' | 'High'
  reference_records: number
  incoming_records: number
}

// --------------------------------------------------
// DRIFT ANALYSIS
// --------------------------------------------------

export interface DriftAnalysis {
  dataset_id: number
  reference_dataset: {
    source: string
    records: number
  }
  incoming_dataset: {
    filename: string
    records: number
  }
  status: string
  overall_drift_level: 'Low' | 'Moderate' | 'High'
  reference_records: number
  incoming_records: number
  features_analyzed: number
  drift_summary: {
    low: number
    moderate: number
    high: number
  }
  thresholds: {
    low: number
    high: number
  }
  features: DriftFeature[]
  method: string
}

// --------------------------------------------------
// ANALYZE MODEL DRIFT
// --------------------------------------------------

export async function analyzeDrift(
  datasetId: number,
  file: File,
): Promise<DriftAnalysis> {
  const formData = new FormData()

  formData.append('file', file)

  const response = await fetch(
    `${API_BASE_URL}/drift/analyze?dataset_id=${datasetId}`,
    {
      method: 'POST',
      body: formData,
    },
  )

  if (!response.ok) {
    const error = await response.json().catch(() => null)

    throw new Error(
      error?.detail || 'Failed to analyze model drift.',
    )
  }

  return response.json()
}
