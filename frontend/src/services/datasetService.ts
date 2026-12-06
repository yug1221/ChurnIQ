
import axios from 'axios'
import API_ORIGIN from './apiConfig'

const API_BASE_URL = API_ORIGIN

// --------------------------------------------------
// DATASET TYPES
// --------------------------------------------------

export interface DatasetProfile {
  total_rows: number
  total_columns: number
  column_names: string[]
  missing_values: Record<string, number>
  duplicate_rows: number
  churn_distribution: Record<string, number>
}

export interface DatasetUploadResponse {
  message: string
  dataset_id: number
  filename: string
  stored_filename: string
  industry: string
  total_rows: number
  status: string
  profile: DatasetProfile
}

export interface DatasetHistoryItem {
  dataset_id: number
  filename: string
  industry: string
  total_rows: number
  status: string
  created_at: string
}

export interface DatasetHistoryResponse {
  total: number
  page: number
  page_size: number
  total_pages: number
  datasets: DatasetHistoryItem[]
}

export type DatasetPreviewRecord = Record<
  string,
  string | number | boolean | null
>

export interface DatasetPreviewResponse {
  dataset_id: number
  filename: string
  total_rows: number
  preview_rows: number
  columns: string[]
  records: DatasetPreviewRecord[]
}

// --------------------------------------------------
// UPLOAD AND PROFILE A CSV
// --------------------------------------------------

export const uploadDataset = async (
  file: File,
  industry = 'telecom',
): Promise<DatasetUploadResponse> => {
  const formData = new FormData()
  formData.append('file', file)
  formData.append('industry', industry)

  const response = await axios.post<DatasetUploadResponse>(
    `${API_BASE_URL}/api/datasets/upload`,
    formData,
  )

  return response.data
}

// --------------------------------------------------
// GET UPLOADED DATASET HISTORY
// --------------------------------------------------

export const getDatasets = async (
  page = 1,
  pageSize = 10,
): Promise<DatasetHistoryResponse> => {
  const response = await axios.get<DatasetHistoryResponse>(
    `${API_BASE_URL}/api/datasets/`,
    {
      params: {
        page,
        page_size: pageSize,
      },
    },
  )

  return response.data
}

// --------------------------------------------------
// GET PREVIEW OF SELECTED DATASET
// --------------------------------------------------

export const getDatasetPreview = async (
  datasetId: number,
  rows = 20,
): Promise<DatasetPreviewResponse> => {
  const response = await axios.get<DatasetPreviewResponse>(
    `${API_BASE_URL}/api/datasets/${datasetId}/preview`,
    {
      params: { rows },
    },
  )

  return response.data
}
