import { afterEach, expect, test, vi } from 'vitest'

import { getSandbox } from './get_sandbox.js'
import type { OnStart } from './sandbox.js'
import { callOf, json, mockFetch, payload } from './test_helpers.js'

const controlPlane = `https://${payload.hostname}/.netlify/sandbox`

const options = { siteID: payload.site_id, token: 'token' }

// stateMismatch is the sandbox's answer to a request that required another state.
const stateMismatch = (state: string) => json({ error: `the sandbox is ${state}, not prepared`, state }, 412)

const notPrepared = () => stateMismatch('booted')

const locked = () => stateMismatch('preparing')

const stateSet = (state: string) => json({ state })

const preparationStarted = (id = 'preparation-1') => json({ state: 'preparing', preparation_id: id })

const commandResult = () => json({ exit_code: 0, stdout: 'ok', stderr: '' })

afterEach(() => {
  vi.useRealTimers()
})

test('runs onStart before the first request to a sandbox that getSandbox created', async () => {
  const fetch = mockFetch(
    json(payload, 201),
    notPrepared(),
    preparationStarted(),
    commandResult(),
    stateSet('prepared'),
    json({ processes: [] }),
  )
  const onStart = vi.fn<OnStart>(async (sandbox) => {
    await sandbox.commands.run(['npm', 'install'])
  })

  const sandbox = await getSandbox('build', { ...options, fetch, onStart })

  expect(onStart).not.toHaveBeenCalled()
  expect(fetch).toHaveBeenCalledOnce()

  await sandbox.start()

  expect(onStart).toHaveBeenCalledOnce()
  expect(onStart.mock.calls[0][1]).toEqual({ created: true })

  const start = callOf(fetch, 1)

  expect(start.url).toBe(`${controlPlane}/processes`)
  expect(start.headers['x-netlify-sandbox-require-state']).toBe('prepared')

  const preparing = callOf(fetch, 2)

  expect(preparing.url).toBe(`${controlPlane}/state`)
  expect(preparing.method).toBe('PUT')
  expect(preparing.body).toEqual({ state: 'preparing' })
  expect(preparing.headers['x-netlify-sandbox-require-state']).toBe('booted')

  const hook = callOf(fetch, 3)

  expect(hook.url).toBe(`${controlPlane}/commands`)
  expect(hook.headers['x-netlify-sandbox-require-state']).toBe('preparing:preparation-1')

  const prepared = callOf(fetch, 4)

  expect(prepared.url).toBe(`${controlPlane}/state`)
  expect(prepared.body).toEqual({ state: 'prepared' })
  expect(prepared.headers['x-netlify-sandbox-require-state']).toBe('preparing:preparation-1')

  const again = callOf(fetch, 5)

  expect(again.url).toBe(`${controlPlane}/processes`)
  expect(again.headers['x-netlify-sandbox-require-state']).toBe('prepared')
  expect(fetch).toHaveBeenCalledTimes(6)
})

test("doesn't send requests to a sandbox that getSandbox found", async () => {
  const fetch = mockFetch(json(payload))
  const onStart = vi.fn<OnStart>()

  await getSandbox('build', { ...options, fetch, onStart })

  expect(onStart).not.toHaveBeenCalled()
  expect(fetch).toHaveBeenCalledOnce()
})

test('runs onStart before the request that started the sandbox', async () => {
  const fetch = mockFetch(json(payload), notPrepared(), preparationStarted(), stateSet('prepared'), commandResult())
  const order: string[] = []
  const sandbox = await getSandbox('build', {
    ...options,
    fetch,
    onStart: (_, { created }) => {
      order.push(`onStart created=${String(created)}`)
    },
  })

  const result = await sandbox.commands.run(['ls'])

  order.push('run')

  expect(order).toEqual(['onStart created=false', 'run'])
  expect(result.stdout).toBe('ok')
  expect(callOf(fetch, 4).url).toBe(`${controlPlane}/commands`)
  expect(callOf(fetch, 4).body).toEqual(callOf(fetch, 1).body)
})

test('only passes created to the first run of onStart', async () => {
  const fetch = mockFetch(
    json(payload, 201),
    notPrepared(),
    preparationStarted(),
    stateSet('prepared'),
    json({ processes: [] }),
    notPrepared(),
    preparationStarted(),
    stateSet('prepared'),
    json({ processes: [] }),
  )
  const onStart = vi.fn<OnStart>()
  const sandbox = await getSandbox('build', { ...options, fetch, onStart })

  await sandbox.start()
  await sandbox.start()

  expect(onStart.mock.calls.map(([, context]) => context.created)).toEqual([true, false])
})

test('sets the sandbox back to booted and fails the call when onStart throws', async () => {
  const fetch = mockFetch(json(payload), notPrepared(), preparationStarted(), stateSet('booted'))
  const sandbox = await getSandbox('build', {
    ...options,
    fetch,
    onStart: () => {
      throw new Error('npm install failed')
    },
  })

  await expect(sandbox.commands.run(['ls'])).rejects.toThrow('npm install failed')

  const reset = callOf(fetch, 3)

  expect(reset.url).toBe(`${controlPlane}/state`)
  expect(reset.body).toEqual({ state: 'booted' })
  expect(reset.headers['x-netlify-sandbox-require-state']).toBe('preparing:preparation-1')
  expect(fetch).toHaveBeenCalledTimes(4)
})

test('runs onStart again when the sandbox restarts while it runs', async () => {
  const restarted = () => json({ error: 'the sandbox is booted, not preparing', state: 'booted' }, 412)
  const fetch = mockFetch(
    json(payload, 201),
    notPrepared(),
    preparationStarted(),
    restarted(),
    notPrepared(),
    preparationStarted(),
    commandResult(),
    stateSet('prepared'),
    json({ processes: [] }),
  )
  const onStart = vi.fn<OnStart>(async (sandbox) => {
    await sandbox.commands.run(['npm', 'install'])
  })

  const sandbox = await getSandbox('build', { ...options, fetch, onStart })

  await sandbox.start()

  expect(onStart.mock.calls.map(([, context]) => context.created)).toEqual([true, true])

  const states = fetch.mock.calls
    .map((_, index) => callOf(fetch, index))
    .filter((call) => call.url === `${controlPlane}/state`)
    .map((call) => call.body.state)

  expect(states).toEqual(['preparing', 'preparing', 'prepared'])
  expect(fetch).toHaveBeenCalledTimes(9)
})

test('runs onStart again when the hook catches the error from a restart', async () => {
  const fetch = mockFetch(
    json(payload),
    notPrepared(),
    preparationStarted(),
    json({ error: 'the sandbox is booted, not preparing', state: 'booted' }, 412),
    notPrepared(),
    preparationStarted(),
    commandResult(),
    stateSet('prepared'),
    commandResult(),
  )
  const onStart = vi.fn<OnStart>(async (sandbox) => {
    await sandbox.commands.run(['npm', 'install']).catch(() => {})
  })
  const sandbox = await getSandbox('build', { ...options, fetch, onStart })

  await sandbox.commands.run(['ls'])

  expect(onStart).toHaveBeenCalledTimes(2)
  expect(fetch).toHaveBeenCalledTimes(9)
})

test("sends the hook's stream uploads with the state it requires", async () => {
  const fetch = mockFetch(
    json(payload),
    notPrepared(),
    preparationStarted(),
    new Response(null, { status: 204 }),
    stateSet('prepared'),
    commandResult(),
  )
  const sandbox = await getSandbox('build', {
    ...options,
    fetch,
    onStart: async (hookSandbox) => {
      await hookSandbox.files.write('/root/file.txt', new Blob(['hello']).stream())
    },
  })

  await sandbox.commands.run(['ls'])

  const [, init = {}] = fetch.mock.calls[3]
  const headers = init.headers as Record<string, string>

  expect(headers['x-netlify-sandbox-require-state']).toBe('preparing:preparation-1')
})

test('passes created to the next run of onStart when its preparation ends just before a run finishes', async () => {
  const fetch = mockFetch(
    json(payload, 201),
    notPrepared(),
    preparationStarted('preparation-1'),
    stateMismatch('booted'),
    notPrepared(),
    preparationStarted('preparation-2'),
    stateSet('prepared'),
    commandResult(),
  )
  const onStart = vi.fn<OnStart>()
  const sandbox = await getSandbox('build', { ...options, fetch, onStart })

  await sandbox.commands.run(['ls'])

  expect(onStart.mock.calls.map(([, context]) => context.created)).toEqual([true, true])
  expect(callOf(fetch, 3).headers['x-netlify-sandbox-require-state']).toBe('preparing:preparation-1')
  expect(callOf(fetch, 6).headers['x-netlify-sandbox-require-state']).toBe('preparing:preparation-2')
})

test('waits while another client runs its hook', async () => {
  vi.useFakeTimers({ toFake: ['setTimeout'] })

  const fetch = mockFetch(json(payload), locked(), commandResult())
  const onStart = vi.fn<OnStart>()
  const sandbox = await getSandbox('build', { ...options, fetch, onStart })

  const run = sandbox.commands.run(['ls'])

  await vi.advanceTimersByTimeAsync(1_000)
  await run

  expect(onStart).not.toHaveBeenCalled()
  expect(fetch).toHaveBeenCalledTimes(3)
})

test('waits when another client starts preparing first', async () => {
  vi.useFakeTimers({ toFake: ['setTimeout'] })

  const fetch = mockFetch(json(payload), notPrepared(), locked(), commandResult())
  const onStart = vi.fn<OnStart>()
  const sandbox = await getSandbox('build', { ...options, fetch, onStart })

  const run = sandbox.commands.run(['ls'])

  await vi.advanceTimersByTimeAsync(1_000)
  await run

  expect(onStart).not.toHaveBeenCalled()
  expect(callOf(fetch, 2).url).toBe(`${controlPlane}/state`)
  expect(fetch).toHaveBeenCalledTimes(4)
})

test('sends the request again when the sandbox asks for a retry', async () => {
  const fetch = mockFetch(
    json(payload),
    new Response(JSON.stringify({ error: 'workspace is attached to another actor' }), {
      status: 409,
      headers: { 'retry-after': '0' },
    }),
    commandResult(),
  )
  const sandbox = await getSandbox('build', { ...options, fetch, onStart: vi.fn<OnStart>() })

  await sandbox.commands.run(['ls'])

  expect(fetch).toHaveBeenCalledTimes(3)
})

test("doesn't start onStart for a request whose caller has aborted", async () => {
  const controller = new AbortController()
  const fetch = mockFetch(json(payload, 201))

  fetch.mockImplementationOnce(() => {
    controller.abort(new Error('gave up'))

    return Promise.resolve(notPrepared())
  })

  const onStart = vi.fn<OnStart>()
  const sandbox = await getSandbox('build', { ...options, fetch, onStart })

  await expect(sandbox.commands.run(['ls'], { signal: controller.signal })).rejects.toThrow('gave up')

  expect(onStart).not.toHaveBeenCalled()
  expect(fetch).toHaveBeenCalledTimes(2)
})

test('runs onStart before waitForPort checks the port', async () => {
  const fetch = mockFetch(
    json(payload, 201),
    notPrepared(),
    preparationStarted(),
    stateSet('prepared'),
    json({ ready: true }),
  )
  const onStart = vi.fn<OnStart>()
  const sandbox = await getSandbox('build', { ...options, fetch, onStart })

  await sandbox.waitForPort(3000)

  expect(onStart).toHaveBeenCalledOnce()

  const check = callOf(fetch, 4)

  expect(check.url).toContain('/ports/3000/ready')
  expect(check.headers['x-netlify-sandbox-require-state']).toBe('prepared')
})

test('passes created to the next run of onStart when a run throws', async () => {
  const fetch = mockFetch(
    json(payload, 201),
    notPrepared(),
    preparationStarted(),
    stateSet('booted'),
    notPrepared(),
    preparationStarted(),
    stateSet('prepared'),
    json({ processes: [] }),
  )
  const onStart = vi.fn<OnStart>().mockRejectedValueOnce(new Error('npm install failed'))
  const sandbox = await getSandbox('build', { ...options, fetch, onStart })

  await expect(sandbox.start()).rejects.toThrow('npm install failed')
  await sandbox.start()

  expect(onStart.mock.calls.map(([, context]) => context.created)).toEqual([true, true])
})

const stillStopping = () =>
  new Response(JSON.stringify({ error: 'workspace is attached to another actor' }), {
    status: 409,
    headers: { 'retry-after': '0' },
  })

test('stops retrying after five retries', async () => {
  const fetch = mockFetch(json(payload), ...Array.from({ length: 6 }, stillStopping))
  const sandbox = await getSandbox('build', { ...options, fetch, onStart: vi.fn<OnStart>() })

  await expect(sandbox.commands.run(['ls'])).rejects.toMatchObject({ status: 409 })
  expect(fetch).toHaveBeenCalledTimes(7)
})

test("doesn't retry on a Retry-After that isn't a number of seconds", async () => {
  const fetch = mockFetch(
    json(payload),
    new Response(JSON.stringify({ error: 'conflict' }), {
      status: 409,
      headers: { 'retry-after': 'Wed, 09 Dec 2026 10:00:00 GMT' },
    }),
  )
  const sandbox = await getSandbox('build', { ...options, fetch, onStart: vi.fn<OnStart>() })

  await expect(sandbox.commands.run(['ls'])).rejects.toMatchObject({ status: 409 })
  expect(fetch).toHaveBeenCalledTimes(2)
})

test('retries even when the body of the refused response fails', async () => {
  const brokenBody = new ReadableStream({
    start(controller) {
      controller.error(new Error('connection reset'))
    },
  })
  const fetch = mockFetch(
    json(payload),
    new Response(brokenBody, { status: 409, headers: { 'retry-after': '0' } }),
    commandResult(),
  )
  const sandbox = await getSandbox('build', { ...options, fetch, onStart: vi.fn<OnStart>() })

  await sandbox.commands.run(['ls'])

  expect(fetch).toHaveBeenCalledTimes(3)
})

test('fails on a 409 without a Retry-After', async () => {
  const fetch = mockFetch(json(payload), json({ error: 'conflict' }, 409))
  const sandbox = await getSandbox('build', { ...options, fetch, onStart: vi.fn<OnStart>() })

  await expect(sandbox.commands.run(['ls'])).rejects.toMatchObject({ code: 'conflict' })
})

test("doesn't wait for onStart when uploading a stream", async () => {
  const fetch = mockFetch(json(payload), new Response(null, { status: 204 }))
  const sandbox = await getSandbox('build', { ...options, fetch, onStart: vi.fn<OnStart>() })

  await sandbox.files.write('/root/file.txt', new Blob(['hello']).stream())

  const [, init = {}] = fetch.mock.calls[1]

  expect((init.headers as Record<string, string>)['x-netlify-sandbox-require-state']).toBeUndefined()
})

test("doesn't require a state without onStart", async () => {
  const fetch = mockFetch(json(payload), json({ processes: [] }))
  const sandbox = await getSandbox('build', { ...options, fetch })

  await sandbox.start()

  expect(callOf(fetch, 1).url).toBe(`${controlPlane}/processes`)
  expect(callOf(fetch, 1).headers['x-netlify-sandbox-require-state']).toBeUndefined()
})

test('fails on a 412 without a state', async () => {
  const fetch = mockFetch(json(payload), json({ error: 'precondition failed' }, 412))
  const sandbox = await getSandbox('build', { ...options, fetch, onStart: vi.fn<OnStart>() })

  await expect(sandbox.commands.run(['ls'])).rejects.toMatchObject({ status: 412 })
})
