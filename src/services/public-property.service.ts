import api from '@/api/axios';
import type { IFieldDefinition as AdminFieldDefinition } from '@/services/field-definition.service';
import type { PersistedAttributes } from '@/lib/attributes';

export type IFieldDefinition = Omit<AdminFieldDefinition, 'updatedAt'> & { updatedAt?: string };

/** Shape returned by GET /api/v1/public/properties (see roomboy-api PublicPropertyDTO). */
export interface IProperty {
    _id: string;
    propertyId: string;
    slug: string;
    title: string;
    price: number;
    mainImage: string;
    images: string[];
    location: {
        city: string;
        address: string;
    };
    address: {
        street?: string;
        city?: string;
        locality?: string;
    };
    coordinates?: {
        lat: number;
        lng: number;
    };
    attributes: PersistedAttributes;
    createdAt: string;
    updatedAt: string;
}

export interface IPropertyListResponse {
    data: IProperty[];
    meta: {
        page: number;
        limit: number;
        total: number;
        totalPages: number;
    };
}

export type FilterValue = string | number | boolean | string[];

export interface IPropertyQueryParams {
    city?: string;
    locality?: string;
    search?: string;
    page?: number;
    limit?: number;
    [key: string]: FilterValue | undefined; // For dynamic attribute filters
}

export const getPublicProperties = async (params: IPropertyQueryParams = {}): Promise<IPropertyListResponse> => {
    // Repeat array params (?amenities=a&amenities=b) as the API expects.
    const res = await api.get('/api/v1/public/properties', { params, paramsSerializer: { indexes: null } });
    return res.data;
};

export const getPublicPropertyById = async (id: string): Promise<IProperty> => {
    const res = await api.get(`/api/v1/public/properties/${id}`);
    return res.data;
};

export const getPublicPropertyBySlug = async (slug: string): Promise<IProperty> => {
    const res = await api.get(`/api/v1/public/properties/slug/${encodeURIComponent(slug)}`);
    return res.data;
};

export const getFieldDefinitions = async (entityType: 'property' | 'product' | 'service'): Promise<IFieldDefinition[]> => {
    const res = await api.get('/api/v1/public/field-definitions', {
        params: { entityType },
    });
    return res.data;
};
