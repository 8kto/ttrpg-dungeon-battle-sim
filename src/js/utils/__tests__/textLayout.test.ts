import type { Measure } from '../textLayout'
import { fitFontSize, wrapText } from '../textLayout'

// every character is half the font size wide
const measure: Measure = (text, fontSize) => text.length * fontSize * 0.5

describe('wrapText', () => {
  it('keeps a line that fits', () => {
    expect(wrapText('a bb ccc', 100, 20, measure)).toEqual(['a bb ccc'])
  })

  it('breaks between words', () => {
    expect(wrapText('aaaa bbbb cccc', 50, 20, measure)).toEqual(['aaaa', 'bbbb', 'cccc'])
  })

  it('puts as many words on a line as fit', () => {
    expect(wrapText('aa bb cc dd', 60, 20, measure)).toEqual(['aa bb', 'cc dd'])
  })

  it('keeps a word wider than the line on its own line', () => {
    expect(wrapText('aaaaaaaaaaaa b', 50, 20, measure)).toEqual(['aaaaaaaaaaaa', 'b'])
  })

  it('has no lines for an empty text', () => {
    expect(wrapText('', 50, 20, measure)).toEqual([])
    expect(wrapText('   ', 50, 20, measure)).toEqual([])
  })
})

describe('fitFontSize', () => {
  it('takes the largest size at which the text fits', () => {
    expect(fitFontSize('abcd', 100, 60, 20, measure)).toBe(50)
  })

  it('takes the maximum when the text fits at it', () => {
    expect(fitFontSize('ab', 100, 60, 20, measure)).toBe(60)
  })

  it('falls back to the minimum when nothing fits', () => {
    expect(fitFontSize('abcdefghij', 10, 60, 20, measure)).toBe(20)
  })
})
