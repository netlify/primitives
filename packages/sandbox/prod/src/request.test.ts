import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import { vi } from 'vitest'

import { SandboxError } from './error.js'
import { send } from './request.js'
import { json, mockFetch } from './test_helpers.js'

const url = 'https://sb.example/files/read'

const rateLimited = (retryAfter?: string) =>
  new Response(JSON.stringify({ error: 'Scale limit reached' }), {
    status: 429,
    headers: retryAfter === undefined ? {} : { 'retry-after': retryAfter },
  })

describe('send', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  test('retries a 429 with Retry-After after the wait it asks for', async () => {
    const fetch = mockFetch(rateLimited('1'), json({ ok: true }))

    const sent = send(fetch, url, 'token', { method: 'POST', body: '{}' })

    await vi.advanceTimersByTimeAsync(999)
    expect(fetch).toHaveBeenCalledTimes(1)

    await vi.advanceTimersByTimeAsync(1)
    const response = await sent

    expect(response.status).toBe(200)
    expect(fetch).toHaveBeenCalledTimes(2)
    expect(fetch.mock.calls[1][1]?.body).toBe('{}')
  })

  test('retries a 409 with Retry-After, which a sandbox that is still stopping answers', async () => {
    const held = new Response('Workspace is attached to another actor', {
      status: 409,
      headers: { 'retry-after': '1' },
    })
    const fetch = mockFetch(held, json({ ok: true }))

    const sent = send(fetch, url, 'token')
    await vi.advanceTimersByTimeAsync(1_000)

    expect((await sent).status).toBe(200)
    expect(fetch).toHaveBeenCalledTimes(2)
  })

  test('retries even when the body of the refused response fails', async () => {
    const brokenBody = new ReadableStream({
      start(controller) {
        controller.error(new Error('connection reset'))
      },
    })
    const fetch = mockFetch(
      new Response(brokenBody, { status: 429, headers: { 'retry-after': '1' } }),
      json({ ok: true }),
    )

    const sent = send(fetch, url, 'token')
    await vi.advanceTimersByTimeAsync(1_000)

    expect((await sent).status).toBe(200)
    expect(fetch).toHaveBeenCalledTimes(2)
  })

  test('does not retry a 409 without Retry-After', async () => {
    const fetch = mockFetch(json({ error: 'path is a directory' }, 409))

    await expect(send(fetch, url, 'token')).rejects.toMatchObject({ code: 'conflict', status: 409 })
    expect(fetch).toHaveBeenCalledTimes(1)
  })

  test('does not retry a 429 without Retry-After', async () => {
    const fetch = mockFetch(rateLimited())

    await expect(send(fetch, url, 'token')).rejects.toMatchObject({ code: 'rate_limited', status: 429 })
    expect(fetch).toHaveBeenCalledTimes(1)
  })

  test('gives up after a bounded number of retries', async () => {
    const fetch = mockFetch(...Array.from({ length: 10 }, () => rateLimited('1')))

    const failed = send(fetch, url, 'token').catch((error: unknown) => error)

    await vi.advanceTimersByTimeAsync(60_000)
    expect(await failed).toMatchObject({ code: 'rate_limited' })

    expect(fetch).toHaveBeenCalledTimes(6)
  })

  test('caps a long Retry-After', async () => {
    const fetch = mockFetch(rateLimited('3600'), json({ ok: true }))

    const sent = send(fetch, url, 'token')
    await vi.advanceTimersByTimeAsync(5_000)

    expect((await sent).status).toBe(200)
  })

  test('stops waiting when the signal aborts', async () => {
    const fetch = mockFetch(rateLimited('1'), json({ ok: true }))
    const controller = new AbortController()
    const reason = new Error('caller gave up')

    const failed = send(fetch, url, 'token', { signal: controller.signal }).catch((error: unknown) => error)

    await vi.advanceTimersByTimeAsync(100)
    controller.abort(reason)
    expect(await failed).toBe(reason)

    expect(fetch).toHaveBeenCalledTimes(1)
  })

  test('does not retry a request whose body is a stream', async () => {
    const fetch = mockFetch(rateLimited('1'))
    const body = new ReadableStream({
      start(controller) {
        controller.enqueue(new TextEncoder().encode('data'))
        controller.close()
      },
    })

    await expect(send(fetch, url, 'token', { method: 'PUT', body })).rejects.toBeInstanceOf(SandboxError)
    expect(fetch).toHaveBeenCalledTimes(1)
  })
})
