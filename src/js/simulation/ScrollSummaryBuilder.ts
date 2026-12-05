import { DamageParser } from '../services/attacks/DamageParser'
import type { IDamageParser } from '../services/attacks/IDamageParser'
import { messages } from '../services/messages/MessageService'
import type { ICharacter } from '../services/types'
import { percent } from '../utils/number'
import type { IScrollSummaryBuilder, ScrollContext, ScrollSummary } from './IScrollSummaryBuilder'
import type { BattleStats } from './stats'
import { getVerdict } from './verdict'

// The same numbers as the log summary, worded for the shared image, with the sides that fought
export class ScrollSummaryBuilder implements IScrollSummaryBuilder {
  // lines of a side; a side of more groups ends with "…and N more". Both sides at most fit the scroll at its smallest
  // letters (ScrollRenderer), with room for a wrapped line
  private static readonly MAX_SIDE_LINES: number = 4
  // names of a group; a larger group is counted, as without names
  private static readonly MAX_NAMES: number = 3
  // letters of the names of a group, joined; longer names are counted, so a named line fits on one line at the
  // smallest letters and the sides keep within MAX_SIDE_LINES
  private static readonly MAX_NAMES_LENGTH: number = 48

  constructor(private readonly parser: IDamageParser = new DamageParser()) {}

  build(stats: BattleStats, context: ScrollContext, useNames: boolean = false): ScrollSummary | null {
    const verdict = getVerdict(stats)
    if (verdict === null) {
      return null
    }

    return {
      footer:
        stats.completed === 1
          ? messages.t('share.simulatedOnce')
          : messages.t('share.simulated', { count: stats.completed }),
      results: this.results(stats, context.players.length),
      risk: verdict.riskOneIn === null ? null : messages.t('share.risk', { battles: verdict.riskOneIn }),
      sides: this.sides(context, useNames),
      site: messages.t('share.site'),
      verdict: messages.t(`stats.verdicts.${verdict.label}`),
    }
  }

  private results(
    { completed, draws, survivingPlayers, winsMonsters, winsPlayers }: BattleStats,
    playersCount: number,
  ): string[] {
    const lines = [
      messages.t('share.winRate', {
        monsters: percent(winsMonsters, completed),
        players: percent(winsPlayers, completed),
      }),
    ]
    if (draws > 0) {
      lines.push(messages.t('share.draws', { percent: percent(draws, completed) }))
    }
    if (winsPlayers > 0) {
      lines.push(messages.t('share.survivors', { percent: percent(survivingPlayers, winsPlayers * playersCount) }))
    }

    return lines
  }

  private sides({ monsters, players }: ScrollContext, useNames: boolean): string[] {
    return [
      ...this.side(players, useNames, 'characters'),
      messages.t('share.vs'),
      ...this.side(monsters, useNames, 'monsters'),
    ]
  }

  // "4 characters of 1 HD" or "Fighter, Cleric (1 HD)": a line per group, in the order the characters come. A group
  // of more than MAX_NAMES, with names longer than MAX_NAMES_LENGTH or with a nameless character, is counted even
  // with names
  private side(characters: ICharacter[], useNames: boolean, kind: 'characters' | 'monsters'): string[] {
    const groups = new Map<string, string[]>()
    characters.forEach((character) => {
      const stats = this.stats(character)
      groups.set(stats, [...(groups.get(stats) ?? []), character.name])
    })

    const lines = Array.from(groups, ([stats, names]) => {
      const joined = names.join(', ')

      return useNames && ScrollSummaryBuilder.canName(names, joined)
        ? messages.t('share.namedGroup', { names: joined, stats })
        : messages.t('share.group', { side: this.count(kind, names.length), stats })
    })
    if (lines.length <= ScrollSummaryBuilder.MAX_SIDE_LINES) {
      return lines
    }
    const shown = ScrollSummaryBuilder.MAX_SIDE_LINES - 1
    const hidden = Array.from(groups.values())
      .slice(shown)
      .reduce((sum, names) => sum + names.length, 0)

    return [...lines.slice(0, shown), messages.t('share.more', { count: hidden })]
  }

  private static canName(names: string[], joined: string): boolean {
    return (
      names.length <= ScrollSummaryBuilder.MAX_NAMES &&
      joined.length <= ScrollSummaryBuilder.MAX_NAMES_LENGTH &&
      names.every((name) => name.trim() !== '')
    )
  }

  private count(kind: 'characters' | 'monsters', count: number): string {
    if (kind === 'characters') {
      return count === 1 ? messages.t('share.characters.one') : messages.t('share.characters.many', { count })
    }

    return count === 1 ? messages.t('share.monsters.one') : messages.t('share.monsters.many', { count })
  }

  // "4 HD, 2 attacks"; a single attack is not mentioned
  private stats({ damage, hitDice }: ICharacter): string {
    const attacks = Math.max(...this.parser.parseDamage(damage).map((option) => option.length))
    const hd = messages.t('share.hitDice', { count: hitDice[0] })

    return attacks > 1 ? messages.t('share.hitDiceAndAttacks', { attacks, hd }) : hd
  }
}
