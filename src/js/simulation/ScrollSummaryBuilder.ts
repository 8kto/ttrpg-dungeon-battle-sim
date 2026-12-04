import { messages } from '../services/messages/MessageService'
import { percent } from '../utils/number'
import type { IScrollSummaryBuilder, ScrollContext, ScrollSummary } from './IScrollSummaryBuilder'
import type { BattleStats } from './stats'
import { getVerdict } from './verdict'

// The same numbers as the log summary, worded for the shared image
export class ScrollSummaryBuilder implements IScrollSummaryBuilder {
  build(stats: BattleStats, context: ScrollContext): ScrollSummary | null {
    const verdict = getVerdict(stats)
    if (verdict === null) {
      return null
    }

    return {
      results: this.results(stats, context.playersCount),
      risk: verdict.riskOneIn === null ? null : messages.t('share.risk', { battles: verdict.riskOneIn }),
      setup: this.setup(stats.completed, context),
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

  private setup(completed: number, { monstersCount, playersCount, runs, strategyLabel }: ScrollContext): string[] {
    const players =
      playersCount === 1 ? messages.t('share.players.one') : messages.t('share.players.many', { count: playersCount })
    const monsters =
      monstersCount === 1
        ? messages.t('share.monsters.one')
        : messages.t('share.monsters.many', { count: monstersCount })

    return [
      messages.t('share.sides', { monsters, players }),
      completed === runs
        ? messages.t('share.battles', { completed, strategy: strategyLabel })
        : messages.t('share.battlesOf', { completed, runs, strategy: strategyLabel }),
    ]
  }
}
