import type { BattleSimulationConfig } from '../../types'
import { ConfigParser } from '../config/ConfigParser'
import type { IConfigParser, ParseResult } from '../config/IConfigParser'
import { messages } from '../messages/MessageService'
import type { ByteTransform, IShareLinkCodec } from './IShareLinkCodec'

// The config of a shared battle in the URL hash: "#s=" + base64url of the exported JSON, compressed with deflate-raw
export class ShareLinkCodec implements IShareLinkCodec {
  private static readonly PREFIX: string = '#s='
  private static readonly BASE64URL: RegExp = /^[A-Za-z0-9_-]+$/
  // bytes per String.fromCharCode call, below the argument limit of the engines
  private static readonly CHUNK: number = 0x8000
  // the largest config in the link, compressed and not: a few hundred bytes make gigabytes of deflated zeros.
  // The largest valid config takes about 150 KB
  static readonly MAX_BYTES: number = 512 * 1024

  constructor(
    private readonly parser: IConfigParser = new ConfigParser(),
    private readonly compress: ByteTransform = ShareLinkCodec.deflate,
    private readonly decompress: ByteTransform = ShareLinkCodec.inflate,
  ) {}

  async encode(config: BattleSimulationConfig): Promise<string> {
    const bytes = await this.compress(new TextEncoder().encode(JSON.stringify(config)))

    return ShareLinkCodec.PREFIX + ShareLinkCodec.toBase64Url(bytes)
  }

  async decode(hash: string): Promise<ParseResult | null> {
    if (!hash.startsWith(ShareLinkCodec.PREFIX)) {
      return null
    }

    let json: string
    try {
      const compressed = ShareLinkCodec.fromBase64Url(hash.slice(ShareLinkCodec.PREFIX.length))
      const bytes = compressed.length > ShareLinkCodec.MAX_BYTES ? null : await this.decompress(compressed)
      if (bytes === null || bytes.length > ShareLinkCodec.MAX_BYTES) {
        return { errors: [messages.t('share.errors.tooLarge')], ok: false }
      }
      json = new TextDecoder('utf-8', { fatal: true }).decode(bytes)
    } catch (err) {
      const key = err instanceof RangeError ? 'share.errors.tooLarge' : 'share.errors.damaged'

      return { errors: [messages.t(key)], ok: false }
    }

    return this.parser.parse(json)
  }

  private static toBase64Url(bytes: Uint8Array): string {
    let binary = ''
    for (let i = 0; i < bytes.length; i += ShareLinkCodec.CHUNK) {
      binary += String.fromCharCode(...bytes.subarray(i, i + ShareLinkCodec.CHUNK))
    }

    return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
  }

  // throws on characters outside base64url
  private static fromBase64Url(text: string): Uint8Array {
    if (!ShareLinkCodec.BASE64URL.test(text)) {
      throw new Error('not base64url')
    }
    const binary = atob(text.replace(/-/g, '+').replace(/_/g, '/'))

    return Uint8Array.from(binary, (char) => char.charCodeAt(0))
  }

  private static deflate(bytes: Uint8Array): Promise<Uint8Array> {
    return ShareLinkCodec.pipe(bytes, new CompressionStream('deflate-raw'))
  }

  // stops at MAX_BYTES with a RangeError, without inflating the rest
  private static async inflate(bytes: Uint8Array): Promise<Uint8Array> {
    const reader = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader()
    const chunks: Uint8Array[] = []
    let size = 0
    for (let chunk = await reader.read(); !chunk.done; chunk = await reader.read()) {
      size += chunk.value.length
      if (size > ShareLinkCodec.MAX_BYTES) {
        await reader.cancel()
        throw new RangeError('the link inflates beyond the limit')
      }
      chunks.push(chunk.value)
    }

    return new Uint8Array(await new Blob(chunks).arrayBuffer())
  }

  private static async pipe(bytes: Uint8Array, transform: GenericTransformStream): Promise<Uint8Array> {
    const stream = new Blob([bytes]).stream().pipeThrough(transform)

    return new Uint8Array(await new Response(stream).arrayBuffer())
  }
}
