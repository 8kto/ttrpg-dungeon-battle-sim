import { ConfirmModal } from '../ConfirmModal'

const MARKUP = `
  <dialog id="confirm">
    <p data-confirm-message></p>
    <button id="cancel" data-close-modal>Cancel</button>
    <button id="accept" data-confirm-accept>Run</button>
  </dialog>`

describe('ConfirmModal', () => {
  let dialog: HTMLDialogElement
  let modal: ConfirmModal
  const click = (id: string): void => document.getElementById(id)!.click()
  const message = (): string | null => dialog.querySelector('[data-confirm-message]')!.textContent

  beforeEach(() => {
    document.body.innerHTML = MARKUP
    dialog = document.getElementById('confirm') as HTMLDialogElement
    // jsdom does not implement the dialog API, nor its close event
    dialog.showModal = jest.fn(() => dialog.setAttribute('open', ''))
    dialog.close = jest.fn(() => {
      dialog.removeAttribute('open')
      dialog.dispatchEvent(new Event('close'))
    })
    modal = new ConfirmModal(dialog)
  })

  it('shows the question in the open dialog', () => {
    void modal.confirm('Run the simulation of 10000 battles?')

    expect(dialog.showModal).toHaveBeenCalledTimes(1)
    expect(message()).toBe('Run the simulation of 10000 battles?')
  })

  it('resolves to true when accepted, closing the dialog', async () => {
    const answer = modal.confirm('Run?')
    click('accept')

    await expect(answer).resolves.toBe(true)
    expect(dialog.open).toBe(false)
  })

  it('resolves to false when cancelled', async () => {
    const answer = modal.confirm('Run?')
    click('cancel')

    await expect(answer).resolves.toBe(false)
  })

  it('resolves to false when closed otherwise, e.g. with Esc', async () => {
    const answer = modal.confirm('Run?')
    dialog.close()

    await expect(answer).resolves.toBe(false)
  })

  it('does not carry an acceptance over to the next question', async () => {
    const first = modal.confirm('First?')
    click('accept')
    await first
    const second = modal.confirm('Second?')
    click('cancel')

    await expect(second).resolves.toBe(false)
  })

  it('drops an open question for a new one, keeping the dialog open', async () => {
    const first = modal.confirm('First?')
    const second = modal.confirm('Second?')

    await expect(first).resolves.toBe(false)
    expect(dialog.showModal).toHaveBeenCalledTimes(1)
    expect(message()).toBe('Second?')
    click('accept')
    await expect(second).resolves.toBe(true)
  })
})
