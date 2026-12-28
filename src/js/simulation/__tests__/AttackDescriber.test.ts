import type { IDamageParser } from '../../services/attacks/IDamageParser'
import type { Attack } from '../../services/attacks/types'
import { AttackDescriber } from '../AttackDescriber'

describe('AttackDescriber', () => {
  const describer = new AttackDescriber()

  it.each([
    ['d6', null],
    ['d6 <Sword>', null],
    ['d6 | d8', null],
    ['d8, d8', '2 attacks'],
    ['d6, d6, 2d8 | 3d8<Breath>', '3 attacks or 1 attack'],
  ])('counts the attacks of %s without effects', (damage, expected) => {
    expect(describer.describe(damage)).toBe(expected)
  })

  it.each([
    ['d6<Sword>[Poison, save_or_die]', 'Sword (save or die)'],
    ['d4<Fire Breath>[Breath, save_for_half(2d6)]', 'Fire Breath (save for half)'],
    ['d4<Gaze>[Paralyze, petrified]', 'Gaze (petrification)'],
    ['d6<Bite>[Poison, d6]', 'Bite (extra damage)'],
    ['d10<Fire>[damage_each_round(d4, 3)]', 'Fire (damage each round)'],
    ['d6<Bomb>[Paralyze, save_for_half(d4), targets(4)]', 'Bomb (save for half)'],
    ['d6<Cloud>[Poison, save_or_die, targets]', 'Cloud (save or die)'],
    ['d6<Sting>[Poison(-2), paralyzed(d4), damage_each_round(1)]', 'Sting (paralysis, damage each round)'],
  ])('names the effects of the named attack %s', (damage, expected) => {
    expect(describer.describe(damage)).toBe(expected)
  })

  it.each([
    ['d6[Paralyze(+2), paralyzed(d4)]', '1 attack with paralysis'],
    ['d6[paralyzed]', '1 attack with paralysis'],
    ['d4[Breath, save_for_half(2d6), targets]', '1 attack with save for half'],
    ['d6[Breath, save_for_half(d6), d4, petrified]', '1 attack with save for half, extra damage and petrification'],
    ['d6[paralyzed], d6[paralyzed]', '2 attacks with paralysis'],
  ])('tells the unnamed effects of %s', (damage, expected) => {
    expect(describer.describe(damage)).toBe(expected)
  })

  it.each([
    ['d4, d4 | d10<Fire>[damage_each_round(d4, 3)]', '2 attacks or Fire (damage each round)'],
    ['d4, d4 | 2d6[Breath, save_for_half(2d6), targets]', '2 attacks or 1 with save for half'],
    ['d8 | 2d6[Breath, save_for_half(2d6)]', '1 attack or 1 with save for half'],
    ['2d6[Breath, save_for_half(2d6)] | d8, d8', '2 attacks or 1 with save for half'],
    ['d6<Claw>, d6<Claw>, d8<Bite>[Poison, save_or_die]', '2 attacks or Bite (save or die)'],
    ['d6, d8[Poison, save_or_die]', '1 attack or 1 with save or die'],
    ['d6<Bite>[Poison, save_or_die], d6<Bite>[Poison, save_or_die]', 'Bite (save or die)'],
    ['d6, d8[paralyzed], d8<Bite>[Poison, save_or_die]', '1 attack or 1 with paralysis or Bite (save or die)'],
    ['d6<Bite>[Poison, save_or_die], d6[paralyzed]', 'Bite (save or die) or 1 with paralysis'],
  ])('joins the kinds of attacks of %s', (damage, expected) => {
    expect(describer.describe(damage)).toBe(expected)
  })

  it('tells the attacks without effects first, then the effects in the order they are written', () => {
    expect(describer.describe('d6 | d6<Bite>[Poison, save_or_die] | d6, d6, d6')).toBe(
      '1 attack or 3 attacks or Bite (save or die)',
    )
  })

  it('mentions the kinds told the same way once', () => {
    expect(describer.describe('d6<Bite>[Poison, save_or_die] | 2d6<Bite>[Poison(+1), save_or_die] | d8, d8')).toBe(
      '2 attacks or Bite (save or die)',
    )
  })

  it('leaves out an effect that only sets the targets', () => {
    expect(describer.describe('d6<Fireball>[Magic, targets(4)], d6')).toBe('2 attacks')
  })

  it('uses the given parser', () => {
    const attack: Attack = { damage: 'd6', effect: null, name: null, source: 'd6' }
    const parser = { parseDamage: jest.fn().mockReturnValue([[attack, attack]]) } as unknown as IDamageParser

    expect(new AttackDescriber(parser).describe('anything')).toBe('2 attacks')
    expect(parser.parseDamage).toHaveBeenCalledWith('anything')
  })
})
