import { afterEach, expect, test, vi } from 'vitest'

import { SandboxError } from './error.js'
import { getSandbox } from './get_sandbox.js'
import { callOf, json, mockFetch, payload } from './test_helpers.js'

const options = { siteID: payload.site_id, token: 'token' }

// holdUntilAborted stands in for a sandbox that holds the check open, the way
// it does while nothing listens on the port.
const holdUntilAborted: typeof globalThis.fetch = (_input, init) =>
  new Promise((_resolve, reject) => {
    const signal = init?.signal

    if (signal?.aborted) {
      reject(signal.reason as Error)

      return
    }

    signal?.addEventListener('abort', () => {
      reject(signal.reason as Error)
    })
  })

afterEach(() => {
  vi.useRealTimers()
})

test('resolves once the sandbox says the port is ready', async () => {
  const fetch = mockFetch(json(payload, 201), json({ ready: true }))
  const sandbox = await getSandbox('build', { ...options, fetch })

  await sandbox.waitForPort(3000)

  const call = callOf(fetch, 1)

  expect(call.url).toBe(`https://${payload.hostname}/.netlify/sandbox/ports/3000/ready?wait_ms=25000`)
  expect(call.method).toBe('GET')
  expect(call.headers.authorization).toBe('Bearer token')
})

test('checks again until the port is ready', async () => {
  const fetch = mockFetch(json(payload, 201), json({ ready: false }), json({ ready: false }), json({ ready: true }))
  const sandbox = await getSandbox('build', { ...options, fetch })

  await sandbox.waitForPort(3000)

  expect(fetch).toHaveBeenCalledTimes(4)
})

test('takes a timeout given as a string', async () => {
  vi.useFakeTimers()

  const fetch = mockFetch(json(payload, 201), json({ ready: true }))
  const sandbox = await getSandbox('build', { ...options, fetch })

  await sandbox.waitForPort(8080, { timeout: '5s' })

  expect(callOf(fetch, 1).url).toContain('/ports/8080/ready?wait_ms=5000')
})

test('asks the sandbox to wait no longer than the time left', async () => {
  vi.useFakeTimers()

  const fetch = mockFetch(json(payload, 201), json({ ready: true }))
  const sandbox = await getSandbox('build', { ...options, fetch })

  await sandbox.waitForPort(8080, { timeout: 5000 })

  expect(callOf(fetch, 1).url).toContain('/ports/8080/ready?wait_ms=5000')
})

test('rejects with a timeout error once the timeout runs out', async () => {
  vi.useFakeTimers()

  const fetch = mockFetch(json(payload, 201))
  fetch.mockImplementation(holdUntilAborted)
  const sandbox = await getSandbox('build', { ...options, fetch })

  const waiting = sandbox.waitForPort(3000, { timeout: 1000 }).catch((error: unknown) => error)

  await vi.advanceTimersByTimeAsync(1000)
  const error = await waiting

  expect(error).toBeInstanceOf(SandboxError)
  expect((error as SandboxError).code).toBe('timeout')
  expect((error as SandboxError).message).toContain('port 3000')
})

test("doesn't time out early when the timeout is longer than a timer can wait", async () => {
  vi.useFakeTimers()

  const fetch = mockFetch(json(payload, 201))
  fetch.mockImplementation(holdUntilAborted)
  const sandbox = await getSandbox('build', { ...options, fetch })
  const controller = new AbortController()
  let settled = false

  const waiting = sandbox
    .waitForPort(3000, { timeout: 2 ** 31, signal: controller.signal })
    .catch((error: unknown) => error)
    .finally(() => {
      settled = true
    })

  await vi.advanceTimersByTimeAsync(1000)
  expect(settled).toBe(false)

  controller.abort(new Error('done'))
  expect(((await waiting) as Error).message).toBe('done')
})

test('waits until the signal aborts when the timeout is Infinity', async () => {
  vi.useFakeTimers()

  const fetch = mockFetch(json(payload, 201), json({ ready: false }), json({ ready: true }))
  const sandbox = await getSandbox('build', { ...options, fetch })

  await sandbox.waitForPort(3000, { timeout: Number.POSITIVE_INFINITY })

  expect(fetch).toHaveBeenCalledTimes(3)
  expect(callOf(fetch, 1).url).toContain('wait_ms=25000')
})

test('rejects with the reason the caller aborted with', async () => {
  const fetch = mockFetch(json(payload, 201))
  fetch.mockImplementation(holdUntilAborted)
  const sandbox = await getSandbox('build', { ...options, fetch })
  const controller = new AbortController()
  const reason = new Error('no longer needed')

  const waiting = sandbox.waitForPort(3000, { signal: controller.signal })
  controller.abort(reason)

  await expect(waiting).rejects.toBe(reason)
})

test('rejects at once when the signal has already aborted', async () => {
  const fetch = mockFetch(json(payload, 201))
  const sandbox = await getSandbox('build', { ...options, fetch })
  const reason = new Error('already gone')

  await expect(sandbox.waitForPort(3000, { signal: AbortSignal.abort(reason) })).rejects.toBe(reason)
  expect(fetch).toHaveBeenCalledTimes(1)
})

test('rejects ports out of range without asking the sandbox', async () => {
  const fetch = mockFetch(json(payload, 201))
  const sandbox = await getSandbox('build', { ...options, fetch })

  for (const port of [0, -1, 65_536, 3000.5, Number.NaN]) {
    const error = await sandbox.waitForPort(port).catch((err: unknown) => err)

    expect(error).toBeInstanceOf(SandboxError)
    expect((error as SandboxError).code).toBe('invalid_request')
  }

  expect(fetch).toHaveBeenCalledTimes(1)
})

test('passes on an error from the sandbox', async () => {
  const fetch = mockFetch(json(payload, 201), json({ error: 'not found' }, 404))
  const sandbox = await getSandbox('build', { ...options, fetch })

  const error = await sandbox.waitForPort(3000).catch((err: unknown) => err)

  expect(error).toBeInstanceOf(SandboxError)
  expect((error as SandboxError).code).toBe('not_found')
})
