
const API_BASE_URL = 'http://127.0.0.1:8000/api/explainability';

export interface FeatureImportance {
  feature: string;
  importance: number;
}

export interface GlobalExplanation {
  dataset_id: number;
  model_name: string;
  customers_analyzed: number;
  total_customers: number;
  explanation_method: string;
  importance_metric: string;
  features: FeatureImportance[];
  status: string;
}

export interface CustomerContribution {
  feature: string;
  value: string | number | null;
  shap_value: number;
  direction: 'increases_churn' | 'decreases_churn';
}

export interface CustomerExplanation {
  customer_id: number;
  external_id: string;
  dataset_id: number;
  model_name: string;
  churn_probability: number;
  risk_level: string;
  customer_features: {
    tenure: number;
    MonthlyCharges: number;
    TotalCharges: number;
    Contract: string;
    InternetService: string;
    PaymentMethod: string;
  };
  explanation_method: string;
  contributions: CustomerContribution[];
  status: string;
}

export const getGlobalExplanation = async (
  datasetId: number = 1
): Promise<GlobalExplanation> => {
  const response = await fetch(
    `${API_BASE_URL}/global?dataset_id=${datasetId}`
  );

  if (!response.ok) {
    const error = await response.json().catch(() => null);
    throw new Error(error?.detail || 'Failed to fetch global explanations.');
  }

  return response.json();
};

export const getCustomerExplanation = async (
  customerId: number
): Promise<CustomerExplanation> => {
  const response = await fetch(
    `${API_BASE_URL}/customer/${customerId}`
  );

  if (!response.ok) {
    const error = await response.json().catch(() => null);
    throw new Error(error?.detail || 'Failed to fetch customer explanation.');
  }

  return response.json();
};
