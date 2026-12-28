import type { BattleSimulationConfig } from '../../types'
import type { ParseResult } from '../config/IConfigParser'

// compression of the link payload, as a function, so tests can replace the browser's CompressionStream
export type ByteTransform = (bytes: Uint8Array) => Promise<Uint8Array>

export interface IShareLinkCodec {
  // the URL hash that holds the config, with the leading "#s="
  encode(config: BattleSimulationConfig): Promise<string>
  // null when the hash is not a share link; otherwise the config parsed as an import
  decode(hash: string): Promise<ParseResult | null>
}
