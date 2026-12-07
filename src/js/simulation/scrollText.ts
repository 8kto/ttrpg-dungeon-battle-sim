import { messages } from '../services/messages/MessageService'
import type { ScrollSummary } from './IScrollSummaryBuilder'

// The scroll as plain text to paste in a chat: the parts of the image as paragraphs, the footer with the site and the
// link to rerun the battle
export const scrollText = ({ footer, results, risk, sides, site, verdict }: ScrollSummary, url: string): string =>
  [
    risk === null ? [verdict] : [verdict, risk],
    results,
    sides,
    [`${footer} ${site}`, messages.t('share.rerun', { url })],
  ]
    .map((lines) => lines.join('\n'))
    .join('\n\n')
