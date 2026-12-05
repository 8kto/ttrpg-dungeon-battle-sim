import type { ScrollView, ShareNavigator, ShareTarget } from '../IShareModal'
import { ShareModal } from '../ShareModal'

const MARKUP = `
  <dialog id="share-modal">
    <button data-close-modal>✕</button>
    <img data-share-image alt="" />
    <button data-share-names aria-pressed="false">Use names</button>
    <button data-share-native hidden>Share</button>
    <button data-share-download>Download PNG</button>
    <button data-share-text>Copy as text</button>
    <button data-share-copy>Copy link</button>
    <p data-share-error hidden></p>
  </dialog>`

describe('ShareModal', () => {
  let dialog: HTMLDialogElement
  let nav: { canShare: jest.Mock; clipboard: { writeText: jest.Mock }; share: jest.Mock }
  let urls: { createObjectURL: jest.Mock; revokeObjectURL: jest.Mock }
  let draw: jest.Mock<Promise<ScrollView>, [boolean]>
  let target: ShareTarget
  const views: Record<'named' | 'counted', ScrollView> = {
    counted: { png: new Blob(['counted'], { type: 'image/png' }), text: '4 characters of 1 HD' },
    named: { png: new Blob(['named'], { type: 'image/png' }), text: 'Fighter, Cleric (1 HD)' },
  }
  const find = <T extends HTMLElement>(selector: string): T => dialog.querySelector(selector) as T
  const errorText = (): string | null => {
    const error = find('[data-share-error]')

    return error.hidden ? null : error.textContent
  }
  const image = (): string => find<HTMLImageElement>('[data-share-image]').getAttribute('src') ?? ''
  const create = (navigator: ShareNavigator = nav as unknown as ShareNavigator): ShareModal =>
    new ShareModal(dialog, navigator, urls)
  // lets the promise callbacks of a click run
  const flush = async (): Promise<void> => {
    for (let i = 0; i < 5; i++) {
      await Promise.resolve()
    }
  }

  beforeEach(() => {
    document.body.innerHTML = MARKUP
    dialog = document.getElementById('share-modal') as HTMLDialogElement
    // jsdom does not implement the dialog API
    dialog.showModal = jest.fn(() => dialog.setAttribute('open', ''))
    dialog.close = jest.fn(() => dialog.removeAttribute('open'))
    // nor scrolling
    Element.prototype.scrollIntoView = jest.fn()
    let n = 0
    urls = { createObjectURL: jest.fn(() => `blob:${++n}`), revokeObjectURL: jest.fn() }
    nav = {
      canShare: jest.fn(() => true),
      clipboard: { writeText: jest.fn(async () => {}) },
      share: jest.fn(async () => {}),
    }
    draw = jest.fn(async (useNames: boolean) => (useNames ? views.named : views.counted))
    target = { draw, title: 'Dungeon battle: Victory', url: 'https://example.test/#s=abc' }
  })

  afterEach(() => {
    jest.restoreAllMocks()
    jest.useRealTimers()
  })

  it('shows the scroll without names and opens the dialog', async () => {
    await create().open(target)

    expect(draw).toHaveBeenCalledWith(false)
    expect(urls.createObjectURL).toHaveBeenCalledWith(views.counted.png)
    expect(image()).toBe('blob:1')
    expect(find('[data-share-names]').getAttribute('aria-pressed')).toBe('false')
    expect(dialog.showModal).toHaveBeenCalled()
  })

  it('frees the previous image on the next open', async () => {
    const modal = create()

    await modal.open(target)
    await modal.open(target)

    expect(urls.revokeObjectURL).toHaveBeenCalledWith('blob:1')
    expect(image()).toBe('blob:2')
  })

  it('redraws the scroll with names and back', async () => {
    await create().open(target)
    const names = find<HTMLButtonElement>('[data-share-names]')

    names.click()
    await flush()
    expect(draw).toHaveBeenLastCalledWith(true)
    expect(urls.createObjectURL).toHaveBeenLastCalledWith(views.named.png)
    expect(image()).toBe('blob:2')
    expect(urls.revokeObjectURL).toHaveBeenCalledWith('blob:1')
    expect(names.getAttribute('aria-pressed')).toBe('true')

    names.click()
    await flush()
    expect(draw).toHaveBeenLastCalledWith(false)
    expect(names.getAttribute('aria-pressed')).toBe('false')
  })

  it('opens without names again after they were used', async () => {
    const modal = create()
    await modal.open(target)
    find('[data-share-names]').click()
    await flush()

    await modal.open(target)

    expect(draw).toHaveBeenLastCalledWith(false)
    expect(find('[data-share-names]').getAttribute('aria-pressed')).toBe('false')
  })

  it('drops names that come after the next battle was opened', async () => {
    const modal = create()
    await modal.open(target)
    let named = (_view: ScrollView): void => {}
    draw.mockImplementationOnce(() => new Promise<ScrollView>((resolve) => (named = resolve)))
    const names = find<HTMLButtonElement>('[data-share-names]')
    names.click()
    await flush()

    const next: ShareTarget = {
      ...target,
      draw: jest.fn(async () => views.counted),
      url: 'https://example.test/#s=next',
    }
    await modal.open(next)
    named(views.named)
    await flush()

    expect(urls.createObjectURL).toHaveBeenLastCalledWith(views.counted.png)
    expect(names.getAttribute('aria-pressed')).toBe('false')
    expect(names.disabled).toBe(false)
    find('[data-share-text]').click()
    await flush()
    expect(nav.clipboard.writeText).toHaveBeenLastCalledWith(views.counted.text)
  })

  it('keeps the scroll and reports when it cannot be redrawn', async () => {
    const error = jest.spyOn(console, 'error').mockImplementation(() => {})
    await create().open(target)
    draw.mockRejectedValueOnce(new Error('no fonts'))
    const names = find<HTMLButtonElement>('[data-share-names]')

    names.click()
    await flush()

    expect(error).toHaveBeenCalled()
    expect(errorText()).toBe('Could not draw the scroll: no fonts')
    expect(image()).toBe('blob:1')
    expect(names.getAttribute('aria-pressed')).toBe('false')
    expect(names.disabled).toBe(false)
  })

  it('downloads the shown scroll', async () => {
    const click = jest.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      expect(this.download).toBe('dungeon-battle.png')
      expect(this.href).toBe('blob:2')
    })
    await create().open(target)
    find('[data-share-names]').click()
    await flush()

    find('[data-share-download]').click()

    expect(click).toHaveBeenCalledTimes(1)
  })

  it('copies the text of the shown scroll', async () => {
    await create().open(target)
    find('[data-share-text]').click()
    await flush()
    expect(nav.clipboard.writeText).toHaveBeenLastCalledWith('4 characters of 1 HD')

    find('[data-share-names]').click()
    await flush()
    find('[data-share-text]').click()
    await flush()
    expect(nav.clipboard.writeText).toHaveBeenLastCalledWith('Fighter, Cleric (1 HD)')
  })

  it('copies the link', async () => {
    await create().open(target)

    find('[data-share-copy]').click()
    await flush()

    expect(nav.clipboard.writeText).toHaveBeenCalledWith(target.url)
  })

  it('reports a failed copy and keeps the label of its button', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {})
    nav.clipboard.writeText.mockRejectedValue(new Error('not allowed'))
    await create().open(target)
    const link = find('[data-share-copy]')

    link.click()
    await flush()

    expect(errorText()).toBe('Could not copy: not allowed')
    expect(find('[data-share-error]').scrollIntoView).toHaveBeenCalled()
    expect(link.textContent).toBe('Copy link')
  })

  it('clears the error on the next action and on the next open', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {})
    nav.clipboard.writeText.mockRejectedValueOnce(new Error('not allowed'))
    const modal = create()
    await modal.open(target)
    const link = find('[data-share-copy]')

    link.click()
    await flush()
    expect(errorText()).toBe('Could not copy: not allowed')
    link.click()
    await flush()
    expect(errorText()).toBeNull()

    nav.clipboard.writeText.mockRejectedValueOnce(new Error('not allowed'))
    link.click()
    await flush()
    await modal.open(target)
    expect(errorText()).toBeNull()
  })

  it('confirms a copy on its button for a while', async () => {
    await create().open(target)
    jest.useFakeTimers()
    const text = find('[data-share-text]')
    const link = find('[data-share-copy]')

    text.click()
    await flush()

    expect(text.textContent).toBe('Copied!')
    expect(link.textContent).toBe('Copy link')
    jest.advanceTimersByTime(2000)
    expect(text.textContent).toBe('Copy as text')
  })

  it('shows Share when files can be shared', async () => {
    await create().open(target)

    expect(find('[data-share-native]').hidden).toBe(false)
    expect(nav.canShare).toHaveBeenCalledWith({ files: [expect.any(File)] })
  })

  it('hides Share when files cannot be shared', async () => {
    nav.canShare.mockReturnValue(false)
    await create().open(target)

    expect(find('[data-share-native]').hidden).toBe(true)
  })

  it('hides Share in browsers without the share API', async () => {
    const { clipboard } = nav
    await create({ clipboard } as unknown as ShareNavigator).open(target)

    expect(find('[data-share-native]').hidden).toBe(true)
  })

  it('shares the shown scroll and the link', async () => {
    await create().open(target)
    find('[data-share-names]').click()
    await flush()

    find('[data-share-native]').click()
    await flush()

    const data = nav.share.mock.calls[0][0]
    expect(data).toEqual({ files: [expect.any(File)], title: target.title, url: target.url })
    expect(data.files[0].name).toBe('dungeon-battle.png')
    expect(data.files[0].type).toBe('image/png')
    expect(data.files[0].size).toBe(views.named.png.size) // the named scroll, as shown
  })

  it('ignores a cancelled share', async () => {
    const error = jest.spyOn(console, 'error').mockImplementation(() => {})
    nav.share.mockRejectedValue(new DOMException('', 'AbortError'))
    await create().open(target)

    find('[data-share-native]').click()
    await flush()

    expect(error).not.toHaveBeenCalled()
    expect(errorText()).toBeNull()
  })

  it('reports a failed share', async () => {
    const error = jest.spyOn(console, 'error').mockImplementation(() => {})
    nav.share.mockRejectedValue(new Error('denied'))
    await create().open(target)

    find('[data-share-native]').click()
    await flush()

    expect(error).toHaveBeenCalled()
    expect(errorText()).toBe('Could not share the scroll: denied')
  })
})
