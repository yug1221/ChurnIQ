
import API_ORIGIN from './apiConfig'

const API_BASE_URL = API_ORIGIN

// --------------------------------------------------
// AUTH TYPES
// --------------------------------------------------

export interface AuthUser {
  id: number
  username: string
  email: string
  full_name: string | null
  role: 'admin' | 'analyst'
  is_active: boolean
  created_at: string
}

export interface LoginRequest {
  username_or_email: string
  password: string
}

export interface RegisterRequest {
  username: string
  email: string
  password: string
  full_name?: string
}

export interface AuthResponse {
  access_token: string
  token_type: string
  expires_in: number
  user: AuthUser
}

// --------------------------------------------------
// RESPONSE HANDLER
// --------------------------------------------------

async function handleResponse<T>(response: Response): Promise<T> {
  const data = await response.json().catch(() => ({}))

  if (!response.ok) {
    const message =
      typeof data.detail === 'string'
        ? data.detail
        : 'Authentication request failed.'

    throw new Error(message)
  }

  return data as T
}

// --------------------------------------------------
// LOGIN
// --------------------------------------------------

export async function loginUser(
  credentials: LoginRequest,
): Promise<AuthResponse> {
  const response = await fetch(`${API_BASE_URL}/api/auth/login`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(credentials),
  })

  return handleResponse<AuthResponse>(response)
}

// --------------------------------------------------
// REGISTER
// --------------------------------------------------

export async function registerUser(
  details: RegisterRequest,
): Promise<AuthUser> {
  const response = await fetch(`${API_BASE_URL}/api/auth/register`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(details),
  })

  return handleResponse<AuthUser>(response)
}

// --------------------------------------------------
// GET CURRENT USER
// --------------------------------------------------

export async function getCurrentUser(
  accessToken: string,
): Promise<AuthUser> {
  const response = await fetch(`${API_BASE_URL}/api/auth/me`, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  })

  return handleResponse<AuthUser>(response)
}

// --------------------------------------------------
// GET API BASE URL
// --------------------------------------------------

export function getApiBaseUrl(): string {
  return API_BASE_URL
}
