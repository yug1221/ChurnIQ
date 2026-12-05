
import axios from 'axios'

const API_BASE_URL = 'http://127.0.0.1:8000'

// Individual customer prediction
export interface CustomerPrediction {
  prediction_id: number
  customer_id: number
  external_id: string
  tenure_months: number | null
  monthly_charges: number | null
  contract_type: string | null
  internet_service: string | null
  payment_method: string | null
  actual_churn: boolean | null
  churn_probability: number
  risk_level: 'Low' | 'Medium' | 'High'
  model_version_id: number | null
  predicted_at: string
}

// Paginated prediction response
export interface PredictionResponse {
  dataset_id: number
  total_predictions: number
  page: number
  page_size: number
  total_pages: number
  predictions: CustomerPrediction[]
}

// Prediction filters
export interface PredictionFilters {
  dataset_id?: number
  page?: number
  page_size?: number
  risk_level?: string
  search?: string
}

// Risk distribution
export interface RiskGroup {
  count: number
  average_probability: number
}

// Dashboard summary response
export interface PredictionSummary {
  dataset_id: number
  total_customers_scored: number
  predicted_churn_customers: number

  risk_distribution: {
    High: RiskGroup
    Medium: RiskGroup
    Low: RiskGroup
  }

  risk_percentages: {
    High: number
    Medium: number
    Low: number
  }

  status: string
}

// Retrieve individual customer predictions
export const getPredictions = async (
  filters: PredictionFilters = {},
): Promise<PredictionResponse> => {
  const response = await axios.get<PredictionResponse>(
    `${API_BASE_URL}/api/predictions/`,
    {
      params: filters,
    },
  )

  return response.data
}

// Retrieve live prediction dashboard summary
export const getPredictionSummary = async (
  datasetId: number = 1,
): Promise<PredictionSummary> => {
  const response = await axios.get<PredictionSummary>(
    `${API_BASE_URL}/api/predictions/summary`,
    {
      params: {
        dataset_id: datasetId,
      },
    },
  )

  return response.data
}
