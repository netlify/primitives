import { durationInMs, type Duration } from './duration.js'
import { SandboxError } from './error.js'
import type { SandboxRequest } from './request.js'

/** How long `waitForPort` waits by default, in milliseconds. */
const DEFAULT_PORT_TIMEOUT_MS = 60_000

/** The longest we ask the sandbox to hold one check open. */
const PORT_WAIT_MS = 25_000

const MAX_PORT = 65_535

/** The longest delay a timer can wait. Node fires a timer with a longer delay after 1ms. */
const MAX_TIMER_MS = 2 ** 31 - 1

export interface WaitForPortOptions {
  /**
   * How long to wait for the port, as a number of milliseconds or a string
   * such as `"30s"`. Defaults to a minute. Pass `Infinity` to wait until the
   * signal aborts.
   */
  timeout?: Duration

  /** Stops waiting. */
  signal?: AbortSignal
}

interface PortReadyPayload {
  ready: boolean
}

/**
 * Resolves once something in the sandbox accepts TCP connections on the port.
 * Rejects with a `timeout` error when `timeout` runs out first.
 */
export const waitForPort = async (
  request: SandboxRequest,
  port: number,
  options: WaitForPortOptions = {},
): Promise<void> => {
  const { signal } = options
  const timeout = durationInMs('timeout', options.timeout) ?? DEFAULT_PORT_TIMEOUT_MS

  if (!Number.isInteger(port) || port < 1 || port > MAX_PORT) {
    throw new SandboxError(
      'invalid_request',
      `port ${String(port)} must be a whole number from 1 to ${String(MAX_PORT)}`,
    )
  }

  signal?.throwIfAborted()

  const timedOut = new SandboxError(
    'timeout',
    `nothing in the sandbox accepted connections on port ${String(port)} within ${String(timeout)}ms`,
  )

  // We cut a check short when our own timeout runs out. A timeout too long for
  // a timer only ends between checks.
  const deadline = Date.now() + timeout
  const timer = new AbortController()
  const timerID =
    timeout <= MAX_TIMER_MS
      ? setTimeout(() => {
          timer.abort(timedOut)
        }, timeout)
      : undefined
  const checkSignal = signal === undefined ? timer.signal : AbortSignal.any([signal, timer.signal])

  try {
    let isReady = false

    do {
      const waitMs = Math.min(Math.max(deadline - Date.now(), 0), PORT_WAIT_MS)
      const payload = await request<PortReadyPayload>(`/ports/${String(port)}/ready?wait_ms=${String(waitMs)}`, {
        method: 'GET',
        signal: checkSignal,
      })

      isReady = payload.ready
    } while (!isReady && Date.now() < deadline)

    if (!isReady) {
      throw timedOut
    }
  } finally {
    clearTimeout(timerID)
  }
}
