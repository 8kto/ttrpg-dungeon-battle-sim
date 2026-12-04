import type { ScrollSummary } from '../simulation/IScrollSummaryBuilder'

export interface IScrollRenderer {
  // the results written on the engraved scroll, as a PNG
  render(summary: ScrollSummary): Promise<Blob>
}
