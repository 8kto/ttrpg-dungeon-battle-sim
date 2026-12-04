import type { ScrollSummary } from '../IScrollSummaryBuilder'
import { scrollText } from '../scrollText'

describe('scrollText', () => {
  const summary: ScrollSummary = {
    footer: 'Battle was simulated 4 times on',
    results: ['Players win 50.0% · Monsters 25.0%', 'Survivors 75.0%'],
    risk: 'The party falls in about 1 battle of 4',
    sides: ['4 characters of 1 HD', 'vs', '1 monster of 4 HD, 2 attacks'],
    site: 'dungeon-battle.ivlev.blog',
    verdict: 'Hard-won victory',
  }

  it('writes the scroll as text, a paragraph per part', () => {
    expect(scrollText(summary)).toBe(
      [
        'Hard-won victory',
        'The party falls in about 1 battle of 4',
        '',
        'Players win 50.0% · Monsters 25.0%',
        'Survivors 75.0%',
        '',
        '4 characters of 1 HD',
        'vs',
        '1 monster of 4 HD, 2 attacks',
        '',
        'Battle was simulated 4 times on dungeon-battle.ivlev.blog',
      ].join('\n'),
    )
  })

  it('leaves out a missing risk', () => {
    expect(
      scrollText({ ...summary, risk: null })
        .split('\n')
        .slice(0, 2),
    ).toEqual(['Hard-won victory', ''])
  })
})
