import { Dice } from 'ttrpg-lib-dice'

import { DEFAULT_SAVES } from '../../services/attacks/types'
import type { ICharacter } from '../../services/types'
import type { ScrollContext } from '../IScrollSummaryBuilder'
import { ScrollSummaryBuilder } from '../ScrollSummaryBuilder'
import type { BattleStats } from '../stats'
import { createStats } from '../stats'

const char = (name: string, hd: number, damage: string = 'd6', die: Dice = Dice.d8): ICharacter => ({
  armorClass: 12,
  damage,
  hitDice: [hd, die],
  name,
  saves: DEFAULT_SAVES,
  toHit: 0,
})

describe('ScrollSummaryBuilder', () => {
  const builder = new ScrollSummaryBuilder()
  const party = [char('Fighter', 1), char('Cleric', 1), char('Thief', 1), char('Magic User', 1)]
  const context: ScrollContext = { monsters: [char('Ogre', 4, 'd8, d8')], players: party }
  const lost: BattleStats = { ...createStats(), completed: 2, roundsTotal: 4, winsMonsters: 2 }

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

    expect(builder.build(stats, context)).toEqual({
      footer: 'Battle was simulated 4 times on',
      results: ['Players win 50.0% · Monsters 25.0%', 'Draws 25.0%', 'Survivors 75.0%'],
      risk: 'The party falls in about 1 battle of 4',
      sides: ['4 characters of 1 HD', 'vs', '1 monster of 4 HD, 2 attacks'],
      site: 'dungeon-battle.ivlev.blog',
      verdict: 'Hard-won victory',
    })
  })

  it('omits draws, survivors and risk when there are none', () => {
    expect(builder.build(lost, context)).toMatchObject({
      results: ['Players win 0.0% · Monsters 100.0%'],
      risk: null,
      verdict: 'Hopeless',
    })
  })

  it('counts the completed battles of a stopped run', () => {
    expect(builder.build(lost, context)?.footer).toBe('Battle was simulated 2 times on')
  })

  it('says once for a single battle', () => {
    expect(builder.build({ ...lost, completed: 1, winsMonsters: 1 }, context)?.footer).toBe(
      'Battle was simulated once on',
    )
  })

  it('uses the singular for one character', () => {
    expect(builder.build(lost, { ...context, players: [char('Fighter', 2)] })?.sides[0]).toBe('1 character of 2 HD')
  })

  it('tells the attacks of every option', () => {
    const monsters = [char('Dragon', 9, 'd6, d6, 2d8 | 3d8<Breath>')]

    expect(builder.build(lost, { ...context, monsters })?.sides[2]).toBe('1 monster of 9 HD, 3 attacks or 1 attack')
  })

  it('tells the attacks with their effects', () => {
    const monsters = [
      char('Dragon', 4, 'd8, d8 | 2d6[Breath, save_for_half(2d6), targets]'),
      char('Spider', 4, 'd6<Bite>[Poison, save_or_die]'),
      char('Spider', 4, 'd6<Bite>[Poison(-2), save_or_die]'),
    ]

    expect(builder.build(lost, { ...context, monsters })?.sides.slice(2)).toEqual([
      '1 monster of 4 HD, 2 attacks or 1 with save for half',
      '2 monsters of 4 HD, Bite (save or die)',
    ])
  })

  it('takes the attacks from the given describer', () => {
    const describer = { describe: jest.fn().mockReturnValue('many tentacles') }
    const sides = new ScrollSummaryBuilder(describer).build(lost, {
      monsters: [char('Kraken', 9)],
      players: party,
    })?.sides

    expect(sides?.at(-1)).toBe('1 monster of 9 HD, many tentacles')
    expect(describer.describe).toHaveBeenCalledWith('d6')
  })

  it('groups the characters by hit dice and attacks, in the order they come', () => {
    const players = [char('Fighter', 1), char('Paladin', 2, 'd8, d4'), char('Ranger', 1, 'd6, d6'), char('Thief', 1)]
    const monsters = [char('Goblin', 1), char('Ogre', 4, 'd8, d8'), char('Goblin', 1), char('Goblin', 1)]

    expect(builder.build(lost, { monsters, players })?.sides).toEqual([
      '2 characters of 1 HD',
      '1 character of 2 HD, 2 attacks',
      '1 character of 1 HD, 2 attacks',
      'vs',
      '3 monsters of 1 HD',
      '1 monster of 4 HD, 2 attacks',
    ])
  })

  it('leaves out the die when both sides roll the same usual one', () => {
    const players = [char('Fighter', 1, 'd8', Dice.d6)]
    const monsters = [char('Goblin', 1, 'd6', Dice.d6)]

    expect(builder.build(lost, { monsters, players })?.sides).toEqual([
      '1 character of 1 HD',
      'vs',
      '1 monster of 1 HD',
    ])
  })

  it('names an unusual die on both sides', () => {
    const players = [char('Magic User', 1, 'd4', Dice.d4), char('Magic User', 1, 'd4', Dice.d4)]
    const monsters = [char('Kobold', 1, 'd4', Dice.d4)]

    expect(builder.build(lost, { monsters, players })?.sides).toEqual([
      '2 characters of 1d4 HD',
      'vs',
      '1 monster of 1d4 HD',
    ])
  })

  it('names the dice of both sides when the sides roll different dice', () => {
    const monsters = [char('Goblin', 1, 'd6', Dice.d6)]

    expect(builder.build(lost, { monsters, players: [char('Fighter', 1)] })?.sides).toEqual([
      '1 character of 1d8 HD',
      'vs',
      '1 monster of 1d6 HD',
    ])
  })

  it('names the dice of both sides when the dice of one side differ', () => {
    const players = [char('Fighter', 1), char('Thief', 1, 'd6', Dice.d6), char('Cleric', 1)]

    expect(builder.build(lost, { monsters: [char('Orc', 1)], players })?.sides).toEqual([
      '2 characters of 1d8 HD',
      '1 character of 1d6 HD',
      'vs',
      '1 monster of 1d8 HD',
    ])
  })

  it('shortens a side of many groups to fit the scroll', () => {
    const monsters = [1, 2, 3, 4, 5, 6, 6, 6].map((hd) => char('Undead', hd))

    expect(builder.build(lost, { monsters, players: party })?.sides).toEqual([
      '4 characters of 1 HD',
      'vs',
      '1 monster of 1 HD',
      '1 monster of 2 HD',
      '1 monster of 3 HD',
      '…and 5 more',
    ])
  })

  it('returns null when no battle completed', () => {
    expect(builder.build(createStats(), context)).toBeNull()
  })

  it('returns null when every battle is a draw', () => {
    expect(builder.build({ ...createStats(), completed: 2, draws: 2, roundsTotal: 2000 }, context)).toBeNull()
  })
})
