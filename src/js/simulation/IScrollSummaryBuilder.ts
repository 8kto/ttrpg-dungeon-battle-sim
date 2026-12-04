import type { ICharacter } from '../services/types'
import type { BattleStats } from './stats'

// the sides of the battle as it ran
export type ScrollContext = {
  players: ICharacter[]
  monsters: ICharacter[]
}

// Text of the results scroll, top to bottom
export type ScrollSummary = {
  verdict: string
  risk: string | null
  results: string[] // win rate, draws and survivors when there are any
  sides: string[] // a line per group of characters with the same hit dice and attacks, the players' first, then "vs"
  footer: string // how many battles were simulated, above the site
  site: string
}

export interface IScrollSummaryBuilder {
  // null when there is nothing to share: no battle had a winner. The groups are counted, or named with useNames
  build(stats: BattleStats, context: ScrollContext, useNames?: boolean): ScrollSummary | null
}
