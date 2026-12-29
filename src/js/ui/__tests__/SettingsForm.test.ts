import { Initiative, Rounding, Strategy, Targeting } from '../../services/types'
import { SettingsForm } from '../SettingsForm'

describe('SettingsForm', () => {
  let form: SettingsForm

  const el = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T
  const changeStrategy = (value: string): void => {
    el<HTMLSelectElement>('strategy-select').value = value
    el('strategy-select').dispatchEvent(new Event('change'))
  }

  beforeEach(() => {
    document.body.innerHTML = `
      <input id="battle-count" value="1000" />
      <select id="strategy-select">
        <option value="Max">Maximum</option>
        <option value="Average">Average</option>
        <option value="Random" selected>Random</option>
      </select>
      <select id="rounding-select">
        <option value="Up" selected>Up</option>
        <option value="Down">Down</option>
      </select>
      <select id="targeting-select">
        <option value="Random" selected>Random</option>
        <option value="Focus">Focus</option>
      </select>
      <select id="initiative-select">
        <option value="Random" selected>Random</option>
        <option value="Fixed">Fixed</option>
      </select>
      <input id="bias-players" value="5" />
      <input id="bias-monsters" value="0" />
      <input id="max-attacks" value="5" />
      <input id="logs-checkbox" type="checkbox" checked />`
    form = new SettingsForm()
  })

  it('reads settings', () => {
    expect(form.read()).toEqual({
      battleCount: 1000,
      biasMonsters: 0,
      biasPlayers: 5,
      initiative: Initiative.Random,
      logsEnabled: true,
      maxAttacksPerTarget: 5,
      rounding: Rounding.Up,
      strategy: Strategy.Random,
      targeting: Targeting.Random,
    })
  })

  it('reads at least 1 battle', () => {
    el<HTMLInputElement>('battle-count').value = ''
    expect(form.read().battleCount).toBe(1)
  })

  // the exported or shared config must replay the battles the run had
  it.each(['', '0', '-3'])('exports the battles run for the battle count "%s"', (value) => {
    el<HTMLInputElement>('battle-count').value = value
    expect(form.toConfig().battleCount).toBe(1)
  })

  it('enables rounding for the Average strategy only', () => {
    expect(el<HTMLSelectElement>('rounding-select').disabled).toBe(true)
    expect(form.strategyLabel).toBe('Random, targeting Random, initiative Random')

    changeStrategy('Average')
    expect(el<HTMLSelectElement>('rounding-select').disabled).toBe(false)
    expect(form.strategyLabel).toBe('Average (rounding Up), targeting Random, initiative Random')
  })

  it('keeps fractional and empty bias and attack limit for the validator', () => {
    el<HTMLInputElement>('bias-players').value = '2.5'
    el<HTMLInputElement>('bias-monsters').value = ''
    el<HTMLInputElement>('max-attacks').value = '1.5'

    const { biasMonsters, biasPlayers, maxAttacksPerTarget } = form.read()
    expect(biasPlayers).toBe(2.5)
    expect(biasMonsters).toBeNaN()
    expect(maxAttacksPerTarget).toBe(1.5)
  })

  it('round-trips config, including zero values', () => {
    form.applyConfig({
      battleCount: 50,
      biasMonsters: 0,
      biasPlayers: 0,
      initiative: 'Fixed',
      maxAttacks: 0,
      rounding: 'Down',
      strategy: 'Average',
      targeting: 'Focus',
    })

    expect(form.toConfig()).toEqual({
      battleCount: 50,
      biasMonsters: 0,
      biasPlayers: 0,
      initiative: 'Fixed',
      maxAttacks: 0,
      rounding: 'Down',
      strategy: 'Average',
      targeting: 'Focus',
    })
    expect(form.read().targeting).toBe(Targeting.Focus)
    expect(form.read().initiative).toBe(Initiative.Fixed)
    expect(el<HTMLSelectElement>('rounding-select').disabled).toBe(false)
  })

  it('applies numbers given as numeric strings', () => {
    form.applyConfig({ battleCount: '20', biasPlayers: '10' } as unknown as Parameters<typeof form.applyConfig>[0])

    expect(form.toConfig()).toMatchObject({ battleCount: 20, biasPlayers: 10 })
  })

  it.each<[string, unknown]>([
    ['NaN', NaN],
    ['Infinity', Infinity],
    ['an unsafe integer', 2 ** 60],
    ['a fraction', 2.5],
    ['zero', 0],
    ['a negative number', -3],
    ['a non-numeric string', '1e3x'],
    ['an object', { valueOf: (): number => 5 }],
  ])('keeps the battle count for %s', (_, battleCount) => {
    form.applyConfig({ battleCount } as unknown as Parameters<typeof form.applyConfig>[0])

    expect(form.toConfig().battleCount).toBe(1000)
  })

  it.each<[string, unknown]>([
    ['NaN', NaN],
    ['Infinity', Infinity],
    ['null', null],
    ['an empty string', ''],
    ['a boolean', true],
    ['markup', '<img src=x onerror=alert(1)>'],
  ])('keeps the bias and attack limit for %s', (_, value) => {
    form.applyConfig({ biasMonsters: value, biasPlayers: value, maxAttacks: value } as unknown as Parameters<
      typeof form.applyConfig
    >[0])

    expect(form.toConfig()).toMatchObject({ biasMonsters: 0, biasPlayers: 5, maxAttacks: 5 })
  })

  it('passes fractional and out-of-range bias and attack limit on to the validator', () => {
    form.applyConfig({ biasMonsters: 150, biasPlayers: 2.5, maxAttacks: -1 })

    const { biasMonsters, biasPlayers, maxAttacksPerTarget } = form.read()
    expect([biasPlayers, biasMonsters, maxAttacksPerTarget]).toEqual([2.5, 150, -1])
  })

  it('keeps current values for fields missing in config', () => {
    form.applyConfig({ strategy: 'Max' })
    expect(form.toConfig()).toEqual({
      battleCount: 1000,
      biasMonsters: 0,
      biasPlayers: 5,
      initiative: 'Random',
      maxAttacks: 5,
      rounding: 'Up',
      strategy: 'Max',
      targeting: 'Random',
    })
  })
})
