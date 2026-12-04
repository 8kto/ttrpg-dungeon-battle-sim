/**
 * @jest-environment node
 */
// the codec needs no DOM, and jsdom lacks TextEncoder and TextDecoder
import { deflateRawSync, inflateRawSync } from 'zlib'

import type { BattleSimulationConfig } from '../../../types'
import { DEFAULT_SAVES } from '../../attacks/types'
import { ConfigParser } from '../../config/ConfigParser'
import { ShareLinkCodec } from '../ShareLinkCodec'

describe('ShareLinkCodec', () => {
  // jsdom has no CompressionStream: Node's zlib writes the same deflate-raw format
  const codec = new ShareLinkCodec(
    new ConfigParser(),
    async (bytes) => new Uint8Array(deflateRawSync(bytes)),
    async (bytes) => new Uint8Array(inflateRawSync(bytes)),
  )
  const char = { armorClass: 13, damage: 'd6', hitDice: [2, 8], name: 'Goblin', saves: DEFAULT_SAVES, toHit: 1 }
  const config = {
    battleCount: 100,
    biasMonsters: 0,
    biasPlayers: 5,
    initiative: 'Fixed',
    maxAttacks: 0,
    monsters: [char],
    players: [{ ...char, name: 'Hero' }],
    rounding: 'Up',
    strategy: 'Average',
    targeting: 'Focus',
  } as unknown as BattleSimulationConfig
  const damaged = { errors: ['the link is damaged or incomplete'], ok: false }
  const hashOf = (text: string): string =>
    `#s=${deflateRawSync(Buffer.from(text)).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')}`

  it('round-trips a config', async () => {
    expect(await codec.decode(await codec.encode(config))).toEqual({ config, ok: true })
  })

  it('keeps non-ASCII names', async () => {
    const named = { ...config, players: [{ ...char, name: 'Гоблин 🧌' }] } as unknown as BattleSimulationConfig
    const result = await codec.decode(await codec.encode(named))

    expect(result?.ok && result.config.players[0].name).toBe('Гоблин 🧌')
  })

  it('encodes URL-safe', async () => {
    // a long config, so the payload holds every base64 character class
    const big = { ...config, players: Array(40).fill({ ...char, name: 'Hero ⚔️' }) } as BattleSimulationConfig

    expect(await codec.encode(big)).toMatch(/^#s=[A-Za-z0-9_-]+$/)
  })

  it.each(['', '#', '#foo=1', '#s'])('ignores the hash "%s" that is not a share link', async (hash) => {
    expect(await codec.decode(hash)).toBeNull()
  })

  it.each(['#s=', '#s=***', '#s=abc'])('reports the damaged link "%s"', async (hash) => {
    expect(await codec.decode(hash)).toEqual(damaged)
  })

  it('reports a link cut in half', async () => {
    const hash = await codec.encode(config)

    expect(await codec.decode(hash.slice(0, hash.length / 2))).toEqual(damaged)
  })

  it('reports a payload that is not text', async () => {
    const bytes = deflateRawSync(Buffer.from([0xff, 0xfe, 0xfd]))
    const hash = `#s=${bytes.toString('base64url')}`

    expect(await codec.decode(hash)).toEqual(damaged)
  })

  it('reports an invalid config with the parser errors', async () => {
    expect(await codec.decode(hashOf('{"players": 1}'))).toEqual({
      errors: ['"players" must be a list of characters', '"monsters" must be a list of characters'],
      ok: false,
    })
  })
})
