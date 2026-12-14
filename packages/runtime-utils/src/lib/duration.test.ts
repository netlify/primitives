import { expect, test } from 'vitest'

import { parseDurationMs } from './duration.js'

test.each([
  [5000, 5000],
  ['250ms', 250],
  ['30s', 30_000],
  ['1.5s', 1500],
  ['5m', 300_000],
  ['2h', 7_200_000],
  ['2 H', 7_200_000],
  ['1d', 86_400_000],
  [' 30s ', 30_000],
])('reads %j as %d milliseconds', (input, milliseconds) => {
  expect(parseDurationMs(input)).toBe(milliseconds)
})

test.each(['', 'soon', '30', '1w', '1y', '-5s', 's', '5 minutes'])('returns NaN for %j', (input) => {
  expect(parseDurationMs(input)).toBeNaN()
})
