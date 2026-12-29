import { deepFreeze } from '../../utils/object'
import { messages } from '../messages/MessageService'
import type { DiceGroup, FormulaTokens, IDamageFormula } from './IDamageFormula'

// The one place that knows the formula format the strategies support: dice and numbers joined by "+" and "-",
// e.g. "d6", "2d6", "3d10+2", "d6 + d10 - 1" or "5"; a die has at least one side and is rolled at least once,
// "0d6" and "d0" are not formulas. The sizes are limited, so that a formula from a shared link can't hang the page:
// at most MAX_DICE dice of one kind and sign, MAX_SIDES sides and numbers up to MAX_NUMBER
export class DamageFormula implements IDamageFormula {
  private static readonly FORMULA_RE: RegExp =
    /^(?:(?:[1-9]\d*)?d[1-9]\d*|\d+)(?:\s*[+-]\s*(?:(?:[1-9]\d*)?d[1-9]\d*|\d+))*$/i
  // matched against the formula without spaces: with "\s*" it backtracks for seconds on a long run of spaces
  private static readonly TERM_RE: RegExp = /([+-]?)(?:(\d*)d(\d+)|(\d+))/gi
  private static readonly SPACES_RE: RegExp = /\s+/g
  static readonly MAX_DICE: number = 100
  static readonly MAX_SIDES: number = 1000
  static readonly MAX_NUMBER: number = 1000

  // formulas are parsed on every attack, but there are only a few distinct ones per simulation;
  // the limit keeps formulas typed in the UI from piling up
  private static readonly CACHE_LIMIT: number = 200
  private static readonly cache: Map<string, Readonly<FormulaTokens>> = new Map()

  // the tokens are shared by every user of a formula, so frozen with their dice
  private static readonly EMPTY: Readonly<FormulaTokens> = deepFreeze({ dice: [], mod: 0 })

  parse(formula: string): Readonly<FormulaTokens> {
    const cached = DamageFormula.cache.get(formula)
    if (cached) {
      return cached
    }

    const tokens = deepFreeze(DamageFormula.tokenize(formula))
    if (DamageFormula.cache.size >= DamageFormula.CACHE_LIMIT) {
      DamageFormula.cache.clear()
    }
    DamageFormula.cache.set(formula, tokens)

    return tokens
  }

  format({ dice, mod }: FormulaTokens): string {
    const terms = dice
      .filter(({ count }) => count !== 0)
      .map(({ count, sides }) => `${count < 0 ? '-' : ''}${Math.abs(count) === 1 ? '' : Math.abs(count)}d${sides}`)
    // a zero is dropped next to dice, but alone it is the formula "0"
    if (mod !== 0 || terms.length === 0) {
      terms.push(String(mod))
    }
    // the formula can't start with "-": "-d4+3" is written "3-d4", and "-1" or "-d4" can't be written at all
    const first = terms.findIndex((term) => !term.startsWith('-'))
    if (first === -1) {
      return ''
    }

    return [terms[first], ...terms.filter((_, i) => i !== first)]
      .map((term, i) => (i === 0 || term.startsWith('-') ? term : `+${term}`))
      .join('')
  }

  max(formula: string): number {
    const { dice, mod } = this.parse(formula)

    return dice.reduce((sum, { count, sides }) => sum + (count > 0 ? count * sides : count), mod)
  }

  addDie(formula: string, sides: number): string {
    const { dice, mod } = this.parseOrEmpty(formula)
    const same = dice.findIndex((group) => group.count > 0 && group.sides === sides)

    return this.format({
      dice:
        same === -1
          ? [...dice, { count: 1, sides }]
          : dice.map((group, i) => (i === same ? { ...group, count: group.count + 1 } : group)),
      mod,
    })
  }

  addConstant(formula: string, delta: number): string {
    const current = this.parseOrEmpty(formula)

    return this.format({ ...current, mod: current.mod + delta })
  }

  // a formula typed by hand may be invalid or empty, clicks then start over
  private parseOrEmpty(formula: string): Readonly<FormulaTokens> {
    try {
      return this.parse(formula)
    } catch {
      return DamageFormula.EMPTY
    }
  }

  // dice of the same type and sign are added up: "d6+d6" is "2d6"
  private static tokenize(formula: string): FormulaTokens {
    const text = formula.trim()
    if (!DamageFormula.FORMULA_RE.test(text)) {
      throw new Error(`Invalid damage formula: "${formula}"`)
    }

    const dice: DiceGroup[] = []
    let mod = 0
    for (const [, sign, count, sides, number] of text
      .replace(DamageFormula.SPACES_RE, '')
      .matchAll(DamageFormula.TERM_RE)) {
      const factor = sign === '-' ? -1 : 1
      if (number) {
        const value = parseInt(number, 10)
        DamageFormula.checkSize(formula, value <= DamageFormula.MAX_NUMBER)
        mod += factor * value
        continue
      }

      const group = { count: factor * (count ? parseInt(count, 10) : 1), sides: parseInt(sides, 10) }
      const same = dice.find((g) => g.sides === group.sides && Math.sign(g.count) === Math.sign(group.count))
      if (same) {
        same.count += group.count
      } else {
        dice.push(group)
      }
      const { count: total } = same ?? group
      DamageFormula.checkSize(
        formula,
        group.sides <= DamageFormula.MAX_SIDES && Math.abs(total) <= DamageFormula.MAX_DICE,
      )
    }

    return { dice, mod }
  }

  // a RangeError, so the validator tells a formula too big from a formula written wrong
  private static checkSize(formula: string, fits: boolean): void {
    if (!fits) {
      throw new RangeError(
        messages.t('damage.errors.formulaTooBig', {
          dice: DamageFormula.MAX_DICE,
          formula,
          number: DamageFormula.MAX_NUMBER,
          sides: DamageFormula.MAX_SIDES,
        }),
      )
    }
  }
}
