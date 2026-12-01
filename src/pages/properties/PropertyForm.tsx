import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'
import {
    createProperty,
    getPropertyById,
    updateProperty,
    locationIdOf,
    type ICreatePropertyDTO,
} from '@/services/property.service'
import {
    getFieldDefinitions,
    type IFieldDefinition,
} from '@/services/field-definition.service'
import ImageUpload from '@/components/common/ImageUpload'
import { LocationPicker } from '@/components/properties/LocationPicker'
import MapPicker from '@/components/properties/MapPicker'
import { DynamicField } from '@/components/dynamic-form/DynamicField'
import type { AttributeValue } from '@/components/dynamic-form/types'
import { buildAttributePayload, initialAttributeValues, type AttributeMap } from '@/lib/attributes'
import { getErrorMessage, getFieldErrors } from '@/api/errors'

type PropertyFormState = Omit<ICreatePropertyDTO, 'attributes'> & { attributes: AttributeMap }

const DEFAULT_COORDINATES = { lat: 12.9716, lng: 77.5946 } // Bangalore

const PropertyForm = () => {
    const { id } = useParams<{ id: string }>()
    const navigate = useNavigate()
    const isEditMode = !!id

    const [loading, setLoading] = useState(false)
    const [uploadCount, setUploadCount] = useState(0)
    const [fieldDefinitions, setFieldDefinitions] = useState<IFieldDefinition[]>([])
    const [attributeErrors, setAttributeErrors] = useState<Record<string, string>>({})

    // New Form Data Structure
    const [formData, setFormData] = useState<PropertyFormState>({
        title: '',
        status: 'pending',
        location: '', // ObjectId
        address: {
            street: '',
            city: '',
            locality: '',
        },
        coordinates: DEFAULT_COORDINATES,
        images: [],
        attributes: {},
    })

    // Fetch field definitions and property data (if edit)
    useEffect(() => {
        let cancelled = false

        const init = async () => {
            setLoading(true)
            try {
                // 1. Fetch Field Definitions
                const fieldsRes = await getFieldDefinitions({ entityType: 'property', isActive: true, limit: 100 })
                const definitions = fieldsRes.data
                const property = id ? await getPropertyById(id) : null
                if (cancelled) return

                setFieldDefinitions(definitions)

                // 2. If Edit Mode, fill the form; otherwise initialise empty attributes
                if (property) {
                    setFormData({
                        title: property.title,
                        status: property.status,
                        location: locationIdOf(property.location),
                        address: {
                            street: property.address?.street || '',
                            city: property.address?.city || '',
                            locality: property.address?.locality || '',
                        },
                        coordinates: property.coordinates || DEFAULT_COORDINATES,
                        attributes: { ...initialAttributeValues(definitions), ...property.attributes },
                        images: property.images || [],
                    })
                } else {
                    setFormData(prev => ({ ...prev, attributes: initialAttributeValues(definitions) }))
                }
            } catch (error) {
                if (cancelled) return
                toast.error(getErrorMessage(error, 'Failed to load form data'))
                navigate('/properties')
            } finally {
                if (!cancelled) setLoading(false)
            }
        }
        init()

        return () => {
            cancelled = true
        }
    }, [id, navigate])

    const handleStaticChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
        const { name, value } = e.target
        setFormData((prev) => ({
            ...prev,
            [name]: value,
        }))
    }

    const handleAddressChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const { name, value } = e.target
        setFormData((prev) => ({
            ...prev,
            address: {
                ...prev.address,
                [name]: value,
            },
        }))
    }

    const handleAttributeChange = (key: string, value: AttributeValue) => {
        setAttributeErrors((prev) => {
            if (!prev[key]) return prev
            const next = { ...prev }
            delete next[key]
            return next
        })
        setFormData((prev) => ({
            ...prev,
            attributes: {
                ...prev.attributes,
                [key]: value,
            },
        }))
    }

    const handleUploadStart = () => setUploadCount((c) => c + 1)

    const handleUploadSuccess = (url: string) => {
        setUploadCount((c) => Math.max(0, c - 1))
        setFormData((prev) => ({
            ...prev,
            images: [...(prev.images || []), url],
        }))
    }

    const handleUploadError = (error: Error) => {
        console.error('Upload failed in form:', error)
        setUploadCount((c) => Math.max(0, c - 1))
    }

    const handleRemoveImage = (urlToRemove: string) => {
        setFormData((prev) => ({
            ...prev,
            images: (prev.images || []).filter((url) => url !== urlToRemove),
        }))
    }

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()

        if (!formData.location) {
            toast.error('Please select a valid location')
            return
        }

        const { attributes, errors } = buildAttributePayload(fieldDefinitions, formData.attributes)
        setAttributeErrors(errors)
        if (Object.keys(errors).length > 0) {
            toast.error('Please fix the highlighted property details')
            return
        }

        setLoading(true)

        try {
            const payload: ICreatePropertyDTO = { ...formData, attributes }

            if (id) {
                await updateProperty(id, payload)
                toast.success('Property updated successfully')
            } else {
                await createProperty(payload)
                toast.success('Property created successfully')
            }
            navigate('/properties')
        } catch (error) {
            // Show attribute errors returned by the API next to their fields.
            const fieldErrors = getFieldErrors(error)
            const attributeFieldErrors = Object.fromEntries(
                Object.entries(fieldErrors)
                    .filter(([path]) => path.startsWith('attributes.'))
                    .map(([path, message]) => [path.slice('attributes.'.length), message])
            )
            setAttributeErrors(attributeFieldErrors)
            toast.error(getErrorMessage(error))
        } finally {
            setLoading(false)
        }
    }



    return (
        <div className='p-8 max-w-4xl mx-auto'>
            <div className='mb-8'>
                <h1 className='text-3xl font-bold text-slate-900 dark:text-neutral-100 mb-2 tracking-tight'>
                    {isEditMode ? 'Edit Property' : 'Create New Property'}
                </h1>
                <p className='text-slate-600 dark:text-neutral-400'>
                    Fill in the details below. Location data is now managed via selection and map.
                </p>
            </div>

            <form onSubmit={handleSubmit} className='space-y-8'>

                {/* Section 1: Basic Info & Location */}
                <div className='bg-white dark:bg-neutral-900 border border-slate-200 dark:border-neutral-800 rounded-xl p-6 space-y-6 shadow-sm dark:shadow-none'>
                    <h2 className='text-xl font-semibold text-slate-900 dark:text-neutral-100 border-b border-slate-200 dark:border-neutral-800 pb-2'>Location & Basic Info</h2>

                    {/* Title & Status */}
                    <div className='grid grid-cols-1 md:grid-cols-2 gap-6'>
                        <div>
                            <label className='block text-sm font-medium text-slate-700 dark:text-neutral-300 mb-1'>Title <span className='text-red-500'>*</span></label>
                            <input
                                type='text'
                                name='title'
                                value={formData.title}
                                onChange={handleStaticChange}
                                required
                                className='w-full bg-white dark:bg-neutral-950 border border-slate-300 dark:border-neutral-800 rounded px-3 py-2 text-slate-900 dark:text-neutral-100 focus:outline-none focus:border-blue-500'
                            />
                        </div>
                        <div>
                            <label className='block text-sm font-medium text-slate-700 dark:text-neutral-300 mb-1'>Status</label>
                            <select
                                name='status'
                                value={formData.status}
                                onChange={handleStaticChange}
                                className='w-full bg-white dark:bg-neutral-950 border border-slate-300 dark:border-neutral-800 rounded px-3 py-2 text-slate-900 dark:text-neutral-100 focus:outline-none focus:border-blue-500'
                            >
                                <option value='pending'>Pending</option>
                                <option value='active'>Active</option>
                                <option value='blocked'>Blocked</option>
                            </select>
                        </div>
                    </div>

                    {/* Location Picker */}
                    <div>
                        <label className='block text-sm font-medium text-slate-700 dark:text-neutral-300 mb-1'>Area / Location <span className='text-red-500'>*</span></label>
                        <LocationPicker
                            value={formData.location}
                            onChange={(val) => setFormData(prev => ({ ...prev, location: val }))}
                        />
                        <p className='text-xs text-slate-500 mt-1'>Select the broad area (Location entity).</p>
                    </div>

                    {/* Address Details */}
                    <div className='grid grid-cols-1 md:grid-cols-2 gap-6'>
                        <div>
                            <label className='block text-sm font-medium text-slate-700 dark:text-neutral-300 mb-1'>Locality / Street <span className='text-red-500'>*</span></label>
                            <input
                                type='text'
                                name='locality'
                                value={formData.address.locality || ''}
                                onChange={handleAddressChange}
                                required
                                placeholder="e.g. 4th Block, Koramangala"
                                className='w-full bg-white dark:bg-neutral-950 border border-slate-300 dark:border-neutral-800 rounded px-3 py-2 text-slate-900 dark:text-neutral-100 focus:outline-none focus:border-blue-500'
                            />
                        </div>
                        <div>
                            <label className='block text-sm font-medium text-slate-700 dark:text-neutral-300 mb-1'>City (Display) <span className='text-red-500'>*</span></label>
                            <input
                                type='text'
                                name='city'
                                value={formData.address.city || ''}
                                onChange={handleAddressChange}
                                required
                                placeholder="e.g. Bangalore"
                                className='w-full bg-white dark:bg-neutral-950 border border-slate-300 dark:border-neutral-800 rounded px-3 py-2 text-slate-900 dark:text-neutral-100 focus:outline-none focus:border-blue-500'
                            />
                        </div>
                    </div>

                    {/* Map Picker */}
                    <div>
                        <label className='block text-sm font-medium text-slate-700 dark:text-neutral-300 mb-1'>Pin Exact Location <span className='text-red-500'>*</span></label>
                        <MapPicker
                            value={formData.coordinates}
                            onChange={(coords) => setFormData(prev => ({ ...prev, coordinates: coords }))}
                        />
                        <p className='text-xs text-slate-500 mt-1'>Click on the map to place the pin. Use zoom to be precise.</p>
                    </div>
                </div>

                {/* Section 1.5: Images */}
                <div className='bg-white dark:bg-neutral-900 border border-slate-200 dark:border-neutral-800 rounded-xl p-6 space-y-6 shadow-sm dark:shadow-none'>
                    <h2 className='text-xl font-semibold text-slate-900 dark:text-neutral-100 border-b border-slate-200 dark:border-neutral-800 pb-2'>
                        Property Images
                    </h2>
                    <ImageUpload
                        images={formData.images || []}
                        onUploadStart={handleUploadStart}
                        onUploadSuccess={handleUploadSuccess}
                        onUploadError={handleUploadError}
                        onRemove={handleRemoveImage}
                    />
                </div>

                {/* Section 2: Dynamic Attributes */}
                <div className='bg-white dark:bg-neutral-900 border border-slate-200 dark:border-neutral-800 rounded-xl p-6 space-y-6 shadow-sm dark:shadow-none'>
                    <h2 className='text-xl font-semibold text-slate-900 dark:text-neutral-100 border-b border-slate-200 dark:border-neutral-800 pb-2'>Property Details</h2>

                    {fieldDefinitions.length === 0 ? (
                        <p className='text-slate-500 dark:text-neutral-500 italic'>No dynamic fields defined. Please create field definitions first.</p>
                    ) : (
                        <div className='grid grid-cols-1 md:grid-cols-2 gap-6'>
                            {fieldDefinitions.map((field) => (
                                <DynamicField
                                    key={field._id}
                                    definition={field}
                                    value={formData.attributes?.[field.fieldKey]}
                                    onChange={(val) => handleAttributeChange(field.fieldKey, val)}
                                    disabled={loading}
                                    error={attributeErrors[field.fieldKey]}
                                />
                            ))}
                        </div>
                    )}
                </div>

                {/* Actions */}
                <div className='flex justify-end gap-3'>
                    <button
                        type='button'
                        onClick={() => navigate('/properties')}
                        className='px-4 py-2 text-sm text-slate-600 hover:text-slate-900 hover:bg-slate-100 dark:text-neutral-400 dark:hover:text-neutral-100 dark:hover:bg-neutral-800 rounded transition-colors'
                    >
                        Cancel
                    </button>
                    <button
                        type='submit'
                        disabled={loading || uploadCount > 0}
                        className='bg-blue-600 hover:bg-blue-700 text-white px-6 py-2 rounded transition-colors disabled:opacity-50 disabled:cursor-not-allowed'
                    >
                        {loading
                            ? 'Saving...'
                            : uploadCount > 0
                                ? `Uploading (${uploadCount})...`
                                : isEditMode
                                    ? 'Update Property'
                                    : 'Create Property'}
                    </button>
                </div>

            </form>
        </div>
    )
}

export default PropertyForm
