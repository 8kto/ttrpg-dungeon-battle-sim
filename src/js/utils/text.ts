export const capitalize = (text: string): string => `${text[0].toUpperCase()}${text.slice(1)}`

// the message of a caught error, which may be anything thrown
export const errorMessage = (err: unknown): string => (err instanceof Error ? err.message : String(err))
