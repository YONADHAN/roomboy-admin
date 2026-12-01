import { AxiosError } from 'axios'

export interface ApiErrorBody {
  message?: string
  code?: string
  errors?: { path: string; message: string }[]
}

/** Extracts a user-facing message from an API/axios error. */
export const getErrorMessage = (error: unknown, fallback = 'Something went wrong'): string => {
  if (error instanceof AxiosError) {
    const data = error.response?.data as ApiErrorBody | undefined
    if (data?.message) return data.message
    if (!error.response) return 'Cannot reach the server. Check your connection and try again.'
    return fallback
  }
  if (error instanceof Error && error.message) return error.message
  return fallback
}

/** Per-field validation messages returned by the API (e.g. { "attributes.monthly_rent": "..." }). */
export const getFieldErrors = (error: unknown): Record<string, string> => {
  if (!(error instanceof AxiosError)) return {}
  const data = error.response?.data as ApiErrorBody | undefined
  const result: Record<string, string> = {}
  for (const item of data?.errors ?? []) {
    if (item.path && !result[item.path]) result[item.path] = item.message
  }
  return result
}
