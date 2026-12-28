import { Dice } from 'ttrpg-lib-dice'

import { messages } from '../services/messages/MessageService'
import type { ICharacter } from '../services/types'
import { percent } from '../utils/number'
import { AttackDescriber } from './AttackDescriber'
import type { IAttackDescriber } from './IAttackDescriber'
import type { IScrollSummaryBuilder, ScrollContext, ScrollSummary } from './IScrollSummaryBuilder'
import type { BattleStats } from './stats'
import { getVerdict } from './verdict'

// The same numbers as the log summary, worded for the shared image, with the sides that fought
export class ScrollSummaryBuilder implements IScrollSummaryBuilder {
  // lines of a side; a side of more groups ends with "…and N more". Both sides at most fit the scroll at its smallest
  // letters (ScrollRenderer), with room for a wrapped line
  private static readonly MAX_SIDE_LINES: number = 4
  // hit dice the scroll doesn't name when every character of both sides has the same one: "1 HD", not "1d8 HD"
  private static readonly USUAL_DICE: readonly Dice[] = [Dice.d6, Dice.d8]

  constructor(private readonly attackDescriber: IAttackDescriber = new AttackDescriber()) {}

  build(stats: BattleStats, context: ScrollContext): ScrollSummary | null {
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
      sides: this.sides(context),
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

  private sides({ monsters, players }: ScrollContext): string[] {
    const showDie = ScrollSummaryBuilder.showsDie([...players, ...monsters])

    return [
      ...this.side(players, 'characters', showDie),
      messages.t('share.vs'),
      ...this.side(monsters, 'monsters', showDie),
    ]
  }

  // the die is named on both sides, unless all of them roll the same usual one
  private static showsDie(characters: ICharacter[]): boolean {
    const dice = new Set(characters.map(({ hitDice }) => hitDice[1]))
    const [die] = dice

    return dice.size > 1 || !ScrollSummaryBuilder.USUAL_DICE.includes(die)
  }

  // "4 characters of 1 HD": a line per group of the same hit dice and attacks with their effects, in the order the characters come
  private side(characters: ICharacter[], kind: 'characters' | 'monsters', showDie: boolean): string[] {
    const groups = new Map<string, number>()
    characters.forEach((character) => {
      const stats = this.stats(character, showDie)
      groups.set(stats, (groups.get(stats) ?? 0) + 1)
    })

    const lines = Array.from(groups, ([stats, count]) =>
      messages.t('share.group', { side: this.count(kind, count), stats }),
    )
    if (lines.length <= ScrollSummaryBuilder.MAX_SIDE_LINES) {
      return lines
    }
    const shown = ScrollSummaryBuilder.MAX_SIDE_LINES - 1
    const hidden = Array.from(groups.values())
      .slice(shown)
      .reduce((sum, count) => sum + count, 0)

    return [...lines.slice(0, shown), messages.t('share.more', { count: hidden })]
  }

  private count(kind: 'characters' | 'monsters', count: number): string {
    if (kind === 'characters') {
      return count === 1 ? messages.t('share.characters.one') : messages.t('share.characters.many', { count })
    }

    return count === 1 ? messages.t('share.monsters.one') : messages.t('share.monsters.many', { count })
  }

  // "4 HD, 2 attacks or Fire Breath (save for half)"; a single attack without effects is not mentioned
  private stats({ damage, hitDice: [count, die] }: ICharacter, showDie: boolean): string {
    const attacks = this.attackDescriber.describe(damage)
    const hd = showDie ? messages.t('share.hitDiceWithDie', { count, die }) : messages.t('share.hitDice', { count })

    return attacks === null ? hd : messages.t('share.hitDiceAndAttacks', { attacks, hd })
  }
}
