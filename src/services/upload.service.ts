import axios, { isAxiosError } from 'axios'
import api from '@/api/axios'

export const ACCEPTED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp']
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024

/** Returned by POST /api/v1/admin/uploads/signature (admin session required). */
interface UploadSignature {
    uploadId: string
    publicId: string
    uploadUrl: string
    /** Signed form fields (api_key, timestamp, public_id, allowed_formats, signature). */
    fields: Record<string, string>
    maxBytes: number
    allowedFormats: string[]
}

export interface UploadedImage {
    uploadId: string
    publicId: string
    url: string
}

const cloudinaryMessage = (error: unknown): string => {
    if (isAxiosError<{ error?: { message?: string } }>(error)) {
        return error.response?.data?.error?.message ?? error.message
    }
    return error instanceof Error ? error.message : 'Upload failed'
}

/** Releases an upload that will not be used; the server's cleanup is the fallback. */
export const discardUpload = async (uploadId: string): Promise<void> => {
    await api.delete(`/api/v1/admin/uploads/${uploadId}`)
}

/**
 * Signed upload flow:
 * 1. the API issues a signature bound to one public id in the property folder,
 *    restricted to jpg/png/webp (the Cloudinary secret never reaches the browser);
 * 2. the file goes directly to Cloudinary with that signature;
 * 3. the API verifies what Cloudinary stored (format, size, dimensions) and only
 *    then returns the URL that may be saved on a property.
 */
export const uploadImage = async (file: File): Promise<UploadedImage> => {
    if (!ACCEPTED_IMAGE_TYPES.includes(file.type)) {
        throw new Error('Only JPG, PNG and WEBP images are allowed')
    }
    if (file.size > MAX_IMAGE_BYTES) {
        throw new Error('File is larger than 5MB')
    }

    const { data: signature } = await api.post<UploadSignature>('/api/v1/admin/uploads/signature')
    if (file.size > signature.maxBytes) {
        throw new Error('File is larger than the allowed size')
    }

    const form = new FormData()
    for (const [key, value] of Object.entries(signature.fields)) form.append(key, value)
    form.append('file', file)

    try {
        // Plain axios: no cookies or credentials are sent to Cloudinary.
        await axios.post(signature.uploadUrl, form, { timeout: 120_000 })
    } catch (error) {
        discardUpload(signature.uploadId).catch((discardError: unknown) =>
            console.warn('Could not discard failed upload; the server cleanup will remove it', discardError)
        )
        throw new Error(`Upload failed: ${cloudinaryMessage(error)}`)
    }

    const { data } = await api.post<UploadedImage>(`/api/v1/admin/uploads/${signature.uploadId}/confirm`)
    return data
}
