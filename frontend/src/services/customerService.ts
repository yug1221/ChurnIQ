
import axios from 'axios'
import API_ORIGIN from './apiConfig'

const API_BASE_URL = API_ORIGIN

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
})

// --------------------------------------------------
// CUSTOMER TYPES
// --------------------------------------------------

export interface Customer {
  id: number
  dataset_id?: number
  external_id: string
  tenure_months: number | null
  monthly_charges: number | null
  total_charges: number | null
  contract_type: string | null
  internet_service: string | null
  payment_method: string | null
  churned: boolean | null
}

export interface CustomerResponse {
  dataset_id: number
  total_customers: number
  page: number
  page_size: number
  total_pages: number
  customers: Customer[]
}

export interface CustomerFilters {
  dataset_id?: number
  search?: string
  churned?: boolean
  contract_type?: string
  page?: number
  page_size?: number
}

// --------------------------------------------------
// CUSTOMER 360 PROFILE TYPES
// --------------------------------------------------

export interface CustomerPredictionProfile {
  prediction_id: number
  churn_probability: number
  risk_level: 'Low' | 'Medium' | 'High'
  model_version_id: number | null
  predicted_at: string
}

export interface CustomerProfileResponse {
  customer: Customer & {
    actual_churn: boolean | null
  }
  prediction: CustomerPredictionProfile | null
  status: string
}

// --------------------------------------------------
// GET CUSTOMER DIRECTORY
// --------------------------------------------------

export const getCustomers = async (
  filters: CustomerFilters = {},
): Promise<CustomerResponse> => {
  const response = await api.get<CustomerResponse>(
    '/api/customers/',
    {
      params: {
        dataset_id: 1,
        page: 1,
        page_size: 20,
        ...filters,
      },
    },
  )

  return response.data
}

// --------------------------------------------------
// GET CUSTOMER BY ID
// --------------------------------------------------

export const getCustomerById = async (
  customerId: number,
): Promise<Customer> => {
  const response = await api.get<Customer>(
    `/api/customers/${customerId}`,
  )

  return response.data
}

// --------------------------------------------------
// GET CUSTOMER 360 PROFILE
// --------------------------------------------------

export const getCustomerProfile = async (
  customerId: number,
): Promise<CustomerProfileResponse> => {
  const response = await api.get<CustomerProfileResponse>(
    `/api/customers/${customerId}/profile`,
  )

  return response.data
}

export default api
