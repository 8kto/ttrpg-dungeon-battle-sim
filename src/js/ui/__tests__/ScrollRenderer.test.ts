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
  footer: 'Battle was simulated 4 times on',
  results: ['Players win 50.0% · Monsters 25.0%', 'Draws 25.0%', 'Survivors 75.0%'],
  risk: 'The party falls in about 1 battle of 4',
  sides: ['4 players (1HD) vs 1 monster (4HD, 2 attacks)'],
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

    expect(ctx.drawImage).toHaveBeenCalledWith(image, 0, 0, 893, 1290)
    expect(ctx.drawImage.mock.invocationCallOrder[0]).toBeLessThan(ctx.fillText.mock.invocationCallOrder[0])
    expect(texts.map(({ text }) => text)).toEqual([
      'Hard-won victory',
      'The party falls in about 1 battle of 4',
      ...summary.results,
      ...summary.sides,
      'Battle was simulated 4 times on',
      'dungeon-battle.ivlev.blog',
    ])
  })

  // a CDN may serve phones a smaller copy of the engraving; the text box is laid out on the full size
  it('stretches the engraving over the whole canvas, whatever its natural size', async () => {
    const { canvas, ctx, renderer } = setup()

    await renderer.render(summary)

    expect(ctx.drawImage).toHaveBeenCalledWith(image, 0, 0, canvas.width, canvas.height)
    expect([canvas.width, canvas.height]).toEqual([893, 1290])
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
    // the most lines ScrollSummaryBuilder gives, one of them wrapped
    const side = (name: string, first: string): string[] => [
      first,
      ...[3, 4].map((n) => `${name} the Unreasonably Long-Named ${n} (12HD, 3 attacks)`),
      '…and 5 more',
    ]
    const players = side('Player', 'Player the Unreasonably Long-Named 1 (12HD, 3 attacks)')
    const monsters = side(
      'Monster',
      'Monster the Unreasonably Long-Named 1, Monster the Unreasonably Long-Named 2 (12HD, 3 attacks)',
    )

    await renderer.render({ ...summary, sides: [...players, 'vs', ...monsters] })

    const { bottom, left, right, top } = ScrollRenderer.TEXT_BOX
    texts.forEach(({ size, text, x, y }) => {
      const half = (text.length * size * 0.5) / 2
      expect(x - half).toBeGreaterThanOrEqual(left)
      expect(x + half).toBeLessThanOrEqual(right)
      expect(y).toBeGreaterThan(top)
      expect(y).toBeLessThanOrEqual(bottom)
    })
    const [footer] = texts.slice(-2)
    texts.slice(0, -2).forEach(({ y }) => expect(y).toBeLessThan(footer.y - footer.size))
    // nothing is cut: shrunk or wrapped, every character is on the scroll
    const written = texts.map(({ text }) => text).join(' ')
    expect(written).toContain('Monster the Unreasonably Long-Named 2 (12HD, 3 attacks)')
    expect(written).toContain('Player the Unreasonably Long-Named 4 (12HD, 3 attacks)')
    expect(written).toContain('Monster the Unreasonably Long-Named 4 (12HD, 3 attacks)')
    expect(written).toContain('…and 5 more vs')
    expect(texts[texts.length - 3].text).toBe('…and 5 more')
  })

  it('cuts a text too long even for the smallest letters above the footer', async () => {
    const { renderer, texts } = setup()
    const side = Array.from({ length: 12 }, (_, i) => `Goblin ${i + 1}, Hobgoblin ${i + 1}, Bugbear ${i + 1} (1 HD)`)

    await renderer.render({ ...summary, sides: [...side, 'vs', ...side] })

    const [footer] = texts.slice(-2)
    const body = texts.slice(0, -2)
    body.forEach(({ size, y }) => expect(y + size * 0.35).toBeLessThan(footer.y - footer.size))
    expect(body[body.length - 1].text).toBe('…')
    expect(body.map(({ text }) => text)).toContain('Goblin 1, Hobgoblin 1, Bugbear 1 (1 HD)')
  })

  it('starts the text right below the top of the scroll', async () => {
    const { renderer, texts } = setup()

    await renderer.render(summary)

    const [verdict] = texts
    expect(verdict.y - verdict.size).toBeCloseTo(ScrollRenderer.TEXT_BOX.top, 0)
  })

  it('writes the footer right above the site, at the bottom', async () => {
    const { renderer, texts } = setup()

    await renderer.render(summary)

    const [footer, site] = texts.slice(-2)
    expect(footer.text).toBe('Battle was simulated 4 times on')
    expect(site.y).toBe(ScrollRenderer.TEXT_BOX.bottom)
    expect(footer.y).toBeLessThan(site.y)
    expect(footer.y).toBeGreaterThan(texts[texts.length - 3].y)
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
