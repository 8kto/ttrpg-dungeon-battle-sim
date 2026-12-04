import type { BattleStats } from './stats'

export type ScrollContext = {
  runs: number // requested battles; fewer may complete when stopped
  playersCount: number
  monstersCount: number
  strategyLabel: string
}

// Text of the results scroll, top to bottom
export type ScrollSummary = {
  verdict: string
  risk: string | null
  results: string[] // win rate, draws and survivors when there are any
  setup: string[] // the sides, the battles and the strategy
  site: string
}

export interface IScrollSummaryBuilder {
  // null when there is nothing to share: no battle had a winner
  build(stats: BattleStats, context: ScrollContext): ScrollSummary | null
}
