import type { BattleStats } from './stats'

export type VerdictLabel =
  | 'hopeless'
  | 'wipedOut'
  | 'beatdown'
  | 'defeat'
  | 'evenMatch'
  | 'slightEdge'
  | 'hardWonVictory'
  | 'victory'
  | 'confidentVictory'
  | 'easyVictory'
  | 'crushingVictory'

export type Verdict = {
  label: VerdictLabel
  // the party falls in about 1 battle of `riskOneIn` (draws included); set only for a verdict in the players' favour
  // when they still lose sometimes
  riskOneIn: number | null
}

// the highest players' win percent of each label, in ascending order
const UPPER_BOUNDS: ReadonlyArray<[number, VerdictLabel]> = [
  [0, 'hopeless'],
  [15, 'wipedOut'],
  [35, 'beatdown'],
  [47, 'defeat'],
  [52, 'evenMatch'],
  [60, 'slightEdge'],
  [75, 'hardWonVictory'],
  [85, 'victory'],
  [90, 'confidentVictory'],
  [98, 'easyVictory'],
  [100, 'crushingVictory'],
]

const FIRST_FAVOURABLE_PERCENT = 53

// Players' win percent over decisive battles (draws excluded), rounded; a single win is never 0%
export const decisiveWinPercent = (winsPlayers: number, winsMonsters: number): number =>
  winsPlayers === 0 ? 0 : Math.max(1, Math.round((winsPlayers / (winsPlayers + winsMonsters)) * 100))

// Labels the balance of a fight; null when no battle had a winner
export const getVerdict = ({ completed, winsMonsters, winsPlayers }: BattleStats): Verdict | null => {
  if (winsPlayers + winsMonsters === 0) {
    return null
  }

  const percent = decisiveWinPercent(winsPlayers, winsMonsters)
  const [, label] = UPPER_BOUNDS.find(([upper]) => percent <= upper)!
  const riskOneIn =
    percent >= FIRST_FAVOURABLE_PERCENT && winsMonsters > 0 ? Math.round(completed / winsMonsters) : null

  return { label, riskOneIn }
}
