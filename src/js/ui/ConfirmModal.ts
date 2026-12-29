import { onClick, query } from '../utils/dom'
import type { IConfirmModal } from './IConfirmModal'
import { bindModal } from './modal'

// Asks a yes-or-no question in a dialog: [data-confirm-accept] accepts, [data-close-modal], Esc or a backdrop click
// cancel
export class ConfirmModal implements IConfirmModal {
  private readonly message: HTMLElement
  private resolve: ((accepted: boolean) => void) | null = null
  private accepted: boolean = false

  constructor(private readonly dialog: HTMLDialogElement) {
    this.message = query(dialog, '[data-confirm-message]')

    bindModal(dialog, [])
    onClick(query(dialog, '[data-confirm-accept]'), () => {
      this.accepted = true
      dialog.close()
    })
    // every way of closing ends up here
    dialog.addEventListener('close', (): void => this.finish(this.accepted))
  }

  confirm(message: string): Promise<boolean> {
    this.finish(false)
    this.message.textContent = message

    return new Promise((resolve) => {
      this.resolve = resolve
      if (!this.dialog.open) {
        this.dialog.showModal()
      }
    })
  }

  private finish(accepted: boolean): void {
    const resolve = this.resolve
    this.resolve = null
    this.accepted = false
    resolve?.(accepted)
  }
}
