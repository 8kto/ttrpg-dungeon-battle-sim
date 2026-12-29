import { DamageParser } from '../attacks/DamageParser'
import type { IDamageParser } from '../attacks/IDamageParser'
import type { AttackOption } from '../attacks/types'
import { messages } from '../messages/MessageService'
import type { ICombatStrategy } from '../strategies/ICombatStrategy'
import type { DamageCheck, IDamageValidator } from './IDamageValidator'
import { DEFAULT_LIMITS } from './limits'

// Checks the syntax of the damage field and that the strategy can evaluate every formula in it
export class DamageValidator implements IDamageValidator {
  constructor(
    private readonly strategy: ICombatStrategy,
    private readonly damageParser: IDamageParser = new DamageParser(),
    private readonly maxLength: number = DEFAULT_LIMITS.damageLength,
  ) {}

  validate(damage: string): string[] {
    return this.check(damage).errors
  }

  check(damage: string): DamageCheck {
    if (damage.trim() === '') {
      return { errors: [messages.t('damage.errors.noFormula')], options: [] }
    }
    if ([...damage].length > this.maxLength) {
      return { errors: [messages.t('damage.errors.tooLong', { max: this.maxLength })], options: [] }
    }

    let options: AttackOption[]
    try {
      options = this.damageParser.parseDamage(damage)
    } catch (err) {
      return { errors: [(err as Error).message], options: [] }
    }

    const errors = options
      .flat()
      .flatMap((attack) => this.damageParser.getFormulasOf(attack))
      .map((formula) => this.checkFormula(formula))
      .filter((error): error is string => error !== null)

    return { errors, options }
  }

  // the strategies parse formulas with DamageFormula, so an invalid one throws: a RangeError when it is too big
  private checkFormula(formula: string): string | null {
    try {
      this.strategy.calculateDamage(formula)

      return null
    } catch (err) {
      return err instanceof RangeError ? err.message : messages.t('damage.errors.invalidFormula', { formula })
    }
  }
}
