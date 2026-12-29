// Number of a form field as typed: "12.5" stays 12.5 (unlike parseInt) and an empty field is NaN (unlike Number)
export const parseNumber = (value: string): number => (value.trim() === '' ? NaN : Number(value))

// A finite number from untrusted data, e.g. an imported config: numbers and numeric strings pass, anything else
// (NaN, Infinity, "", null, true, objects) is null, unlike Number() which turns "" and null into 0
export const toFiniteNumber = (value: unknown): number | null => {
  const n = typeof value === 'number' ? value : typeof value === 'string' ? parseNumber(value) : NaN

  return Number.isFinite(n) ? n : null
}

// A bonus with its sign: 2 → "+2", -2 → "-2", 0 → "0"
export const signed = (n: number): string => (n > 0 ? `+${n}` : String(n))

// Share of a total in percent, with one decimal: (2, 3) → "66.7"
export const percent = (value: number, total: number): string => ((value / total) * 100).toFixed(1)
