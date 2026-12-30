import { el } from '../../utils/dom'
import { BaseLogger } from './BaseLogger'
import { LogLevel } from './ILogger'

// Renders log lines into a DOM container. The lines are grouped into chunks with `content-visibility: auto`, so a log of
// thousands of lines is laid out only around the part in view, not on every frame and every touch
export class Logger extends BaseLogger {
  static readonly CHUNK_SIZE: number = 200

  private readonly container: HTMLElement
  private buffer: string[] = []
  private chunk: HTMLElement | null = null
  private scheduled: boolean = false

  constructor(id: string, level: LogLevel = LogLevel.CAN_SKIP) {
    super(level)

    const el = document.getElementById(id)
    if (!el) {
      throw new Error(`No element with id="${id}"`)
    }
    this.container = el
  }

  // appends messages already filtered elsewhere (e.g. received from the simulation worker)
  write(messages: string[]): void {
    messages.forEach((message) => this.output(message))
  }

  clear(): this {
    this.buffer = []
    this.chunk = null
    this.container.innerHTML = ''

    return this
  }

  getContainer(): HTMLElement {
    return this.container
  }

  protected output(message: string): void {
    // split out any newlines into separate lines
    message.split('\n').forEach((line) => {
      this.buffer.push(line)
    })

    if (!this.scheduled) {
      this.scheduled = true
      requestAnimationFrame(() => this.flush())
    }
  }

  private flush(): void {
    let lines = this.buffer
    while (lines.length > 0) {
      if (this.chunk === null || this.chunk.childElementCount >= Logger.CHUNK_SIZE) {
        this.chunk = el('div', 'log-chunk')
        this.container.appendChild(this.chunk)
      }
      const room = Logger.CHUNK_SIZE - this.chunk.childElementCount
      this.chunk.append(...lines.slice(0, room).map((line) => el('p', '', line)))
      lines = lines.slice(room)
    }
    // scroll to bottom
    this.container.scrollTop = this.container.scrollHeight

    this.buffer = []
    this.scheduled = false
  }
}
