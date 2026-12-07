import type { ShareNavigator, ShareTarget } from '../IShareModal'
import { ShareModal } from '../ShareModal'

const MARKUP = `
  <dialog id="share-modal">
    <button data-close-modal>✕</button>
    <img data-share-image alt="" />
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
  const target: ShareTarget = {
    png: new Blob(['scroll'], { type: 'image/png' }),
    text: '4 characters of 1 HD',
    title: 'Dungeon battle: Victory',
    url: 'https://example.test/#s=abc',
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
  })

  afterEach(() => {
    jest.restoreAllMocks()
    jest.useRealTimers()
  })

  it('shows the scroll and opens the dialog', () => {
    create().open(target)

    expect(urls.createObjectURL).toHaveBeenCalledWith(target.png)
    expect(image()).toBe('blob:1')
    expect(dialog.showModal).toHaveBeenCalled()
  })

  it('frees the previous image on the next open', () => {
    const modal = create()

    modal.open(target)
    modal.open(target)

    expect(urls.revokeObjectURL).toHaveBeenCalledWith('blob:1')
    expect(image()).toBe('blob:2')
  })

  it('downloads the scroll', () => {
    const click = jest.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      expect(this.download).toBe('dungeon-battle.png')
      expect(this.href).toBe('blob:1')
    })
    create().open(target)

    find('[data-share-download]').click()

    expect(click).toHaveBeenCalledTimes(1)
  })

  it('copies the text of the scroll', async () => {
    create().open(target)

    find('[data-share-text]').click()
    await flush()

    expect(nav.clipboard.writeText).toHaveBeenCalledWith('4 characters of 1 HD')
  })

  it('copies the link', async () => {
    create().open(target)

    find('[data-share-copy]').click()
    await flush()

    expect(nav.clipboard.writeText).toHaveBeenCalledWith(target.url)
  })

  it('reports a failed copy and keeps the label of its button', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {})
    nav.clipboard.writeText.mockRejectedValue(new Error('not allowed'))
    create().open(target)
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
    modal.open(target)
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
    modal.open(target)
    expect(errorText()).toBeNull()
  })

  it('ignores a copy that ends after the modal was opened for other results', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {})
    const pending: Array<{ resolve: () => void; reject: (err: Error) => void }> = []
    nav.clipboard.writeText.mockImplementation(
      () => new Promise<void>((resolve, reject) => pending.push({ reject, resolve })),
    )
    const modal = create()
    modal.open(target)
    const text = find('[data-share-text]')
    const link = find('[data-share-copy]')

    text.click()
    link.click()
    modal.open({ ...target, url: 'https://example.test/#s=next' })
    pending[0].resolve()
    pending[1].reject(new Error('not allowed'))
    await flush()

    expect(text.textContent).toBe('Copy as text')
    expect(errorText()).toBeNull()
  })

  it('ignores a share that fails after the modal was opened for other results', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {})
    let reject: (err: Error) => void = () => {}
    nav.share.mockImplementation(() => new Promise<void>((_, rejectShare) => (reject = rejectShare)))
    const modal = create()
    modal.open(target)

    find('[data-share-native]').click()
    modal.open({ ...target, url: 'https://example.test/#s=next' })
    reject(new Error('denied'))
    await flush()

    expect(errorText()).toBeNull()
  })

  it('confirms a copy on its button for a while', async () => {
    create().open(target)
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

  it('shows Share when files can be shared', () => {
    create().open(target)

    expect(find('[data-share-native]').hidden).toBe(false)
    expect(nav.canShare).toHaveBeenCalledWith({ files: [expect.any(File)] })
  })

  it('hides Share when files cannot be shared', () => {
    nav.canShare.mockReturnValue(false)
    create().open(target)

    expect(find('[data-share-native]').hidden).toBe(true)
  })

  it('hides Share in browsers without the share API', () => {
    const { clipboard } = nav
    create({ clipboard } as unknown as ShareNavigator).open(target)

    expect(find('[data-share-native]').hidden).toBe(true)
  })

  it('shares the scroll and the link', async () => {
    create().open(target)

    find('[data-share-native]').click()
    await flush()

    const data = nav.share.mock.calls[0][0]
    expect(data).toEqual({ files: [expect.any(File)], title: target.title, url: target.url })
    expect(data.files[0].name).toBe('dungeon-battle.png')
    expect(data.files[0].type).toBe('image/png')
    expect(data.files[0].size).toBe(target.png.size)
  })

  it('ignores a cancelled share', async () => {
    const error = jest.spyOn(console, 'error').mockImplementation(() => {})
    nav.share.mockRejectedValue(new DOMException('', 'AbortError'))
    create().open(target)

    find('[data-share-native]').click()
    await flush()

    expect(error).not.toHaveBeenCalled()
    expect(errorText()).toBeNull()
  })

  it('reports a failed share', async () => {
    const error = jest.spyOn(console, 'error').mockImplementation(() => {})
    nav.share.mockRejectedValue(new Error('denied'))
    create().open(target)

    find('[data-share-native]').click()
    await flush()

    expect(error).toHaveBeenCalled()
    expect(errorText()).toBe('Could not share the scroll: denied')
  })
})
