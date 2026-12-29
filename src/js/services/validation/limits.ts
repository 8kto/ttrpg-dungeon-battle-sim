export type Range = Readonly<{ min: number; max: number }>

export type CharacterLimits = Readonly<{
  armorClass: Range
  hitDice: Range
  save: Range
  toHit: Range
  // the sizes below keep a config, e.g. from a shared link, from hanging the page
  charactersPerSide: number
  nameLength: number
  damageLength: number
}>

// Allowed ranges (inclusive) of numeric characteristics and the largest sizes, in characters
export const DEFAULT_LIMITS: CharacterLimits = Object.freeze({
  armorClass: { max: 20, min: 6 },
  charactersPerSide: 100,
  damageLength: 500,
  hitDice: { max: 50, min: 1 },
  nameLength: 50,
  save: { max: 20, min: 6 },
  toHit: { max: 10, min: -5 },
})

export type SettingsLimits = Readonly<{
  battleCount: Range
  bias: Range
}>

export const DEFAULT_SETTINGS_LIMITS: SettingsLimits = Object.freeze({
  battleCount: { max: 100_000, min: 1 },
  bias: { max: 99, min: 0 },
})

export const isInRange = (value: number, { max, min }: Range): boolean =>
  Number.isInteger(value) && value >= min && value <= max

export const formatRange = ({ max, min }: Range): string => `${min}..${max}`
