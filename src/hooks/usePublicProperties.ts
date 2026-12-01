import { useQuery } from '@tanstack/react-query';
import {
    getPublicProperties,
    getPublicPropertyById,
    getPublicPropertyBySlug,
    getFieldDefinitions,
} from '@/services/public-property.service';
import type { IPropertyQueryParams } from '@/services/public-property.service';
import { getErrorMessage } from '@/api/errors';

// react-query de-duplicates requests, caches results and ignores stale responses,
// replacing the previous hand-written effects (which could race and update unmounted components).

export const usePublicProperties = (params: IPropertyQueryParams) => {
    const query = useQuery({
        queryKey: ['public-properties', params],
        queryFn: () => getPublicProperties(params),
        placeholderData: (previous) => previous,
    });
    return {
        data: query.data ?? null,
        loading: query.isLoading,
        error: query.error ? getErrorMessage(query.error, 'Failed to fetch properties') : null,
    };
};

export const usePublicPropertyById = (id: string) => {
    const query = useQuery({
        queryKey: ['public-property', 'id', id],
        queryFn: () => getPublicPropertyById(id),
        enabled: Boolean(id),
        retry: false,
    });
    return {
        property: query.data ?? null,
        loading: query.isLoading,
        error: query.error ? getErrorMessage(query.error, 'Failed to fetch property') : null,
    };
};

export const usePublicPropertyBySlug = (slug: string) => {
    const query = useQuery({
        queryKey: ['public-property', 'slug', slug],
        queryFn: () => getPublicPropertyBySlug(slug),
        enabled: Boolean(slug),
        retry: false,
    });
    return {
        property: query.data ?? null,
        loading: query.isLoading,
        error: query.error ? getErrorMessage(query.error, 'Failed to fetch property') : null,
    };
};

export const useFieldDefinitions = (entityType: 'property' | 'product' | 'service') => {
    const query = useQuery({
        queryKey: ['public-field-definitions', entityType],
        queryFn: () => getFieldDefinitions(entityType),
        staleTime: 5 * 60 * 1000,
    });
    return {
        fieldDefinitions: query.data ?? [],
        loading: query.isLoading,
        error: query.error ? getErrorMessage(query.error, 'Failed to fetch field definitions') : null,
    };
};
