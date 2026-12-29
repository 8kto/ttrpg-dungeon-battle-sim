import { parseNumber, percent, signed, toFiniteNumber } from '../number'

describe('parseNumber', () => {
  it.each<[string, number]>([
    ['12', 12],
    ['-5', -5],
    ['12.5', 12.5],
    [' 7 ', 7],
    ['', NaN],
    ['  ', NaN],
    ['abc', NaN],
  ])('parses "%s"', (value, expected) => {
    expect(parseNumber(value)).toBe(expected)
  })
})

describe('toFiniteNumber', () => {
  it.each<[unknown, number]>([
    [12, 12],
    [-2.5, -2.5],
    [0, 0],
    ['7', 7],
    [' 1.5 ', 1.5],
  ])('takes %p', (value, expected) => {
    expect(toFiniteNumber(value)).toBe(expected)
  })

  it.each<[unknown]>([[NaN], [Infinity], [-Infinity], [''], ['abc'], ['1e999'], [null], [true], [{}], [[1]]])(
    'rejects %p',
    (value) => {
      expect(toFiniteNumber(value)).toBeNull()
    },
  )
})

describe('signed', () => {
  it.each<[number, string]>([
    [2, '+2'],
    [-2, '-2'],
    [0, '0'],
  ])('formats %i as "%s"', (n, expected) => {
    expect(signed(n)).toBe(expected)
  })
})

describe('percent', () => {
  it.each<[number, number, string]>([
    [1, 4, '25.0'],
    [2, 3, '66.7'],
    [0, 5, '0.0'],
  ])('formats %i of %i as "%s"', (value, total, expected) => {
    expect(percent(value, total)).toBe(expected)
  })
})
