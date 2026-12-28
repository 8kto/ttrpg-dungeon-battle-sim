import { DamageParser } from '../services/attacks/DamageParser'
import type { IDamageParser } from '../services/attacks/IDamageParser'
import type { Attack, AttackOption } from '../services/attacks/types'
import { ModifierKind } from '../services/attacks/types'
import { messages } from '../services/messages/MessageService'
import type { IAttackDescriber } from './IAttackDescriber'

type ShownKind = Exclude<ModifierKind, ModifierKind.Targets>

// a kind of attack the scroll tells apart: the attacks of an option without effects, the attacks of an option with
// the same unnamed effects, or a named attack with effects
type AttackKind =
  | { count: number; type: 'plain' }
  | { count: number; effects: string; type: 'unnamed' }
  | { text: string; type: 'named' }

// Only the effects are named: the save, its bonus, the formulas, the durations and the targets are left out
export class AttackDescriber implements IAttackDescriber {
  constructor(private readonly parser: IDamageParser = new DamageParser()) {}

  describe(damage: string): string | null {
    const options = this.parser.parseDamage(damage).map((option) => AttackDescriber.kinds(option))
    const kinds = AttackDescriber.unique([
      ...options.flatMap((kinds) => kinds.filter(({ type }) => type === 'plain')),
      ...options.flatMap((kinds) => kinds.filter(({ type }) => type !== 'plain')),
    ])
    const [first] = kinds
    if (kinds.length === 1 && first.type === 'plain' && first.count === 1) {
      return null
    }

    return kinds
      .map((kind, i) => AttackDescriber.text(kind, i === 0))
      .reduce((text, kind) => messages.t('share.join.or', { first: text, second: kind }))
  }

  // the attacks without effects first, then the effects in the order they are written
  private static kinds(option: AttackOption): AttackKind[] {
    const plain = option.filter((attack) => AttackDescriber.effects(attack).length === 0).length
    const kinds = new Map<string, AttackKind>()
    option.forEach((attack) => {
      const effects = AttackDescriber.effects(attack)
      if (effects.length === 0) {
        return
      }
      if (attack.name !== null) {
        const text = messages.t('share.namedEffect', {
          effects: AttackDescriber.join(effects, 'share.join.list'),
          name: attack.name,
        })
        kinds.set(text, { text, type: 'named' })

        return
      }
      const text = AttackDescriber.join(effects, 'share.join.and')
      const same = kinds.get(text)
      kinds.set(text, { count: same?.type === 'unnamed' ? same.count + 1 : 1, effects: text, type: 'unnamed' })
    })

    return [...(plain > 0 ? [{ count: plain, type: 'plain' } as const] : []), ...kinds.values()]
  }

  // the effects of the modifiers, each once, in the order they are written
  private static effects({ effect }: Attack): string[] {
    const kinds = (effect?.modifiers ?? [])
      .map(({ kind }) => kind)
      .filter((kind): kind is ShownKind => kind !== ModifierKind.Targets)

    return Array.from(new Set(kinds), (kind) => messages.t(`share.modifiers.${kind}`))
  }

  // kinds told the same way are mentioned once
  private static unique(kinds: AttackKind[]): AttackKind[] {
    const seen = new Set<string>()

    return kinds.filter((kind) => {
      const text = AttackDescriber.text(kind, true)
      if (seen.has(text)) {
        return false
      }
      seen.add(text)

      return true
    })
  }

  // "2 attacks", "Bite (save or die)", "1 attack with paralysis"; after the first kind an unnamed effect says
  // "1 with paralysis", as the attacks are already named before it
  private static text(kind: AttackKind, first: boolean): string {
    switch (kind.type) {
      case 'plain':
        return kind.count === 1
          ? messages.t('share.attacks.one')
          : messages.t('share.attacks.many', { count: kind.count })
      case 'named':
        return kind.text
      case 'unnamed':
        if (!first) {
          return messages.t('share.countWith', { count: kind.count, effects: kind.effects })
        }

        return kind.count === 1
          ? messages.t('share.attacksWith.one', { effects: kind.effects })
          : messages.t('share.attacksWith.many', { count: kind.count, effects: kind.effects })
    }
  }

  // "a, b and c" with "and"; "a, b, c" with "list"
  private static join(items: string[], last: 'share.join.and' | 'share.join.list'): string {
    return items.reduce((text, item, i) =>
      i === items.length - 1
        ? messages.t(last, { first: text, second: item })
        : messages.t('share.join.list', { first: text, second: item }),
    )
  }
}
