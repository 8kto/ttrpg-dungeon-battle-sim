import { messages } from '../services/messages/MessageService'
import { el, onClick, query } from '../utils/dom'
import type { IShareModal, ShareNavigator, ShareTarget } from './IShareModal'
import { bindModal } from './modal'

type ObjectUrls = Pick<typeof URL, 'createObjectURL' | 'revokeObjectURL'>

// Shows the results scroll with buttons to share it, download it or copy the link to the battle
export class ShareModal implements IShareModal {
  private static readonly FILE_NAME: string = 'dungeon-battle.png'
  private static readonly COPIED_MS: number = 2000

  private readonly image: HTMLImageElement
  private readonly shareButton: HTMLButtonElement
  private readonly copyButton: HTMLButtonElement
  private readonly copyLabel: string
  private target: ShareTarget | null = null
  private imageUrl: string | null = null
  private copiedTimer: ReturnType<typeof setTimeout> | null = null

  constructor(
    private readonly dialog: HTMLDialogElement,
    private readonly nav: ShareNavigator = navigator,
    private readonly urls: ObjectUrls = URL,
  ) {
    this.image = query(dialog, '[data-share-image]')
    this.shareButton = query(dialog, '[data-share-native]')
    this.copyButton = query(dialog, '[data-share-copy]')
    this.copyLabel = this.copyButton.textContent ?? ''

    bindModal(dialog, [])
    onClick(this.shareButton, () => this.share())
    onClick(query(dialog, '[data-share-download]'), () => this.download())
    onClick(this.copyButton, () => this.copy())
  }

  open(target: ShareTarget): void {
    this.target = target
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
    if (this.target === null || !this.nav.share) {
      return
    }
    const { title, url } = this.target
    this.nav.share({ files: [this.file(this.target)], title, url }).catch((err: unknown) => {
      // the user closed the share sheet
      if (!(err instanceof DOMException && err.name === 'AbortError')) {
        console.error(err)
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

  private copy(): void {
    if (this.target === null) {
      return
    }
    this.nav.clipboard.writeText(this.target.url).then(
      () => this.showCopied(),
      (err: unknown) => console.error(err),
    )
  }

  private showCopied(): void {
    if (this.copiedTimer !== null) {
      clearTimeout(this.copiedTimer)
    }
    this.copyButton.textContent = messages.t('share.copied')
    this.copiedTimer = setTimeout(() => {
      this.copyButton.textContent = this.copyLabel
      this.copiedTimer = null
    }, ShareModal.COPIED_MS)
  }

  private file({ png }: ShareTarget): File {
    return new File([png], ShareModal.FILE_NAME, { type: 'image/png' })
  }
}
