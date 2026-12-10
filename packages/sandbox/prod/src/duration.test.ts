import { expect, test } from 'vitest'

import { durationInMs, durationInSeconds, durationInWholeMs, secondsInMs } from './duration.js'
import { SandboxError } from './error.js'

test.each([
  [5000, 5000],
  ['30s', 30_000],
  ['5m', 300_000],
  ['2h', 7_200_000],
  ['1d', 86_400_000],
  ['1.5s', 1500],
  ['250ms', 250],
])('reads %j as %d milliseconds', (input, milliseconds) => {
  expect(durationInMs('timeout', input)).toBe(milliseconds)
})

test('leaves an option that is not set alone', () => {
  expect(durationInMs('timeout', undefined)).toBeUndefined()
})

test.each(['', 'soon', '250', '1w', '5 parsecs'])('rejects %j', (input) => {
  expect(() => durationInMs('timeout', input)).toThrow(SandboxError)
  expect(() => durationInMs('timeout', input)).toThrow(/timeout must be a number of milliseconds or a string/)
})

test('rounds a duration up to whole milliseconds', () => {
  expect(durationInWholeMs('timeout', 1.2)).toBe(2)
  expect(durationInWholeMs('timeout', undefined)).toBeUndefined()
})

test('rounds a duration up to whole seconds', () => {
  expect(durationInSeconds('timeout', 1500)).toBe(2)
  expect(durationInSeconds('timeout', '10m')).toBe(600)
  expect(durationInSeconds('timeout', undefined)).toBeUndefined()
})

test.each([0, -1, Number.POSITIVE_INFINITY, '0s'])('refuses %j as a duration in seconds', (input) => {
  expect(() => durationInSeconds('timeout', input)).toThrow(/timeout must be a positive duration/)
})

test('converts seconds to milliseconds', () => {
  expect(secondsInMs(600)).toBe(600_000)
  expect(secondsInMs(undefined)).toBeUndefined()
})
