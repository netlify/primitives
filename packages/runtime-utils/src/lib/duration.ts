const UNIT_TO_MS: Record<string, number> = { ms: 1, s: 1000, m: 60 * 1000, h: 60 * 60 * 1000, d: 24 * 60 * 60 * 1000 }
const PATTERN = /^(\d+(?:\.\d+)?)\s*(ms|s|m|h|d)$/

/**
 * A length of time. A number is a count of milliseconds, and a string is a
 * number followed by `ms`, `s`, `m`, `h` or `d`, such as `"30s"` or `"2h"`.
 */
export type Duration = number | string

/**
 * Converts a duration to milliseconds. Returns `NaN` for a string that isn't a
 * duration.
 */
export const parseDurationMs = (input: Duration): number => {
  if (typeof input === 'number') {
    return input
  }

  const match = PATTERN.exec(input.trim().toLowerCase())
  if (!match) {
    return Number.NaN
  }

  const [, value, unit] = match

  return parseFloat(value) * UNIT_TO_MS[unit]
}
