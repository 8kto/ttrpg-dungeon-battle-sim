import type { ScrollContext } from '../IScrollSummaryBuilder'
import { ScrollSummaryBuilder } from '../ScrollSummaryBuilder'
import type { BattleStats } from '../stats'
import { createStats } from '../stats'

describe('ScrollSummaryBuilder', () => {
  const builder = new ScrollSummaryBuilder()
  const context: ScrollContext = { monstersCount: 3, playersCount: 4, runs: 10, strategyLabel: 'Random' }

  it('builds the scroll of a finished run', () => {
    const stats: BattleStats = {
      ...createStats(),
      completed: 4,
      draws: 1,
      roundsTotal: 10,
      survivingPlayers: 6,
      winsMonsters: 1,
      winsPlayers: 2,
    }

    expect(builder.build(stats, { ...context, runs: 4 })).toEqual({
      results: ['Players win 50.0% · Monsters 25.0%', 'Draws 25.0%', 'Survivors 75.0%'],
      risk: 'The party falls in about 1 battle of 4',
      setup: ['4 players vs 3 monsters', '4 battles · Random'],
      site: 'dungeon-battle.ivlev.blog',
      verdict: 'Hard-won victory',
    })
  })

  it('shows completed of requested battles for a stopped run', () => {
    const stats: BattleStats = { ...createStats(), completed: 2, roundsTotal: 4, winsMonsters: 2 }

    expect(builder.build(stats, context)?.setup[1]).toBe('2 of 10 battles · Random')
  })

  it('omits draws, survivors and risk when there are none', () => {
    const stats: BattleStats = { ...createStats(), completed: 2, roundsTotal: 4, winsMonsters: 2 }

    expect(builder.build(stats, context)).toMatchObject({
      results: ['Players win 0.0% · Monsters 100.0%'],
      risk: null,
      verdict: 'Hopeless',
    })
  })

  it('uses the singular for one character', () => {
    const stats: BattleStats = { ...createStats(), completed: 1, roundsTotal: 2, winsMonsters: 1 }

    expect(builder.build(stats, { ...context, monstersCount: 1, playersCount: 1 })?.setup[0]).toBe(
      '1 player vs 1 monster',
    )
  })

  it('returns null when no battle completed', () => {
    expect(builder.build(createStats(), context)).toBeNull()
  })

  it('returns null when every battle is a draw', () => {
    expect(builder.build({ ...createStats(), completed: 2, draws: 2, roundsTotal: 2000 }, context)).toBeNull()
  })
})
