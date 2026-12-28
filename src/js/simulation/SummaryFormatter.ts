import { messages } from '../services/messages/MessageService'
import { percent } from '../utils/number'
import type { ISummaryFormatter } from './ISummaryFormatter'
import type { BattleStats, SummaryContext } from './stats'
import { getVerdict } from './verdict'

// Averages are over completed battles only
export class SummaryFormatter implements ISummaryFormatter {
  format(stats: BattleStats, context: SummaryContext): string[] {
    const { completed, draws, roundsTotal, survivingPlayers, winsMonsters, winsPlayers } = stats
    if (completed === 0) {
      return [messages.t('stats.noneCompleted')]
    }

    const lines = [
      messages.t('stats.winRate', {
        monsters: percent(winsMonsters, completed),
        players: percent(winsPlayers, completed),
      }),
    ]
    const verdict = getVerdict(stats)
    if (verdict !== null) {
      const label = messages.t(`stats.verdicts.${verdict.label}`)
      lines.push(
        verdict.riskOneIn === null
          ? messages.t('stats.verdict', { verdict: label })
          : messages.t('stats.verdictWithRisk', { battles: verdict.riskOneIn, verdict: label }),
      )
    }
    if (draws > 0) {
      lines.push(messages.t('stats.draws', { percent: percent(draws, completed) }))
    }
    if (winsPlayers > 0) {
      lines.push(
        messages.t('stats.survivors', { percent: percent(survivingPlayers, winsPlayers * context.playersCount) }),
      )
    }
    Object.keys(stats.effects)
      .sort()
      .forEach((label) => {
        const { applied, hasSave, saved } = stats.effects[label]
        lines.push(
          hasSave
            ? messages.t('stats.effectWithSave', { applied, label, saved })
            : messages.t('stats.effect', { applied, label }),
        )
      })
    lines.push(
      messages.t('stats.strategy', { completed, runs: context.runs, strategy: context.strategyLabel }),
      messages.t('stats.avgRounds', { rounds: parseFloat((roundsTotal / completed).toFixed(1)) }),
      messages.t('stats.elapsed', { seconds: (context.elapsedMs / 1000).toFixed(1) }),
    )

    return lines
  }
}
