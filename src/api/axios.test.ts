import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AxiosError, AxiosHeaders, type AxiosAdapter, type InternalAxiosRequestConfig } from 'axios'

vi.mock('react-hot-toast', () => ({ default: { error: vi.fn(), success: vi.fn() } }))
// Avoid touching browser storage from redux-persist in the Node test environment.
vi.mock('redux-persist/lib/storage', () => ({
    default: { getItem: async () => null, setItem: async () => undefined, removeItem: async () => undefined },
}))

const { default: api } = await import('./axios')
const { store } = await import('@/store/store')
const { setUser } = await import('@/store/auth.slice')
const { getErrorMessage, getFieldErrors } = await import('./errors')

type Handler = (config: InternalAxiosRequestConfig) => { status: number; data: unknown }

const respond = (config: InternalAxiosRequestConfig, status: number, data: unknown) => {
    const response = { status, data, statusText: String(status), headers: {}, config }
    if (status >= 400) {
        throw new AxiosError('Request failed', String(status), config, null, response)
    }
    return response
}

const useAdapter = (handler: Handler) => {
    const calls: string[] = []
    const adapter: AxiosAdapter = async (config) => {
        calls.push(`${config.method?.toUpperCase()} ${config.url}`)
        const { status, data } = handler(config)
        return respond(config, status, data)
    }
    api.defaults.adapter = adapter
    return calls
}

const signIn = () => store.dispatch(setUser({ name: 'Admin', email: 'a@b.co', role: 'admin' }))

describe('axios session interceptor', () => {
    beforeEach(() => signIn())
    afterEach(() => {
        api.defaults.adapter = undefined
    })

    it('refreshes once and retries the original request on SESSION_EXPIRED', async () => {
        let refreshed = false
        const calls = useAdapter((config) => {
            if (config.url === '/auth/refresh') {
                refreshed = true
                return { status: 200, data: { success: true } }
            }
            return refreshed ? { status: 200, data: { ok: true } } : { status: 401, data: { code: 'SESSION_EXPIRED' } }
        })

        const res = await api.get('/api/v1/admin/properties')
        expect(res.data).toEqual({ ok: true })
        expect(calls).toEqual(['GET /api/v1/admin/properties', 'POST /auth/refresh', 'GET /api/v1/admin/properties'])
        expect(store.getState().auth.isAuthenticated).toBe(true)
    })

    it('shares a single refresh between concurrent 401s', async () => {
        let refreshed = false
        const calls = useAdapter((config) => {
            if (config.url === '/auth/refresh') {
                refreshed = true
                return { status: 200, data: {} }
            }
            return refreshed ? { status: 200, data: {} } : { status: 401, data: { code: 'SESSION_EXPIRED' } }
        })

        await Promise.all([api.get('/a'), api.get('/b'), api.get('/c')])
        expect(calls.filter((c) => c === 'POST /auth/refresh')).toHaveLength(1)
    })

    it('clears the persisted session when refresh fails (no redirect loop, no refresh loop)', async () => {
        const calls = useAdapter((config) =>
            config.url === '/auth/refresh'
                ? { status: 401, data: { code: 'REFRESH_FAILED' } }
                : { status: 401, data: { code: 'SESSION_EXPIRED' } }
        )

        await expect(api.get('/api/v1/admin/locations')).rejects.toBeInstanceOf(AxiosError)
        expect(calls).toEqual(['GET /api/v1/admin/locations', 'POST /auth/refresh'])
        expect(store.getState().auth.isAuthenticated).toBe(false)
    })

    it('does not try to refresh for failed sign-in attempts', async () => {
        const calls = useAdapter(() => ({ status: 401, data: { code: 'INVALID_CREDENTIALS', message: 'Invalid email or password' } }))
        await expect(api.post('/auth/signin', {})).rejects.toBeInstanceOf(AxiosError)
        expect(calls).toEqual(['POST /auth/signin'])
    })
})

describe('error helpers', () => {
    const errorWith = (status: number, data: unknown) => {
        const config = { headers: new AxiosHeaders() } as InternalAxiosRequestConfig
        return new AxiosError('failed', String(status), config, null, {
            status,
            data,
            statusText: '',
            headers: {},
            config,
        })
    }

    it('prefers the API message and falls back sensibly', () => {
        expect(getErrorMessage(errorWith(409, { message: 'Location in use' }))).toBe('Location in use')
        expect(getErrorMessage(errorWith(500, {}), 'Fallback')).toBe('Fallback')
        expect(getErrorMessage(new AxiosError('Network Error'))).toMatch(/Cannot reach the server/)
    })

    it('maps API validation errors by path', () => {
        const error = errorWith(400, {
            errors: [
                { path: 'attributes.monthly_rent', message: 'too low' },
                { path: 'title', message: 'too short' },
            ],
        })
        expect(getFieldErrors(error)).toEqual({ 'attributes.monthly_rent': 'too low', title: 'too short' })
    })
})
