import type { ScrollSummary } from '../simulation/IScrollSummaryBuilder'
import type { Measure } from '../utils/textLayout'
import { fitFontSize, wrapText } from '../utils/textLayout'
import type { IScrollRenderer } from './IScrollRenderer'

type Box = { left: number; right: number; top: number; bottom: number }

type Line = { text: string; size: number; family: string }

// a line of text, or a divider between groups of lines
type Row = Line | { divider: number }

// Draws the results on the blank scroll of the engraving (src/images/share-scroll.jpg)
export class ScrollRenderer implements IScrollRenderer {
  // the engraving, in px; the canvas is the same size
  private static readonly WIDTH: number = 893
  private static readonly HEIGHT: number = 1290
  // the blank paper of the scroll, with a margin; the top is just below the roll and the hand on it
  static readonly TEXT_BOX: Readonly<Box> = { bottom: 1175, left: 150, right: 760, top: 690 }

  private static readonly IMAGE_SRC: string = '/images/share-scroll.jpg'
  private static readonly INK: string = '#2b2118'
  // the standard deviation of the ink blur, in px, as in CSS blur()
  private static readonly INK_BLUR: number = 0.5
  private static readonly VERDICT_FONT: string = 'Uncial Antiqua'
  private static readonly BODY_FONT: string = 'EB Garamond'
  private static readonly VERDICT_SIZE: Readonly<{ max: number; min: number }> = { max: 64, min: 36 }
  private static readonly RESULT_SIZE: number = 32
  private static readonly NOTE_SIZE: number = 26
  private static readonly FOOTER_SIZE: number = 22
  private static readonly SITE_SIZE: number = 20
  private static readonly LINE_HEIGHT: number = 1.35
  private static readonly DIVIDER_HEIGHT: number = 36
  private static readonly DIVIDER_WIDTH: number = 220
  // a long text is drawn smaller, down to this share of the sizes above
  private static readonly MIN_SCALE: number = 0.6
  private static readonly SCALE_STEP: number = 0.05
  // ends the text cut at the smallest scale
  private static readonly ELLIPSIS: string = '…'

  private assets: Promise<CanvasImageSource> | null = null

  constructor(
    private readonly loadImage: (src: string) => Promise<CanvasImageSource> = ScrollRenderer.loadImage,
    private readonly loadFonts: () => Promise<void> = ScrollRenderer.loadFonts,
    private readonly createCanvas: () => HTMLCanvasElement = ScrollRenderer.createCanvas,
  ) {}

  async render(summary: ScrollSummary): Promise<Blob> {
    const image = await this.loadAssets()
    const canvas = this.createCanvas()
    canvas.width = ScrollRenderer.WIDTH
    canvas.height = ScrollRenderer.HEIGHT
    const ctx = canvas.getContext('2d')!

    // a CDN may serve phones a smaller copy of the engraving: it is stretched to the size the text box is laid out on
    ctx.drawImage(image, 0, 0, ScrollRenderer.WIDTH, ScrollRenderer.HEIGHT)
    ctx.fillStyle = ScrollRenderer.INK
    ctx.strokeStyle = ScrollRenderer.INK
    ctx.lineWidth = 1.5
    ctx.textAlign = 'center'
    ctx.textBaseline = 'alphabetic'
    ScrollRenderer.blurInk(ctx)
    ScrollRenderer.drawText(ctx, summary)

    return new Promise((resolve, reject) =>
      canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('The canvas gave no image'))), 'image/png'),
    )
  }

  // the image and the fonts are loaded once; a failed load is retried on the next render
  private loadAssets(): Promise<CanvasImageSource> {
    if (this.assets === null) {
      this.assets = Promise.all([this.loadImage(ScrollRenderer.IMAGE_SRC), this.loadFonts()]).then(([image]) => image)
      this.assets.catch(() => (this.assets = null))
    }

    return this.assets
  }

  // a sharp text looks pasted onto the engraving, a slightly blurred one looks printed on it. ctx.filter can't do it:
  // Safari lacks it and Chrome skips a blur under a pixel. A shadow is blurred in every browser, so the ink is drawn
  // off the canvas and only its shadow lands on the scroll
  private static blurInk(ctx: CanvasRenderingContext2D): void {
    ctx.translate(-ScrollRenderer.WIDTH, 0)
    ctx.shadowOffsetX = ScrollRenderer.WIDTH
    ctx.shadowColor = ScrollRenderer.INK
    // shadowBlur is twice the standard deviation
    ctx.shadowBlur = ScrollRenderer.INK_BLUR * 2
  }

  private static drawText(ctx: CanvasRenderingContext2D, summary: ScrollSummary): void {
    const { bottom, left, right, top } = ScrollRenderer.TEXT_BOX
    const center = (left + right) / 2

    // the text starts under the roll of the scroll; the footer and the site sit at the bottom
    const { BODY_FONT, FOOTER_SIZE, LINE_HEIGHT, SITE_SIZE } = ScrollRenderer
    const siteTop = bottom - SITE_SIZE * LINE_HEIGHT
    const footerTop = siteTop - FOOTER_SIZE * LINE_HEIGHT
    const space = footerTop - top
    const rows = ScrollRenderer.fit(ctx, summary, right - left, space)
    let y = top

    rows.forEach((row) => {
      if ('divider' in row) {
        const middle = y + row.divider / 2
        ctx.beginPath()
        ctx.moveTo(center - ScrollRenderer.DIVIDER_WIDTH / 2, middle)
        ctx.lineTo(center + ScrollRenderer.DIVIDER_WIDTH / 2, middle)
        ctx.stroke()
      } else {
        ScrollRenderer.fillLine(ctx, row, center, y + row.size)
      }
      y += ScrollRenderer.rowHeight(row)
    })

    ScrollRenderer.fillLine(ctx, { family: BODY_FONT, size: FOOTER_SIZE, text: summary.footer }, center, siteTop)
    ScrollRenderer.fillLine(ctx, { family: BODY_FONT, size: SITE_SIZE, text: summary.site }, center, bottom)
  }

  // the largest layout that fits the height, or the smallest one cut to the height
  private static fit(ctx: CanvasRenderingContext2D, summary: ScrollSummary, width: number, height: number): Row[] {
    let scale = 1
    let rows = ScrollRenderer.layout(ctx, summary, width, scale)
    while (ScrollRenderer.height(rows) > height && scale > ScrollRenderer.MIN_SCALE) {
      scale -= ScrollRenderer.SCALE_STEP
      rows = ScrollRenderer.layout(ctx, summary, width, scale)
    }

    return ScrollRenderer.cut(rows, height)
  }

  // drops the rows below the height; the last line left becomes "…", so the text doesn't run over the footer
  private static cut(rows: Row[], height: number): Row[] {
    let used = 0
    const overflow = rows.findIndex((row) => (used += ScrollRenderer.rowHeight(row)) > height)
    if (overflow === -1) {
      return rows
    }
    const kept = rows.slice(0, overflow)
    const last = kept.findLastIndex((row) => !('divider' in row))
    if (last === -1) {
      return []
    }

    return [...kept.slice(0, last), { ...(kept[last] as Line), text: ScrollRenderer.ELLIPSIS }]
  }

  private static layout(ctx: CanvasRenderingContext2D, summary: ScrollSummary, width: number, scale: number): Row[] {
    const { BODY_FONT, DIVIDER_HEIGHT, NOTE_SIZE, RESULT_SIZE, VERDICT_FONT, VERDICT_SIZE } = ScrollRenderer
    const verdictMeasure = ScrollRenderer.measure(ctx, VERDICT_FONT)
    const bodyMeasure = ScrollRenderer.measure(ctx, BODY_FONT)
    const lines = (text: string, size: number, family: string, measure: Measure): Line[] =>
      wrapText(text, width, size, measure).map((line) => ({ family, size, text: line }))
    const note = Math.round(NOTE_SIZE * scale)
    const result = Math.round(RESULT_SIZE * scale)
    const divider = { divider: DIVIDER_HEIGHT * scale }
    const verdictSize = fitFontSize(
      summary.verdict,
      width,
      Math.round(VERDICT_SIZE.max * scale),
      Math.round(VERDICT_SIZE.min * scale),
      verdictMeasure,
    )

    return [
      ...lines(summary.verdict, verdictSize, VERDICT_FONT, verdictMeasure),
      ...(summary.risk === null ? [] : lines(summary.risk, note, BODY_FONT, bodyMeasure)),
      divider,
      ...summary.results.flatMap((text) => lines(text, result, BODY_FONT, bodyMeasure)),
      divider,
      ...summary.sides.flatMap((text) => lines(text, note, BODY_FONT, bodyMeasure)),
    ]
  }

  private static measure(ctx: CanvasRenderingContext2D, family: string): Measure {
    return (text, size): number => {
      ctx.font = ScrollRenderer.font(size, family)

      return ctx.measureText(text).width
    }
  }

  private static fillLine(ctx: CanvasRenderingContext2D, { family, size, text }: Line, x: number, y: number): void {
    ctx.font = ScrollRenderer.font(size, family)
    ctx.fillText(text, x, y)
  }

  private static rowHeight(row: Row): number {
    return 'divider' in row ? row.divider : row.size * ScrollRenderer.LINE_HEIGHT
  }

  private static height(rows: Row[]): number {
    return rows.reduce((sum, row) => sum + ScrollRenderer.rowHeight(row), 0)
  }

  private static font(size: number, family: string): string {
    return `${size}px "${family}"`
  }

  private static loadImage(src: string): Promise<CanvasImageSource> {
    return new Promise((resolve, reject) => {
      const image = new Image()
      image.onload = (): void => resolve(image)
      image.onerror = (): void => reject(new Error(`Could not load ${src}`))
      image.src = src
    })
  }

  // the fonts are on the page already, but a browser loads a web font only once some text uses it
  private static async loadFonts(): Promise<void> {
    await Promise.all([
      document.fonts.load(ScrollRenderer.font(ScrollRenderer.VERDICT_SIZE.max, ScrollRenderer.VERDICT_FONT)),
      document.fonts.load(ScrollRenderer.font(ScrollRenderer.RESULT_SIZE, ScrollRenderer.BODY_FONT)),
    ])
  }

  private static createCanvas(): HTMLCanvasElement {
    return document.createElement('canvas')
  }
}
