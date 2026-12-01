import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import axios, { AxiosError, type AxiosAdapter, type InternalAxiosRequestConfig } from 'axios'

vi.mock('react-hot-toast', () => ({ default: { error: vi.fn(), success: vi.fn() } }))
vi.mock('redux-persist/lib/storage', () => ({
    default: { getItem: async () => null, setItem: async () => undefined, removeItem: async () => undefined },
}))

const { default: api } = await import('@/api/axios')
const { uploadImage, MAX_IMAGE_BYTES } = await import('./upload.service')

const SIGNATURE = {
    uploadId: '0b1c2d3e-4f50-4a61-8b72-93a4b5c6d7e8',
    publicId: 'roomboy/properties/0b1c2d3e-4f50-4a61-8b72-93a4b5c6d7e8',
    uploadUrl: 'https://api.cloudinary.com/v1_1/demo/image/upload',
    fields: { api_key: '123', timestamp: '1700000000', public_id: 'roomboy/properties/0b1c2d3e-4f50-4a61-8b72-93a4b5c6d7e8', allowed_formats: 'jpg,png,webp', signature: 'abc' },
    maxBytes: MAX_IMAGE_BYTES,
    allowedFormats: ['jpg', 'png', 'webp'],
}
const URL_ = 'https://res.cloudinary.com/demo/image/upload/v1/roomboy/properties/0b1c2d3e-4f50-4a61-8b72-93a4b5c6d7e8.jpg'

const reply = (config: InternalAxiosRequestConfig, status: number, data: unknown) => {
    const response = { status, data, statusText: String(status), headers: {}, config }
    if (status >= 400) throw new AxiosError('Request failed', String(status), config, null, response)
    return response
}

let apiCalls: string[]
let cloudinaryForms: FormData[]
const originalApiAdapter = api.defaults.adapter
const originalAdapter = axios.defaults.adapter

const setup = (cloudinaryStatus: number) => {
    apiCalls = []
    cloudinaryForms = []
    api.defaults.adapter = (async (config) => {
        apiCalls.push(`${config.method?.toUpperCase()} ${config.url}`)
        if (config.url?.endsWith('/signature')) return reply(config, 201, SIGNATURE)
        if (config.url?.endsWith('/confirm')) return reply(config, 200, { uploadId: SIGNATURE.uploadId, publicId: SIGNATURE.publicId, url: URL_ })
        if (config.method === 'delete') return reply(config, 200, { success: true })
        return reply(config, 404, {})
    }) as AxiosAdapter
    axios.defaults.adapter = (async (config) => {
        cloudinaryForms.push(config.data as FormData)
        expect(config.withCredentials).toBeFalsy()
        return cloudinaryStatus === 200
            ? reply(config, 200, { secure_url: URL_ })
            : reply(config, cloudinaryStatus, { error: { message: 'Invalid image file' } })
    }) as AxiosAdapter
}

const file = (type = 'image/jpeg', size = 1000) => new File([new Uint8Array(size)], 'photo.jpg', { type })

describe('signed image upload', () => {
    beforeEach(() => setup(200))
    afterEach(() => {
        api.defaults.adapter = originalApiAdapter
        axios.defaults.adapter = originalAdapter
    })

    it('gets a signature, uploads with the signed fields only, then confirms on the server', async () => {
        const result = await uploadImage(file())
        expect(result.url).toBe(URL_)
        expect(apiCalls).toEqual([
            'POST /api/v1/admin/uploads/signature',
            `POST /api/v1/admin/uploads/${SIGNATURE.uploadId}/confirm`,
        ])
        const form = cloudinaryForms[0]
        expect(form.get('signature')).toBe('abc')
        expect(form.get('public_id')).toBe(SIGNATURE.publicId)
        expect(form.get('api_secret')).toBeNull()
        expect(form.get('upload_preset')).toBeNull()
        expect(form.get('file')).toBeInstanceOf(File)
    })

    it('rejects disallowed types and oversized files before requesting a signature', async () => {
        await expect(uploadImage(file('image/gif'))).rejects.toThrow(/JPG, PNG and WEBP/)
        await expect(uploadImage(file('image/svg+xml'))).rejects.toThrow(/JPG, PNG and WEBP/)
        await expect(uploadImage(file('image/png', MAX_IMAGE_BYTES + 1))).rejects.toThrow(/5MB/)
        expect(apiCalls).toEqual([])
    })

    it('discards the reservation and reports Cloudinary errors when the upload fails', async () => {
        setup(400)
        await expect(uploadImage(file())).rejects.toThrow('Upload failed: Invalid image file')
        await new Promise((r) => setTimeout(r, 0))
        expect(apiCalls).toEqual(['POST /api/v1/admin/uploads/signature', `DELETE /api/v1/admin/uploads/${SIGNATURE.uploadId}`])
    })
})
