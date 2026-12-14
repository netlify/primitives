import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import { callOf, client, json, mockFetch, payload } from './test_helpers.js'

const now = new Date('2026-12-03T12:00:00Z')

const controlToken = (token: string, expiresAt: Date) => ({ token, expires_at: expiresAt.toISOString() })

const minutes = (count: number) => count * 60 * 1000

const inFifteenMinutes = new Date(now.getTime() + minutes(15))

const later = new Date(inFifteenMinutes.getTime() + minutes(15))

const withControlToken = { ...payload, control_token: controlToken('control-1', inFifteenMinutes) }

const commandResult = () => json({ exit_code: 0, stdout: '', stderr: '' })

// routeFetch answers token requests with the given responses, in order, and
// every other request as the API or the control plane would. A background
// refresh and a command can start in either order, so we can't rely on the
// order of the calls.
const routeFetch = (...tokenResponses: Response[]) =>
  vi.fn<typeof globalThis.fetch>((input) => {
    const url = input as string

    if (url.endsWith('/token')) {
      return Promise.resolve(tokenResponses.shift() ?? json({ message: 'no more tokens' }, 500))
    }

    if (url.endsWith('/sandbox')) {
      return Promise.resolve(json(withControlToken, 201))
    }

    return Promise.resolve(commandResult())
  })

const tokenCalls = (fetch: ReturnType<typeof routeFetch>) =>
  fetch.mock.calls.filter(([input]) => (input as string).endsWith('/token'))

const tokenRequests = (fetch: ReturnType<typeof routeFetch>) => tokenCalls(fetch).length

const lastControlPlaneToken = (fetch: ReturnType<typeof routeFetch>) => {
  const calls = fetch.mock.calls.filter(([input]) => (input as string).startsWith(`https://${payload.hostname}/`))
  const [, init = {}] = calls[calls.length - 1]

  return (init.headers as Record<string, string>).authorization
}

// settle lets a refresh running in the background finish.
const settle = () => new Promise((resolve) => setImmediate(resolve))

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(now)
})

afterEach(() => {
  vi.useRealTimers()
})

test('sends the control token to the control plane, and the API token to the API', async () => {
  const fetch = mockFetch(json(withControlToken, 201), commandResult(), new Response('hi'), json({ port: 3000 }))

  const sandbox = await client(fetch).create()
  await sandbox.commands.run('true')
  await sandbox.files.read('/tmp/a')
  await sandbox.exposePort(3000)

  expect(callOf(fetch, 1).headers.authorization).toBe('Bearer control-1')
  expect(callOf(fetch, 2).headers.authorization).toBe('Bearer control-1')
  expect(callOf(fetch, 3).headers.authorization).toBe('Bearer token')
})

test('keeps sending the token it holds while it gets a new one in the background', async () => {
  const fetch = routeFetch(json(controlToken('control-2', later)))

  const sandbox = await client(fetch).create()

  vi.setSystemTime(new Date(inFifteenMinutes.getTime() - minutes(4)))
  await sandbox.commands.run('true')

  expect(lastControlPlaneToken(fetch)).toBe('Bearer control-1')
  expect(tokenRequests(fetch)).toBe(1)

  const [refreshURL, refresh = {}] = tokenCalls(fetch)[0]

  expect(refreshURL).toBe(`https://api.netlify.com/api/v1/sites/${payload.site_id}/sandbox/${payload.name}/token`)
  expect(refresh.method).toBe('POST')
  expect((refresh.headers as Record<string, string>).authorization).toBe('Bearer token')

  await settle()
  await sandbox.commands.run('true')

  expect(lastControlPlaneToken(fetch)).toBe('Bearer control-2')
  expect(tokenRequests(fetch)).toBe(1)
})

test('waits for a new token when the one it holds is about to expire', async () => {
  const fetch = routeFetch(json(controlToken('control-2', later)))

  const sandbox = await client(fetch).create()

  vi.setSystemTime(new Date(inFifteenMinutes.getTime() - 30 * 1000))
  await sandbox.commands.run('true')

  expect(lastControlPlaneToken(fetch)).toBe('Bearer control-2')
  expect(tokenRequests(fetch)).toBe(1)
})

test('shares one refresh between requests that need it at the same time', async () => {
  const fetch = routeFetch(json(controlToken('control-2', later)))

  const sandbox = await client(fetch).create()

  vi.setSystemTime(inFifteenMinutes)
  await Promise.all([sandbox.commands.run('true'), sandbox.commands.run('true')])

  expect(tokenRequests(fetch)).toBe(1)
  expect(lastControlPlaneToken(fetch)).toBe('Bearer control-2')
})

test('keeps the token it holds when a background refresh fails', async () => {
  const fetch = routeFetch(json({ message: 'unavailable' }, 503), json(controlToken('control-2', later)))

  const sandbox = await client(fetch).create()

  vi.setSystemTime(new Date(inFifteenMinutes.getTime() - minutes(4)))
  await sandbox.commands.run('true')
  await settle()

  expect(lastControlPlaneToken(fetch)).toBe('Bearer control-1')

  await sandbox.commands.run('true')
  await settle()

  expect(lastControlPlaneToken(fetch)).toBe('Bearer control-1')
  expect(tokenRequests(fetch)).toBe(2)

  await sandbox.commands.run('true')

  expect(lastControlPlaneToken(fetch)).toBe('Bearer control-2')
})

test('sends the API token to the control plane when the API returns no control token', async () => {
  const fetch = mockFetch(json(payload, 201), commandResult())

  const sandbox = await client(fetch).create()
  await sandbox.commands.run('true')

  expect(callOf(fetch, 1).headers.authorization).toBe('Bearer token')
})
