export interface IAttackDescriber {
  // The attacks of a damage field in short, for the scroll: the kinds of attacks of all options joined with "or",
  // e.g. "2 attacks or Fire Breath (save for half)". Null for a single attack without effects, not worth a mention
  describe(damage: string): string | null
}
