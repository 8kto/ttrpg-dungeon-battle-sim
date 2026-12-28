import { messages } from '../services/messages/MessageService'
import { el, onClick, query } from '../utils/dom'
import { errorMessage } from '../utils/text'
import type { IShareModal, ShareNavigator, ShareTarget } from './IShareModal'
import { ShareError } from './IShareModal'
import { bindModal } from './modal'

type ObjectUrls = Pick<typeof URL, 'createObjectURL' | 'revokeObjectURL'>

// Shows the results scroll with buttons to share it, download it, copy it as text or copy the link to the battle.
// Errors show in the modal, as the page under it is covered
export class ShareModal implements IShareModal {
  private static readonly FILE_NAME: string = 'dungeon-battle.png'
  private static readonly COPIED_MS: number = 2000

  private readonly image: HTMLImageElement
  private readonly shareButton: HTMLButtonElement
  private readonly error: HTMLElement
  // the label of each copy button, restored after "Copied!"
  private readonly copyLabels: Map<HTMLButtonElement, string> = new Map()
  private readonly copiedTimers: Map<HTMLButtonElement, ReturnType<typeof setTimeout>> = new Map()
  private target: ShareTarget | null = null
  private imageUrl: string | null = null

  constructor(
    private readonly dialog: HTMLDialogElement,
    private readonly nav: ShareNavigator = navigator,
    private readonly urls: ObjectUrls = URL,
  ) {
    this.image = query(dialog, '[data-share-image]')
    this.shareButton = query(dialog, '[data-share-native]')
    this.error = query(dialog, '[data-share-error]')
    const textButton = query<HTMLButtonElement>(dialog, '[data-share-text]')
    const linkButton = query<HTMLButtonElement>(dialog, '[data-share-copy]')

    bindModal(dialog, [])
    onClick(this.shareButton, () => this.share())
    onClick(query(dialog, '[data-share-download]'), () => this.download())
    onClick(textButton, () => this.copy(textButton, ({ text }) => text))
    onClick(linkButton, () => this.copy(linkButton, ({ url }) => url))
  }

  open(target: ShareTarget): void {
    this.target = target
    this.clearError()
    if (this.imageUrl !== null) {
      this.urls.revokeObjectURL(this.imageUrl)
    }
    this.imageUrl = this.urls.createObjectURL(target.png)
    this.image.src = this.imageUrl
    this.shareButton.hidden = !this.canShareFiles(target)
    this.dialog.showModal()
  }

  private canShareFiles(target: ShareTarget): boolean {
    return (
      typeof this.nav.share === 'function' &&
      typeof this.nav.canShare === 'function' &&
      this.nav.canShare({ files: [this.file(target)] })
    )
  }

  private share(): void {
    const target = this.target
    if (target === null || !this.nav.share) {
      return
    }
    this.clearError()
    const { title, url } = target
    this.nav.share({ files: [this.file(target)], title, url }).catch((err: unknown) => {
      // the user closed the share sheet
      if (!(err instanceof DOMException && err.name === 'AbortError')) {
        this.fail(target, ShareError.Share, err)
      }
    })
  }

  private download(): void {
    if (this.imageUrl === null) {
      return
    }
    const link = el('a')
    link.href = this.imageUrl
    link.download = ShareModal.FILE_NAME
    link.click()
  }

  private copy(button: HTMLButtonElement, pick: (target: ShareTarget) => string): void {
    const target = this.target
    if (target === null) {
      return
    }
    this.clearError()
    this.nav.clipboard.writeText(pick(target)).then(
      () => {
        if (this.target === target) {
          this.showCopied(button)
        }
      },
      (err: unknown) => this.fail(target, ShareError.Copy, err),
    )
  }

  // a call that ends after the modal was opened for other results doesn't show on them
  private fail(target: ShareTarget, failure: ShareError, err: unknown): void {
    console.error(err)
    if (this.target !== target) {
      return
    }
    this.error.textContent = messages.t(failure, { error: errorMessage(err) })
    this.error.hidden = false
    // the scroll may fill the dialog, leaving the error below its fold
    this.error.scrollIntoView({ block: 'nearest' })
  }

  private clearError(): void {
    this.error.textContent = ''
    this.error.hidden = true
  }

  private showCopied(button: HTMLButtonElement): void {
    if (!this.copyLabels.has(button)) {
      this.copyLabels.set(button, button.textContent ?? '')
    }
    clearTimeout(this.copiedTimers.get(button))
    button.textContent = messages.t('share.copied')
    this.copiedTimers.set(
      button,
      setTimeout(() => {
        button.textContent = this.copyLabels.get(button) ?? ''
        this.copiedTimers.delete(button)
      }, ShareModal.COPIED_MS),
    )
  }

  private file({ png }: ShareTarget): File {
    return new File([png], ShareModal.FILE_NAME, { type: 'image/png' })
  }
}
