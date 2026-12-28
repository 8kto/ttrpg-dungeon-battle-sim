// Text layout for drawing on a canvas, independent of the canvas: widths come from a measure function

// width of the text in px at the font size
export type Measure = (text: string, fontSize: number) => number

// Greedy word wrap; a word wider than the line stays on a line of its own
export const wrapText = (text: string, maxWidth: number, fontSize: number, measure: Measure): string[] => {
  const lines: string[] = []
  text
    .split(/\s+/)
    .filter((word) => word !== '')
    .forEach((word) => {
      const joined = lines.length > 0 ? `${lines[lines.length - 1]} ${word}` : word
      if (lines.length > 0 && measure(joined, fontSize) <= maxWidth) {
        lines[lines.length - 1] = joined
      } else {
        lines.push(word)
      }
    })

  return lines
}

// The largest font size from `max` down to `min` at which the text fits on one line; `min` when none does
export const fitFontSize = (text: string, maxWidth: number, max: number, min: number, measure: Measure): number => {
  for (let size = max; size > min; size--) {
    if (measure(text, size) <= maxWidth) {
      return size
    }
  }

  return min
}
