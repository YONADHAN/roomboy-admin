import api from '@/api/axios'
import type { PersistedAttributes } from '@/lib/attributes'

export type PropertyStatus = 'active' | 'blocked' | 'pending'

export interface IPropertyLocationRef {
    _id: string
    name: string
    city: string
    slug: string
}

export interface IProperty {
    _id: string
    propertyId: string
    slug?: string
    title: string
    entityType: 'property'
    attributes: PersistedAttributes
    /** ObjectId string, or the populated location in list responses. */
    location: string | IPropertyLocationRef | null
    address: {
        street?: string
        city?: string
        locality?: string
    }
    coordinates: {
        lat: number
        lng: number
    }
    images: string[]
    status: PropertyStatus
    isDeleted: boolean
    createdAt: string
    updatedAt: string
}

export interface IPropertyResponse {
    data: IProperty[]
    pagination: {
        page: number
        limit: number
        total: number
        totalPages: number
    }
}

export interface ICreatePropertyDTO {
    title: string
    status: PropertyStatus
    location: string // ObjectId
    address: {
        street?: string
        city?: string
        locality?: string
    }
    coordinates: {
        lat: number
        lng: number
    }
    images: string[]
    attributes: PersistedAttributes
}

/** PUT semantics: send the fields to change; `attributes` replaces all active attributes. */
export type IUpdatePropertyDTO = Partial<ICreatePropertyDTO>

export const locationIdOf = (location: IProperty['location']): string =>
    typeof location === 'string' ? location : location?._id ?? ''

export const getProperties = async (params: {
    page?: number
    limit?: number
    status?: string
    city?: string
    search?: string
} = {}): Promise<IPropertyResponse> => {
    const res = await api.get('/api/v1/admin/properties', { params })
    return res.data
}

export const getPropertyById = async (id: string): Promise<IProperty> => {
    const res = await api.get(`/api/v1/admin/properties/${id}`)
    return res.data
}

export const createProperty = async (data: ICreatePropertyDTO): Promise<IProperty> => {
    const res = await api.post('/api/v1/admin/properties', data)
    return res.data
}

export const updateProperty = async (id: string, data: IUpdatePropertyDTO): Promise<IProperty> => {
    const res = await api.put(`/api/v1/admin/properties/${id}`, data)
    return res.data
}

export const updatePropertyStatus = async (
    id: string,
    status: PropertyStatus
): Promise<IProperty> => {
    const res = await api.patch(`/api/v1/admin/properties/${id}/status`, { status })
    return res.data
}

export const deleteProperty = async (id: string): Promise<void> => {
    await api.delete(`/api/v1/admin/properties/${id}`)
}
