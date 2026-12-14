import { type Duration, parseDurationMs } from '@netlify/runtime-utils'

import { SandboxError } from './error.js'

export type { Duration }

/**
 * Returns the duration given for an option in milliseconds, or `undefined` when
 * the option wasn't set. Throws when a string isn't a duration we can read.
 */
export function durationInMs(option: string, input: Duration | undefined): number | undefined {
  if (input === undefined) {
    return undefined
  }

  const milliseconds = parseDurationMs(input)

  if (Number.isNaN(milliseconds)) {
    throw new SandboxError(
      'invalid_request',
      `${option} must be a number of milliseconds or a string such as "30s", and ${JSON.stringify(input)} is neither`,
    )
  }

  return milliseconds
}

/**
 * Returns the duration given for an option in milliseconds, rounded up to a
 * whole number, or `undefined` when the option wasn't set.
 */
export function durationInWholeMs(option: string, input: Duration | undefined): number | undefined {
  const milliseconds = durationInMs(option, input)

  return milliseconds === undefined ? undefined : Math.ceil(milliseconds)
}

/**
 * Returns the duration given for an option in seconds, rounded up to a whole
 * number, or `undefined` when the option wasn't set. Throws unless the duration
 * is positive and finite.
 */
export function durationInSeconds(option: string, input: Duration | undefined): number | undefined {
  const milliseconds = durationInMs(option, input)
  if (milliseconds === undefined) {
    return undefined
  }

  if (!Number.isFinite(milliseconds) || milliseconds <= 0) {
    throw new SandboxError('invalid_request', `${option} must be a positive duration, not ${JSON.stringify(input)}`)
  }

  return Math.ceil(milliseconds / 1000)
}

/** Converts a number of seconds to milliseconds, keeping `undefined` as it is. */
export function secondsInMs(seconds: number | undefined): number | undefined {
  return seconds === undefined ? undefined : seconds * 1000
}
