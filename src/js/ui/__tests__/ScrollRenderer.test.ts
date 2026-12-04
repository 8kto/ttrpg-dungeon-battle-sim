import type { ScrollSummary } from '../../simulation/IScrollSummaryBuilder'
import { ScrollRenderer } from '../ScrollRenderer'

type FillText = { text: string; x: number; y: number; size: number }

type FakeContext = {
  drawImage: jest.Mock
  fillText: jest.Mock
  shadowBlur: number
  shadowColor: string
  shadowOffsetX: number
  translate: jest.Mock
}

type Fake = { canvas: HTMLCanvasElement; ctx: FakeContext; texts: FillText[] }

// records what is drawn; every character is half the font size wide
const fakeCanvas = (blob: Blob | null = new Blob(['png'], { type: 'image/png' })): Fake => {
  const texts: FillText[] = []
  const state = { font: '10px serif' }
  const ctx = {
    beginPath: jest.fn(),
    drawImage: jest.fn(),
    fillStyle: '',
    fillText: jest.fn((text: string, x: number, y: number) => texts.push({ size: sizeOf(state.font), text, x, y })),
    get font(): string {
      return state.font
    },
    set font(font: string) {
      state.font = font
    },
    lineTo: jest.fn(),
    lineWidth: 1,
    measureText: jest.fn((text: string) => ({ width: text.length * sizeOf(state.font) * 0.5 })),
    moveTo: jest.fn(),
    shadowBlur: 0,
    shadowColor: '',
    shadowOffsetX: 0,
    stroke: jest.fn(),
    strokeStyle: '',
    textAlign: 'start',
    textBaseline: 'alphabetic',
    translate: jest.fn(),
  }
  const canvas = {
    getContext: jest.fn(() => ctx),
    height: 0,
    toBlob: jest.fn((callback: (b: Blob | null) => void) => callback(blob)),
    width: 0,
  } as unknown as HTMLCanvasElement

  return { canvas, ctx, texts }
}
const sizeOf = (font: string): number => Number(/(\d+(?:\.\d+)?)px/.exec(font)![1])

const summary: ScrollSummary = {
  results: ['Players win 50.0% · Monsters 25.0%', 'Draws 25.0%', 'Survivors 75.0%'],
  risk: 'The party falls in about 1 battle of 4',
  setup: ['4 players vs 3 monsters', '4 battles · Random'],
  site: 'dungeon-battle.ivlev.blog',
  verdict: 'Hard-won victory',
}

describe('ScrollRenderer', () => {
  const image = { tag: 'engraving' } as unknown as CanvasImageSource
  const setup = ({
    blob = new Blob(['png'], { type: 'image/png' }),
    loadFonts = async (): Promise<void> => {},
  }: { blob?: Blob | null; loadFonts?: () => Promise<void> } = {}): Fake & { renderer: ScrollRenderer } => {
    const fake = fakeCanvas(blob)
    const renderer = new ScrollRenderer(
      async () => image,
      loadFonts,
      () => fake.canvas,
    )

    return { ...fake, renderer }
  }

  it('draws the engraving, then every text of the summary', async () => {
    const { ctx, renderer, texts } = setup()

    await renderer.render(summary)

    expect(ctx.drawImage).toHaveBeenCalledWith(image, 0, 0)
    expect(ctx.drawImage.mock.invocationCallOrder[0]).toBeLessThan(ctx.fillText.mock.invocationCallOrder[0])
    expect(texts.map(({ text }) => text)).toEqual([
      'Hard-won victory',
      'The party falls in about 1 battle of 4',
      ...summary.results,
      ...summary.setup,
      'dungeon-battle.ivlev.blog',
    ])
  })

  it('blurs the ink: draws it off the canvas and only its blurred shadow on the scroll', async () => {
    const { canvas, ctx, renderer } = setup()

    await renderer.render(summary)

    expect(ctx.translate).toHaveBeenCalledWith(-canvas.width, 0)
    expect(ctx.translate.mock.invocationCallOrder[0]).toBeGreaterThan(ctx.drawImage.mock.invocationCallOrder[0])
    expect(ctx.translate.mock.invocationCallOrder[0]).toBeLessThan(ctx.fillText.mock.invocationCallOrder[0])
    expect(ctx.shadowOffsetX).toBe(canvas.width)
    expect(ctx.shadowColor).toBe('#2b2118')
    expect(ctx.shadowBlur).toBe(1)
  })

  it('skips a missing risk', async () => {
    const { renderer, texts } = setup()

    await renderer.render({ ...summary, risk: null })

    expect(texts.map(({ text }) => text)).not.toContain(null)
    expect(texts).toHaveLength(7)
  })

  it('draws the verdict larger than the rest', async () => {
    const { renderer, texts } = setup()

    await renderer.render(summary)

    const [verdict, ...rest] = texts
    rest.forEach(({ size }) => expect(size).toBeLessThan(verdict.size))
  })

  it('waits for the fonts before drawing', async () => {
    let fontsLoaded = (): void => {}
    const { ctx, renderer } = setup({ loadFonts: () => new Promise<void>((resolve) => (fontsLoaded = resolve)) })

    const rendering = renderer.render(summary)
    await Promise.resolve()
    expect(ctx.drawImage).not.toHaveBeenCalled()

    fontsLoaded()
    await rendering
    expect(ctx.drawImage).toHaveBeenCalled()
  })

  it('keeps the text inside the scroll', async () => {
    const { renderer, texts } = setup()
    const long = `1000 battles · ${'Average (rounding Up), targeting Focus, initiative Fixed '.repeat(2)}`.trim()

    await renderer.render({ ...summary, setup: [summary.setup[0], long] })

    const { bottom, left, right, top } = ScrollRenderer.TEXT_BOX
    texts.forEach(({ size, text, x, y }) => {
      const half = (text.length * size * 0.5) / 2
      expect(x - half).toBeGreaterThanOrEqual(left)
      expect(x + half).toBeLessThanOrEqual(right)
      expect(y).toBeGreaterThan(top)
      expect(y).toBeLessThanOrEqual(bottom)
    })
    expect(texts.length).toBeGreaterThan(8) // the long line is wrapped
  })

  it('shrinks a verdict too wide for the scroll', async () => {
    const short = setup()
    const long = setup()

    await short.renderer.render({ ...summary, verdict: 'Victory' })
    await long.renderer.render({ ...summary, verdict: 'A very long verdict that hardly fits' })

    expect(long.texts[0].size).toBeLessThan(short.texts[0].size)
  })

  it('resolves with the PNG blob', async () => {
    const blob = new Blob(['png'], { type: 'image/png' })
    const { canvas, renderer } = setup({ blob })

    await expect(renderer.render(summary)).resolves.toBe(blob)
    expect(canvas.toBlob).toHaveBeenCalledWith(expect.any(Function), 'image/png')
  })

  it('rejects when the canvas yields no image', async () => {
    const { renderer } = setup({ blob: null })

    await expect(renderer.render(summary)).rejects.toThrow()
  })

  it('loads the engraving and the fonts once', async () => {
    const loadImage = jest.fn(async () => image)
    const loadFonts = jest.fn(async (): Promise<void> => {})
    const renderer = new ScrollRenderer(loadImage, loadFonts, () => fakeCanvas().canvas)

    await renderer.render(summary)
    await renderer.render(summary)

    expect(loadImage).toHaveBeenCalledTimes(1)
    expect(loadFonts).toHaveBeenCalledTimes(1)
  })
})
