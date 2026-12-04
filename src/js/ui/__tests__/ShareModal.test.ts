import type { ShareNavigator, ShareTarget } from '../IShareModal'
import { ShareModal } from '../ShareModal'

const MARKUP = `
  <dialog id="share-modal">
    <button data-close-modal>✕</button>
    <img data-share-image alt="" />
    <button data-share-native hidden>Share</button>
    <button data-share-download>Download PNG</button>
    <button data-share-copy>Copy link</button>
  </dialog>`

describe('ShareModal', () => {
  let dialog: HTMLDialogElement
  let nav: { canShare: jest.Mock; clipboard: { writeText: jest.Mock }; share: jest.Mock }
  let urls: { createObjectURL: jest.Mock; revokeObjectURL: jest.Mock }
  const png = new Blob(['png'], { type: 'image/png' })
  const target: ShareTarget = { png, title: 'Dungeon battle: Victory', url: 'https://example.test/#s=abc' }
  const find = <T extends HTMLElement>(selector: string): T => dialog.querySelector(selector) as T
  const create = (navigator: ShareNavigator = nav as unknown as ShareNavigator): ShareModal =>
    new ShareModal(dialog, navigator, urls)
  // lets the promise callbacks of a click run
  const flush = async (): Promise<void> => {
    await Promise.resolve()
    await Promise.resolve()
  }

  beforeEach(() => {
    document.body.innerHTML = MARKUP
    dialog = document.getElementById('share-modal') as HTMLDialogElement
    // jsdom does not implement the dialog API
    dialog.showModal = jest.fn(() => dialog.setAttribute('open', ''))
    dialog.close = jest.fn(() => dialog.removeAttribute('open'))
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

  it('shows the PNG and opens the dialog', () => {
    create().open(target)

    expect(urls.createObjectURL).toHaveBeenCalledWith(png)
    expect(find<HTMLImageElement>('[data-share-image]').src).toBe('blob:1')
    expect(dialog.showModal).toHaveBeenCalled()
  })

  it('frees the previous image on the next open', () => {
    const modal = create()

    modal.open(target)
    modal.open(target)

    expect(urls.revokeObjectURL).toHaveBeenCalledWith('blob:1')
    expect(find<HTMLImageElement>('[data-share-image]').src).toBe('blob:2')
  })

  it('downloads the PNG', () => {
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

  it('copies the link and confirms it for a while', async () => {
    jest.useFakeTimers()
    create().open(target)
    const copy = find('[data-share-copy]')

    copy.click()
    await flush()

    expect(nav.clipboard.writeText).toHaveBeenCalledWith(target.url)
    expect(copy.textContent).toBe('Copied!')
    jest.advanceTimersByTime(2000)
    expect(copy.textContent).toBe('Copy link')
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

  it('shares the file and the link', async () => {
    create().open(target)

    find('[data-share-native]').click()
    await flush()

    const data = nav.share.mock.calls[0][0]
    expect(data).toEqual({ files: [expect.any(File)], title: target.title, url: target.url })
    expect(data.files[0].name).toBe('dungeon-battle.png')
    expect(data.files[0].type).toBe('image/png')
  })

  it('ignores a cancelled share', async () => {
    const error = jest.spyOn(console, 'error').mockImplementation(() => {})
    nav.share.mockRejectedValue(new DOMException('', 'AbortError'))
    create().open(target)

    find('[data-share-native]').click()
    await flush()

    expect(error).not.toHaveBeenCalled()
  })

  it('logs a failed share', async () => {
    const error = jest.spyOn(console, 'error').mockImplementation(() => {})
    nav.share.mockRejectedValue(new Error('denied'))
    create().open(target)

    find('[data-share-native]').click()
    await flush()

    expect(error).toHaveBeenCalled()
  })
})
