/**
 * @jest-environment jsdom
 */
import { LogLevel } from '../ILogger'
import { Logger } from '../Logger'

describe('Logger', () => {
  let container: HTMLElement
  let logger: Logger
  let rafSpy: jest.SpyInstance<number, [FrameRequestCallback]>

  beforeEach(() => {
    // set up DOM
    document.body.innerHTML = `<div id="log-container"></div>`
    container = document.getElementById('log-container')!

    // fake requestAnimationFrame to call immediately
    rafSpy = jest.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => {
      cb(0)

      return 0
    })

    logger = new Logger('log-container')
  })

  afterEach(() => {
    jest.restoreAllMocks()
  })

  it('throws if container id not found', () => {
    expect(() => new Logger('nope')).toThrowError(/No element with id="nope"/)
  })

  it('logs INFO messages by default', () => {
    logger.log('hello')
    // one RAF scheduled
    expect(rafSpy).toHaveBeenCalledTimes(1)
    // flush happened immediately
    const ps = container.querySelectorAll('p')
    expect(ps).toHaveLength(1)
    expect(ps[0].textContent).toBe('hello')
  })

  it('buffers multi-line messages into separate <p> elements', () => {
    logger.log('line1\nline2\nline3')
    const ps = container.querySelectorAll('p')
    expect(ps).toHaveLength(3)
    expect(Array.from(ps).map((p) => p.textContent)).toEqual(['line1', 'line2', 'line3'])
  })

  // a long log is laid out by the browser only around what is in view (content-visibility on each chunk)
  it('groups the lines into chunks of a fixed size', () => {
    const lines = Array.from({ length: Logger.CHUNK_SIZE * 2 + 1 }, (_, i) => `line ${i}`)
    logger.write(lines.slice(0, Logger.CHUNK_SIZE - 1))
    logger.write(lines.slice(Logger.CHUNK_SIZE - 1))

    const chunks = Array.from(container.children)
    expect(chunks.map((chunk) => chunk.className)).toEqual(['log-chunk', 'log-chunk', 'log-chunk'])
    expect(chunks.map((chunk) => chunk.children.length)).toEqual([Logger.CHUNK_SIZE, Logger.CHUNK_SIZE, 1])
    expect(Array.from(container.querySelectorAll('p')).map((p) => p.textContent)).toEqual(lines)
  })

  it('starts a new chunk after clear()', () => {
    logger.log('foo')
    logger.clear()
    logger.log('bar')

    expect(container.children).toHaveLength(1)
    expect(container.firstElementChild!.textContent).toBe('bar')
  })

  it('warn() logs at WARNING level', () => {
    logger.warn('watch out')
    expect(container.querySelector('p')!.textContent).toBe('watch out')
  })

  it('respects log level: suppresses INFO below threshold', () => {
    logger.setLevel(LogLevel.NO_SKIP)
    logger.log('info 1', LogLevel.CAN_SKIP)
    logger.log('info 2', LogLevel.CAN_SKIP)
    // nothing logged
    expect(container.querySelectorAll('p')).toHaveLength(0)

    logger.warn('a warning')
    expect(container.querySelectorAll('p')).toHaveLength(1)
    expect(container.querySelector('p')!.textContent).toBe('a warning')
  })

  it('isVerbose() is true only when skippable messages are logged', () => {
    expect(logger.isVerbose()).toBe(true)
    logger.setLevel(LogLevel.NO_SKIP)
    expect(logger.isVerbose()).toBe(false)
  })

  it('clear() empties container and buffer', () => {
    logger.log('foo')
    expect(container.querySelectorAll('p')).toHaveLength(1)
    const returned = logger.clear()
    expect(returned).toBe(logger)
    expect(container.querySelectorAll('p')).toHaveLength(0)

    // after clear, further logs still work
    logger.log('bar')
    expect(container.querySelectorAll('p')).toHaveLength(1)
    expect(container.querySelector('p')!.textContent).toBe('bar')
  })
})
