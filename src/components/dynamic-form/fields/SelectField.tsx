import React from 'react'
import type { DynamicFieldProps } from '../types'

export const SelectField: React.FC<DynamicFieldProps> = ({
    definition,
    value,
    onChange,
    disabled,
    error
}) => {
    return (
        <select
            id={definition.fieldKey}
            name={definition.fieldKey}
            value={typeof value === 'string' ? value : ''}
            onChange={(e) => onChange(e.target.value)}
            disabled={disabled}
            required={definition.required}
            aria-invalid={Boolean(error)}
            aria-describedby={error ? `${definition.fieldKey}-error` : undefined}
            className="w-full bg-white dark:bg-neutral-950 border border-slate-300 dark:border-neutral-800 rounded px-3 py-2 text-slate-900 dark:text-neutral-100 focus:outline-none focus:border-blue-500 disabled:opacity-50 disabled:cursor-not-allowed"
        >
            <option value="">Select {definition.label}</option>
            {definition.options?.map((opt) => (
                <option key={opt} value={opt}>
                    {opt}
                </option>
            ))}
        </select>
    )
}
