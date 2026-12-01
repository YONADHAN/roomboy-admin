import axios from 'axios'

const CLOUD_NAME = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME
const UPLOAD_PRESET = import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET
const CLOUDINARY_URL = `https://api.cloudinary.com/v1_1/${CLOUD_NAME}/image/upload`

/**
 * Uploads an image directly to Cloudinary using an UNSIGNED upload preset.
 *
 * Security note: unsigned presets can be used by anyone who knows the preset name.
 * Restrict the preset in the Cloudinary console (allowed formats jpg/png/webp,
 * max file size, a dedicated folder, and ideally incoming transformations).
 * Cloudinary serves images from its own domain, so uploads can never execute
 * as scripts on the API or admin origin.
 */
export const uploadImageToCloudinary = async (file: File): Promise<string> => {
    if (!CLOUD_NAME || CLOUD_NAME.startsWith('your_') || !UPLOAD_PRESET || UPLOAD_PRESET.startsWith('your_')) {
        throw new Error(
            'Image upload is not configured: set VITE_CLOUDINARY_CLOUD_NAME and VITE_CLOUDINARY_UPLOAD_PRESET and restart the dev server.'
        )
    }

    const formData = new FormData()
    formData.append('file', file)
    formData.append('upload_preset', UPLOAD_PRESET)

    const response = await axios.post<{ secure_url: string }>(CLOUDINARY_URL, formData)
    if (!response.data?.secure_url?.startsWith('https://')) {
        throw new Error('Unexpected response from the image upload service')
    }
    return response.data.secure_url
}
