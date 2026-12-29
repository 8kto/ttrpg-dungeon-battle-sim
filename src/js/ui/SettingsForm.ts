import { messages } from '../services/messages/MessageService'
import { Initiative, Rounding, Strategy, Targeting } from '../services/types'
import type { BattleSimulationConfig, SimulationSettings } from '../types'
import { byId } from '../utils/dom'
import { parseNumber, toFiniteNumber } from '../utils/number'

type GlobalConfig = Omit<BattleSimulationConfig, 'monsters' | 'players'>

// Global simulation settings: battle count, strategy, rounding, targeting, initiative, bias, attack limit, logs
export class SettingsForm {
  private readonly battleCount: HTMLInputElement = byId('battle-count')
  private readonly strategySelect: HTMLSelectElement = byId('strategy-select')
  private readonly roundingSelect: HTMLSelectElement = byId('rounding-select')
  private readonly targetingSelect: HTMLSelectElement = byId('targeting-select')
  private readonly initiativeSelect: HTMLSelectElement = byId('initiative-select')
  private readonly biasPlayersInput: HTMLInputElement = byId('bias-players')
  private readonly biasMonstersInput: HTMLInputElement = byId('bias-monsters')
  private readonly maxAttacksInput: HTMLInputElement = byId('max-attacks')
  private readonly logsCheckbox: HTMLInputElement = byId('logs-checkbox')

  constructor() {
    this.strategySelect.addEventListener('change', () => this.syncRoundingState())
    this.syncRoundingState()
  }

  read(): SimulationSettings {
    return {
      battleCount: this.readBattleCount(),
      biasMonsters: parseNumber(this.biasMonstersInput.value),
      biasPlayers: parseNumber(this.biasPlayersInput.value),
      initiative: Initiative[this.initiativeSelect.value as keyof typeof Initiative],
      logsEnabled: this.logsCheckbox.checked,
      maxAttacksPerTarget: parseNumber(this.maxAttacksInput.value),
      rounding: Rounding[this.roundingSelect.value as keyof typeof Rounding],
      strategy: Strategy[this.strategySelect.value as keyof typeof Strategy],
      targeting: Targeting[this.targetingSelect.value as keyof typeof Targeting],
    }
  }

  // e.g. "Average (rounding Up), targeting Focus, initiative Fixed"
  get strategyLabel(): string {
    const params = {
      initiative: this.initiativeSelect.value,
      strategy: this.strategySelect.value,
      targeting: this.targetingSelect.value,
    }

    return this.roundingSelect.disabled
      ? messages.t('ui.strategyLabel', params)
      : messages.t('ui.strategyLabelWithRounding', { ...params, rounding: this.roundingSelect.value })
  }

  toConfig(): GlobalConfig {
    return {
      battleCount: this.readBattleCount(),
      biasMonsters: parseInt(this.biasMonstersInput.value, 10),
      biasPlayers: parseInt(this.biasPlayersInput.value, 10),
      initiative: this.initiativeSelect.value,
      maxAttacks: parseInt(this.maxAttacksInput.value, 10),
      rounding: this.roundingSelect.value,
      strategy: this.strategySelect.value,
      targeting: this.targetingSelect.value,
    }
  }

  // at least 1 battle runs; exports and shared links say so too
  private readBattleCount(): number {
    return Math.max(1, parseInt(this.battleCount.value, 10) || 1)
  }

  // the config may come from an import or a shared link: a number that isn't one leaves its field as it is
  applyConfig(config: Partial<GlobalConfig>): void {
    const battleCount = toFiniteNumber(config.battleCount)
    if (battleCount !== null && Number.isSafeInteger(battleCount) && battleCount >= 1) {
      this.battleCount.value = String(battleCount)
    }
    if (config.strategy) {
      this.strategySelect.value = config.strategy
    }
    if (config.rounding) {
      this.roundingSelect.value = config.rounding
    }
    this.syncRoundingState()
    if (config.targeting) {
      this.targetingSelect.value = config.targeting
    }
    if (config.initiative) {
      this.initiativeSelect.value = config.initiative
    }
    // any finite bias and attack limit, 0 included: out-of-range and fractional ones are reported by the validator
    SettingsForm.applyNumber(this.biasPlayersInput, config.biasPlayers)
    SettingsForm.applyNumber(this.biasMonstersInput, config.biasMonsters)
    SettingsForm.applyNumber(this.maxAttacksInput, config.maxAttacks)
  }

  private static applyNumber(input: HTMLInputElement, value: unknown): void {
    const n = toFiniteNumber(value)
    if (n !== null) {
      input.value = String(n)
    }
  }

  // rounding is used by the Average strategy only
  private syncRoundingState(): void {
    this.roundingSelect.disabled = this.read().strategy !== Strategy.Average
  }
}
