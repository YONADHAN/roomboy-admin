import { describe, expect, it } from 'vitest'
import { buildAttributePayload, initialAttributeValues } from './attributes'
import type { IFieldDefinition } from '@/services/field-definition.service'

const def = (overrides: Partial<IFieldDefinition>): IFieldDefinition => ({
    _id: overrides.fieldKey ?? 'id',
    entityType: 'property',
    fieldKey: 'field',
    label: 'Field',
    dataType: 'string',
    required: false,
    isActive: true,
    createdAt: '',
    updatedAt: '',
    ...overrides,
})

const definitions = [
    def({ fieldKey: 'monthly_rent', label: 'Monthly Rent', dataType: 'number', required: true, rules: { min: 1000 } }),
    def({ fieldKey: 'description', label: 'Description', dataType: 'string' }),
    def({ fieldKey: 'property_type', label: 'Property Type', dataType: 'select', options: ['Apartment', 'PG'] }),
    def({ fieldKey: 'amenities', label: 'Amenities', dataType: 'multi-select', options: ['WiFi', 'AC'] }),
    def({ fieldKey: 'pets_allowed', label: 'Pets', dataType: 'boolean' }),
]

describe('initialAttributeValues', () => {
    it('creates empty values per data type', () => {
        expect(initialAttributeValues(definitions)).toEqual({
            monthly_rent: '',
            description: '',
            property_type: '',
            amenities: [],
            pets_allowed: false,
        })
    })
})

describe('buildAttributePayload', () => {
    it('drops empty optional values instead of sending "" (which the API rejects for numbers/selects)', () => {
        const values = { ...initialAttributeValues(definitions), monthly_rent: '15000' }
        const { attributes, errors } = buildAttributePayload(definitions, values)
        expect(errors).toEqual({})
        expect(attributes).toEqual({ monthly_rent: 15000, pets_allowed: false })
    })

    it('reports required, numeric and min-rule errors per field', () => {
        expect(buildAttributePayload(definitions, {}).errors).toEqual({ monthly_rent: 'Monthly Rent is required' })
        expect(buildAttributePayload(definitions, { monthly_rent: 'abc' }).errors.monthly_rent).toMatch(/must be a number/)
        expect(buildAttributePayload(definitions, { monthly_rent: '10' }).errors.monthly_rent).toMatch(/at least 1000/)
    })

    it('only sends keys of the given (active) definitions', () => {
        const { attributes } = buildAttributePayload(definitions, { monthly_rent: 5000, legacy_field: 'x' })
        expect(attributes).not.toHaveProperty('legacy_field')
    })

    it('rejects unknown select options and filters multi-select values', () => {
        const result = buildAttributePayload(definitions, {
            monthly_rent: 5000,
            property_type: 'Castle',
            amenities: ['WiFi', 'Pool'],
        })
        expect(result.errors.property_type).toMatch(/invalid option/)
        expect(result.attributes.amenities).toEqual(['WiFi'])
    })

    it('trims text values', () => {
        const { attributes } = buildAttributePayload(definitions, { monthly_rent: 5000, description: '  hi  ' })
        expect(attributes.description).toBe('hi')
    })
})
