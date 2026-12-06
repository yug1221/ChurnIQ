
import axios from 'axios'
import API_ORIGIN from './apiConfig'

const API_BASE_URL = `${API_ORIGIN}/api/retention`

// --------------------------------------------------
// TYPES
// --------------------------------------------------

export interface RetentionSummary {
  dataset_id: number
  high_risk_customers: number
  total_actions: number
  proposed_actions: number
  accepted_actions: number
  completed_actions: number
  status: string
}

export interface RetentionRecommendation {
  customer_id: number
  external_id: string
  tenure_months: number
  monthly_charges: number
  contract_type: string
  payment_method: string
  churn_probability: number
  risk_level: string
  prediction_id: number
  action_type: string
  recommendation: string
}

export interface RetentionAction {
  id: number
  customer_id: number
  external_id: string
  prediction_id: number | null
  action_type: string
  recommendation: string
  status: string
  estimated_cost: number | null
  created_at: string
}

interface RecommendationResponse {
  dataset_id: number
  risk_level: string
  total: number
  page: number
  page_size: number
  recommendations: RetentionRecommendation[]
  status: string
}

interface ActionsResponse {
  dataset_id: number
  total: number
  page: number
  page_size: number
  actions: RetentionAction[]
  status: string
}

interface CreateActionPayload {
  customer_id: number
  prediction_id: number | null
  action_type: string
  recommendation: string
  estimated_cost: number | null
}

interface UpdateStatusResponse {
  id: number
  status: string
  message: string
}

// --------------------------------------------------
// GET RETENTION SUMMARY
// --------------------------------------------------

export const getRetentionSummary = async (
  datasetId: number,
): Promise<RetentionSummary> => {
  const response = await axios.get(
    `${API_BASE_URL}/summary`,
    { params: { dataset_id: datasetId } },
  )

  return response.data
}

// --------------------------------------------------
// GET CUSTOMER RECOMMENDATIONS
// --------------------------------------------------

export const getRetentionRecommendations = async (
  datasetId: number,
  riskLevel: string = 'High',
  page: number = 1,
  pageSize: number = 20,
): Promise<RecommendationResponse> => {
  const response = await axios.get(
    `${API_BASE_URL}/recommendations`,
    {
      params: {
        dataset_id: datasetId,
        risk_level: riskLevel,
        page,
        page_size: pageSize,
      },
    },
  )

  return response.data
}

// --------------------------------------------------
// CREATE RETENTION ACTION
// --------------------------------------------------

export const createRetentionAction = async (
  payload: CreateActionPayload,
): Promise<RetentionAction> => {
  const response = await axios.post(
    `${API_BASE_URL}/actions`,
    payload,
  )

  return response.data
}

// --------------------------------------------------
// GET SAVED RETENTION ACTIONS
// --------------------------------------------------

export const getRetentionActions = async (
  datasetId: number,
  status?: string,
  page: number = 1,
  pageSize: number = 20,
): Promise<ActionsResponse> => {
  const response = await axios.get(
    `${API_BASE_URL}/actions`,
    {
      params: {
        dataset_id: datasetId,
        ...(status ? { status } : {}),
        page,
        page_size: pageSize,
      },
    },
  )

  return response.data
}

// --------------------------------------------------
// UPDATE RETENTION ACTION STATUS
// --------------------------------------------------

export const updateRetentionActionStatus = async (
  actionId: number,
  status: string,
): Promise<UpdateStatusResponse> => {
  const response = await axios.patch(
    `${API_BASE_URL}/actions/${actionId}/status`,
    { status },
  )

  return response.data
}

// --------------------------------------------------
// REVENUE RISK ANALYSIS
// --------------------------------------------------

export interface RevenueRiskBreakdown {
  customer_count: number
  monthly_revenue: number
}

export interface RevenueAnalysis {
  dataset_id: number
  total_customers: number
  total_monthly_revenue: number
  monthly_revenue_at_risk: number
  risk_analysis: {
    High: RevenueRiskBreakdown
    Medium: RevenueRiskBreakdown
    Low: RevenueRiskBreakdown
  }
  currency: string
  status: string
}

// --------------------------------------------------
// GET REVENUE ANALYSIS
// --------------------------------------------------

export const getRevenueAnalysis = async (
  datasetId: number,
): Promise<RevenueAnalysis> => {
  const response = await axios.get(
    `${API_BASE_URL}/revenue-analysis`,
    { params: { dataset_id: datasetId } },
  )

  return response.data
}
