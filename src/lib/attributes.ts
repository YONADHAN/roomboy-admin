import type { IFieldDefinition } from '@/services/field-definition.service'
import type { AttributeValue } from '@/components/dynamic-form/types'

export type AttributeMap = Record<string, AttributeValue>
export type PersistedAttributes = Record<string, string | number | boolean | string[]>

const isEmpty = (value: AttributeValue) =>
    value === undefined ||
    (typeof value === 'string' && value.trim() === '') ||
    (Array.isArray(value) && value.length === 0)

/** Default (empty) form values for a set of field definitions. */
export const initialAttributeValues = (definitions: IFieldDefinition[]): AttributeMap => {
    const values: AttributeMap = {}
    for (const def of definitions) {
        if (def.dataType === 'boolean') values[def.fieldKey] = false
        else if (def.dataType === 'multi-select') values[def.fieldKey] = []
        else values[def.fieldKey] = ''
    }
    return values
}

/**
 * Validates form values against the (active) field definitions and builds the API payload.
 *
 * Mirrors the backend rules so problems are shown next to the field before submitting.
 * Empty optional values are omitted (the API treats them as "not provided"), and only keys
 * of the given definitions are sent, so values of deactivated fields stay untouched on the server.
 */
export const buildAttributePayload = (
    definitions: IFieldDefinition[],
    values: AttributeMap
): { attributes: PersistedAttributes; errors: Record<string, string> } => {
    const attributes: PersistedAttributes = {}
    const errors: Record<string, string> = {}

    for (const def of definitions) {
        const raw = values[def.fieldKey]

        if (isEmpty(raw)) {
            if (def.required) errors[def.fieldKey] = `${def.label} is required`
            continue
        }

        switch (def.dataType) {
            case 'number': {
                const num = typeof raw === 'number' ? raw : Number(String(raw).trim())
                if (!Number.isFinite(num)) {
                    errors[def.fieldKey] = `${def.label} must be a number`
                } else if (def.rules?.min !== undefined && def.rules.min !== null && num < def.rules.min) {
                    errors[def.fieldKey] = `${def.label} must be at least ${def.rules.min}`
                } else if (def.rules?.max !== undefined && def.rules.max !== null && num > def.rules.max) {
                    errors[def.fieldKey] = `${def.label} must be at most ${def.rules.max}`
                } else {
                    attributes[def.fieldKey] = num
                }
                break
            }
            case 'string': {
                const text = String(raw).trim()
                if (def.rules?.regex) {
                    try {
                        if (!new RegExp(def.rules.regex).test(text)) {
                            errors[def.fieldKey] = `${def.label} format is invalid`
                            break
                        }
                    } catch {
                        // Invalid patterns are rejected by the API when the definition is saved.
                    }
                }
                attributes[def.fieldKey] = text
                break
            }
            case 'boolean':
                attributes[def.fieldKey] = raw === true
                break
            case 'select':
                if (typeof raw !== 'string' || !def.options?.includes(raw)) {
                    errors[def.fieldKey] = `${def.label} has an invalid option`
                } else {
                    attributes[def.fieldKey] = raw
                }
                break
            case 'multi-select': {
                const list = Array.isArray(raw) ? raw.filter((item) => def.options?.includes(item)) : []
                if (list.length === 0 && def.required) errors[def.fieldKey] = `${def.label} is required`
                else if (list.length > 0) attributes[def.fieldKey] = list
                break
            }
        }
    }

    return { attributes, errors }
}
