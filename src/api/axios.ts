import axios, { AxiosError, type InternalAxiosRequestConfig } from 'axios'
import toast from 'react-hot-toast'
import { store } from '@/store/store'
import { clearUser } from '@/store/auth.slice'
import type { ApiErrorBody } from './errors'

const api = axios.create({
  // Production builds fail in vite.config.ts when VITE_API_BASE_URL is missing,
  // so the localhost fallback can only apply during local development.
  baseURL: import.meta.env.VITE_API_BASE_URL || (import.meta.env.DEV ? 'http://localhost:5000' : undefined),
  withCredentials: true, // REQUIRED: auth uses HttpOnly cookies
  timeout: 20_000,
})

type RetriableConfig = InternalAxiosRequestConfig & { _retry?: boolean }

const SESSION_ENDPOINTS = ['/auth/signin', '/auth/refresh', '/auth/logout']

// A single in-flight refresh shared by all requests that fail at the same time.
let refreshPromise: Promise<void> | null = null

const refreshSession = () => {
  refreshPromise ??= api
    .post('/auth/refresh')
    .then(() => undefined)
    .finally(() => {
      refreshPromise = null
    })
  return refreshPromise
}

/** Clears persisted auth state; PrivateRoute then redirects to /signin. */
export const endSession = (message?: string) => {
  if (store.getState().auth.isAuthenticated) {
    store.dispatch(clearUser())
    if (message) toast.error(message, { id: 'session-ended' })
  }
}

// RESPONSE INTERCEPTOR
api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError<ApiErrorBody>) => {
    const originalRequest = error.config as RetriableConfig | undefined
    const status = error.response?.status
    const code = error.response?.data?.code
    // These endpoints manage the session themselves and must never trigger a refresh loop.
    const isAuthEndpoint = SESSION_ENDPOINTS.includes(originalRequest?.url ?? '')

    if (status === 401 && code === 'SESSION_EXPIRED' && originalRequest && !originalRequest._retry && !isAuthEndpoint) {
      originalRequest._retry = true
      try {
        await refreshSession()
        return api(originalRequest) // retry original request with the new access token
      } catch {
        endSession('Your session has expired. Please sign in again.')
        return Promise.reject(error)
      }
    }

    if (status === 401 && !isAuthEndpoint) {
      endSession('Your session has expired. Please sign in again.')
    } else if (status === 403 && code !== 'CORS_NOT_ALLOWED') {
      toast.error(error.response?.data?.message || 'You do not have permission to perform this action', {
        id: 'forbidden',
      })
    }

    return Promise.reject(error)
  }
)

export default api
