const UNIT_TO_MB: Record<string, number> = { mb: 1, gb: 1024 }
const PATTERN = /^(\d+(?:\.\d+)?)\s*(mb|gb)?$/

/**
 * An amount of memory or disk. A number is a count of megabytes, and a string
 * is a number that can be followed by `mb` or `gb`, such as `"512mb"` or
 * `"4gb"`.
 */
export type Size = number | string

/**
 * Converts a size to megabytes. Returns `NaN` for a string that isn't a size.
 */
export const parseSizeMB = (input: Size): number => {
  if (typeof input === 'number') {
    return input
  }

  const match = PATTERN.exec(input.trim().toLowerCase())
  if (!match) {
    return Number.NaN
  }

  const [, value, unit = 'mb'] = match

  return parseFloat(value) * UNIT_TO_MB[unit]
}
