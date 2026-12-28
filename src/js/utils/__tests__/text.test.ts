import { capitalize, errorMessage } from '../text'

describe('capitalize', () => {
  it.each([
    ['poison', 'Poison'],
    ['Breath', 'Breath'],
    ['a', 'A'],
  ])('capitalizes "%s"', (text, expected) => {
    expect(capitalize(text)).toBe(expected)
  })
})

describe('errorMessage', () => {
  it('takes the message of an error', () => {
    expect(errorMessage(new TypeError('no canvas'))).toBe('no canvas')
  })

  it('writes out anything else thrown', () => {
    expect(errorMessage('timeout')).toBe('timeout')
    expect(errorMessage(42)).toBe('42')
  })
})
