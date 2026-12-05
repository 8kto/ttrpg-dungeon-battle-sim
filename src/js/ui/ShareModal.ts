import { messages } from '../services/messages/MessageService'
import { el, onClick, query } from '../utils/dom'
import { errorMessage } from '../utils/text'
import type { IShareModal, ScrollView, ShareNavigator, ShareTarget } from './IShareModal'
import { ShareError } from './IShareModal'
import { bindModal } from './modal'

type ObjectUrls = Pick<typeof URL, 'createObjectURL' | 'revokeObjectURL'>

// Shows the results scroll with buttons to name the characters on it, share it, download it, copy it as text or copy
// the link to the battle. Errors show in the modal, as the page under it is covered
export class ShareModal implements IShareModal {
  private static readonly FILE_NAME: string = 'dungeon-battle.png'
  private static readonly COPIED_MS: number = 2000

  private readonly image: HTMLImageElement
  private readonly namesButton: HTMLButtonElement
  private readonly shareButton: HTMLButtonElement
  private readonly error: HTMLElement
  // the label of each copy button, restored after "Copied!"
  private readonly copyLabels: Map<HTMLButtonElement, string> = new Map()
  private readonly copiedTimers: Map<HTMLButtonElement, ReturnType<typeof setTimeout>> = new Map()
  private target: ShareTarget | null = null
  private view: ScrollView | null = null
  private imageUrl: string | null = null
  private useNames: boolean = false
  // counts the draws: a draw that resolves after a newer one started, e.g. names asked for the previous battle, is
  // dropped
  private draws: number = 0

  constructor(
    private readonly dialog: HTMLDialogElement,
    private readonly nav: ShareNavigator = navigator,
    private readonly urls: ObjectUrls = URL,
  ) {
    this.image = query(dialog, '[data-share-image]')
    this.namesButton = query(dialog, '[data-share-names]')
    this.shareButton = query(dialog, '[data-share-native]')
    this.error = query(dialog, '[data-share-error]')
    const textButton = query<HTMLButtonElement>(dialog, '[data-share-text]')
    const linkButton = query<HTMLButtonElement>(dialog, '[data-share-copy]')

    bindModal(dialog, [])
    onClick(this.namesButton, () => void this.toggleNames())
    onClick(this.shareButton, () => this.share())
    onClick(query(dialog, '[data-share-download]'), () => this.download())
    onClick(textButton, () => this.copy(textButton, this.view?.text ?? null))
    onClick(linkButton, () => this.copy(linkButton, this.target?.url ?? null))
  }

  async open(target: ShareTarget): Promise<void> {
    const draw = ++this.draws
    const view = await target.draw(false)
    if (draw !== this.draws) {
      return
    }
    this.target = target
    this.clearError()
    this.setNames(false)
    this.namesButton.disabled = false
    this.show(view)
    this.shareButton.hidden = !this.canShareFiles(view)
    this.dialog.showModal()
  }

  private async toggleNames(): Promise<void> {
    if (this.target === null) {
      return
    }
    const useNames = !this.useNames
    const draw = ++this.draws
    this.clearError()
    this.namesButton.disabled = true
    try {
      const view = await this.target.draw(useNames)
      if (draw !== this.draws) {
        return
      }
      this.show(view)
      this.setNames(useNames)
    } catch (err) {
      this.fail(ShareError.Render, err)
    } finally {
      if (draw === this.draws) {
        this.namesButton.disabled = false
      }
    }
  }

  private setNames(useNames: boolean): void {
    this.useNames = useNames
    this.namesButton.setAttribute('aria-pressed', String(useNames))
  }

  private show(view: ScrollView): void {
    this.view = view
    if (this.imageUrl !== null) {
      this.urls.revokeObjectURL(this.imageUrl)
    }
    this.imageUrl = this.urls.createObjectURL(view.png)
    this.image.src = this.imageUrl
  }

  private canShareFiles(view: ScrollView): boolean {
    return (
      typeof this.nav.share === 'function' &&
      typeof this.nav.canShare === 'function' &&
      this.nav.canShare({ files: [this.file(view)] })
    )
  }

  private share(): void {
    if (this.target === null || this.view === null || !this.nav.share) {
      return
    }
    this.clearError()
    const { title, url } = this.target
    this.nav.share({ files: [this.file(this.view)], title, url }).catch((err: unknown) => {
      // the user closed the share sheet
      if (!(err instanceof DOMException && err.name === 'AbortError')) {
        this.fail(ShareError.Share, err)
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

  private copy(button: HTMLButtonElement, text: string | null): void {
    if (text === null) {
      return
    }
    this.clearError()
    this.nav.clipboard.writeText(text).then(
      () => this.showCopied(button),
      (err: unknown) => this.fail(ShareError.Copy, err),
    )
  }

  private fail(failure: ShareError, err: unknown): void {
    console.error(err)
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

  private file({ png }: ScrollView): File {
    return new File([png], ShareModal.FILE_NAME, { type: 'image/png' })
  }
}
