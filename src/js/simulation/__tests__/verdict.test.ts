import type { BattleStats } from '../stats'
import { createStats } from '../stats'
import type { VerdictLabel } from '../verdict'
import { decisiveWinPercent, getVerdict } from '../verdict'

// 100 decisive battles, so the players' wins are their percent
const outOf100 = (winsPlayers: number, draws: number = 0): BattleStats => ({
  ...createStats(),
  completed: 100 + draws,
  draws,
  winsMonsters: 100 - winsPlayers,
  winsPlayers,
})

describe('decisiveWinPercent', () => {
  it.each<[number, number, number]>([
    [0, 10, 0],
    [1, 999, 1], // 0.1% is not "no chance"
    [1, 3, 25],
    [2, 1, 67],
    [999, 1, 100],
    [5, 0, 100],
  ])('players %i, monsters %i → %i%', (winsPlayers, winsMonsters, expected) => {
    expect(decisiveWinPercent(winsPlayers, winsMonsters)).toBe(expected)
  })
})

describe('getVerdict', () => {
  it('has no verdict without a decisive battle', () => {
    expect(getVerdict({ ...createStats(), completed: 3, draws: 3 })).toBeNull()
    expect(getVerdict(createStats())).toBeNull()
  })

  it.each<[number, VerdictLabel]>([
    [0, 'hopeless'],
    [1, 'wipedOut'],
    [15, 'wipedOut'],
    [16, 'beatdown'],
    [35, 'beatdown'],
    [36, 'defeat'],
    [47, 'defeat'],
    [48, 'evenMatch'],
    [52, 'evenMatch'],
    [53, 'slightEdge'],
    [60, 'slightEdge'],
    [61, 'hardWonVictory'],
    [75, 'hardWonVictory'],
    [76, 'victory'],
    [85, 'victory'],
    [86, 'confidentVictory'],
    [90, 'confidentVictory'],
    [91, 'easyVictory'],
    [98, 'easyVictory'],
    [99, 'crushingVictory'],
    [100, 'crushingVictory'],
  ])('labels %i%% as %s', (percent, label) => {
    expect(getVerdict(outOf100(percent))?.label).toBe(label)
  })

  it('labels a single win in many battles as wiped out, not hopeless', () => {
    expect(getVerdict({ ...createStats(), completed: 1000, winsMonsters: 999, winsPlayers: 1 })?.label).toBe('wipedOut')
  })

  it('leaves draws out of the label', () => {
    // 35% each side and 30% draws is an even match, not a beatdown
    expect(getVerdict({ ...createStats(), completed: 100, draws: 30, winsMonsters: 35, winsPlayers: 35 })?.label).toBe(
      'evenMatch',
    )
  })

  it('gives the risk of losing for a verdict in the players favour', () => {
    expect(getVerdict(outOf100(91))?.riskOneIn).toBe(11)
    expect(getVerdict(outOf100(53))?.riskOneIn).toBe(2)
    expect(getVerdict({ ...createStats(), completed: 1000, winsMonsters: 4, winsPlayers: 996 })).toEqual({
      label: 'crushingVictory',
      riskOneIn: 250,
    })
  })

  it('counts draws in the risk: they are battles the party survives', () => {
    // monsters win 10 of 200 battles
    expect(getVerdict({ ...createStats(), completed: 200, draws: 100, winsMonsters: 10, winsPlayers: 90 })).toEqual({
      label: 'confidentVictory',
      riskOneIn: 20,
    })
  })

  it('gives no risk when the players never lose or the verdict is not in their favour', () => {
    expect(getVerdict(outOf100(100))?.riskOneIn).toBeNull()
    expect(getVerdict(outOf100(52))?.riskOneIn).toBeNull()
    expect(getVerdict(outOf100(0))?.riskOneIn).toBeNull()
  })
})
