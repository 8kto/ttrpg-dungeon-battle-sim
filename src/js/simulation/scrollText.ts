import type { ScrollSummary } from './IScrollSummaryBuilder'

// The scroll as plain text to paste in a chat: the parts of the image as paragraphs, the footer with the site
export const scrollText = ({ footer, results, risk, sides, site, verdict }: ScrollSummary): string =>
  [risk === null ? [verdict] : [verdict, risk], results, sides, [`${footer} ${site}`]]
    .map((lines) => lines.join('\n'))
    .join('\n\n')
