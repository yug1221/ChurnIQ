
import axios from 'axios'
import API_ORIGIN from './apiConfig'

const API_BASE_URL = API_ORIGIN

// --------------------------------------------------
// ANALYTICS TYPES
// --------------------------------------------------

export interface AnalyticsOverview {
  total_customers: number
  churned_customers: number
  retained_customers: number
  unknown_customers: number
  churn_rate: number
  average_monthly_charges: number
  average_tenure_months: number
}

export interface ContractAnalysis {
  contract_type: string
  churned: number
  retained: number
  unknown: number
}

export interface PaymentAnalysis {
  payment_method: string
  churned: number
  retained: number
  unknown: number
}

export interface TenureAnalysis {
  tenure_range: string
  churned: number
  retained: number
}

export interface AnalyticsResponse {
  dataset_id: number
  dataset_filename: string
  overview: AnalyticsOverview
  contract_analysis: ContractAnalysis[]
  payment_analysis: PaymentAnalysis[]
  tenure_analysis: TenureAnalysis[]
}

// --------------------------------------------------
// GET ANALYTICS
// --------------------------------------------------

export const getAnalytics = async (
  datasetId: number = 1,
): Promise<AnalyticsResponse> => {
  const response = await axios.get<AnalyticsResponse>(
    `${API_BASE_URL}/api/analytics/overview`,
    {
      params: {
        dataset_id: datasetId,
      },
    },
  )

  return response.data
}
