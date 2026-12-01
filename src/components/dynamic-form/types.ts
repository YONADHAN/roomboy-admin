import type { IFieldDefinition } from '@/services/field-definition.service'

/** Value held by a dynamic attribute input. Number inputs keep a string while typing. */
export type AttributeValue = string | number | boolean | string[] | undefined

export interface DynamicFieldProps {
    definition: IFieldDefinition
    value: AttributeValue
    onChange: (value: AttributeValue) => void
    disabled?: boolean
    error?: string
}
