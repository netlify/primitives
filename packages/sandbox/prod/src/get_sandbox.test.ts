import { afterEach, describe, expect, test, vi } from 'vitest'

import { SandboxConfigMismatchError, SandboxError } from './error.js'
import { deleteSandbox, getSandbox } from './get_sandbox.js'
import { base64, callOf, json, mockFetch, payload } from './test_helpers.js'

const environment = { apiURL: 'https://api.netlify.com', siteID: payload.site_id, token: 'edge-token' }

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('getSandbox', () => {
  test('resolves a sandbox by name', async () => {
    const fetch = mockFetch(json(payload))
    const sandbox = await getSandbox('build', { fetch, siteID: payload.site_id, token: 'token' })

    expect(sandbox.name).toBe('build')
    expect(callOf(fetch, 0).body).toStrictEqual({ name: 'build' })
  })

  test('says whether it created the sandbox', async () => {
    const options = { siteID: payload.site_id, token: 'token' }

    const created = await getSandbox('build', { ...options, fetch: mockFetch(json(payload, 201)) })
    const existing = await getSandbox('build', { ...options, fetch: mockFetch(json(payload)) })

    expect(created.created).toBe(true)
    expect(existing.created).toBe(false)
  })

  test('refuses an empty name, and says to leave it out instead', async () => {
    const fetch = mockFetch()
    const call = getSandbox('', { fetch, siteID: payload.site_id, token: 'token' })

    await expect(call).rejects.toThrow(SandboxError)
    await expect(call).rejects.toThrow(/Leave the name out/)
    expect(fetch).not.toHaveBeenCalled()
  })

  test('sends the resources it was given', async () => {
    const fetch = mockFetch(json({ ...payload, memory_mb: 4096, disk_size_mb: 8192, timeout_s: 600 }))

    await getSandbox('build', {
      fetch,
      siteID: payload.site_id,
      token: 'token',
      memory: 4096,
      diskSize: 8192,
      timeout: 600_000,
      network: { egress: 'deny_all' },
    })

    expect(callOf(fetch, 0).body).toStrictEqual({
      name: 'build',
      memory_mb: 4096,
      disk_size_mb: 8192,
      timeout_s: 600,
      network: { egress: 'deny_all' },
    })
  })

  test('creates a sandbox with a generated name when it has no name', async () => {
    const fetch = mockFetch(json({ ...payload, name: 'sandbox-7f3k2m9xqa' }, 201))

    const sandbox = await getSandbox({ fetch, siteID: payload.site_id, token: 'token', vcpus: 2 })

    expect(callOf(fetch, 0).body).toStrictEqual({ vcpus: 2 })
    expect(sandbox.name).toBe('sandbox-7f3k2m9xqa')
    expect(sandbox.created).toBe(true)
  })

  test('deleteSandbox deletes by name', async () => {
    const fetch = mockFetch(new Response(null, { status: 204 }))

    await deleteSandbox('user:42', { fetch, siteID: payload.site_id, token: 'token' })

    expect(fetch).toHaveBeenCalledTimes(1)
    expect(callOf(fetch, 0).url).toBe(`https://api.netlify.com/api/v1/sites/${payload.site_id}/sandbox/user%3A42`)
    expect(callOf(fetch, 0).method).toBe('DELETE')
  })

  test('deleteSandbox needs a name', async () => {
    const fetch = mockFetch()
    const options = { fetch, siteID: payload.site_id, token: 'token' }
    const call = (name: unknown) => deleteSandbox(name as string, options)

    await expect(call(undefined)).rejects.toMatchObject({ code: 'invalid_request' })
    await expect(call('')).rejects.toMatchObject({ code: 'invalid_request' })
    await expect(call({ name: 'build' })).rejects.toMatchObject({ code: 'invalid_request' })
    expect(fetch).not.toHaveBeenCalled()
  })

  test('deleteSandbox refuses names that URL parsing would resolve as a path', async () => {
    const fetch = mockFetch()
    const options = { fetch, siteID: payload.site_id, token: 'token' }

    await expect(deleteSandbox('..', options)).rejects.toMatchObject({ code: 'invalid_request' })
    await expect(deleteSandbox('.', options)).rejects.toMatchObject({ code: 'invalid_request' })
    expect(fetch).not.toHaveBeenCalled()
  })

  test('creates a sandbox with a generated name when called with nothing', async () => {
    vi.stubEnv('NETLIFY_SANDBOX_CONTEXT', base64(environment))

    const fetch = mockFetch(json({ ...payload, name: 'sandbox-7f3k2m9xqa' }, 201))
    vi.stubGlobal('fetch', fetch)

    const sandbox = await getSandbox()

    expect(callOf(fetch, 0).body).toStrictEqual({})
    expect(sandbox.name).toBe('sandbox-7f3k2m9xqa')
  })

  test('takes the site and token from the environment', async () => {
    vi.stubEnv('NETLIFY_SANDBOX_CONTEXT', base64(environment))

    const fetch = mockFetch(json(payload))
    await getSandbox('build', { fetch })

    const { headers, url } = callOf(fetch, 0)

    expect(url).toBe(`https://api.netlify.com/api/v1/sites/${payload.site_id}/sandbox`)
    expect(headers.authorization).toBe('Bearer edge-token')
  })

  test('refuses to drop resources that disagree with an existing sandbox', async () => {
    const fetch = mockFetch(json(payload))
    const call = getSandbox('build', { fetch, siteID: payload.site_id, token: 'token', memory: 4096, vcpus: 4 })

    await expect(call).rejects.toThrow(SandboxConfigMismatchError)
    await expect(call).rejects.toThrow(/memory is 2048, not the 4096 asked for/)
    await expect(call).rejects.toThrow(/vcpus is 2, not the 4 asked for/)
    await expect(call).rejects.toThrow(/delete this one/)
  })

  test('rounds the timeout up to whole seconds', async () => {
    const fetch = mockFetch(json({ ...payload, timeout_s: 2 }, 201))

    await getSandbox('build', { fetch, siteID: payload.site_id, token: 'token', timeout: 1500 })

    expect(callOf(fetch, 0).body).toStrictEqual({ name: 'build', timeout_s: 2 })
  })

  test('refuses a timeout that is not a positive number', async () => {
    const fetch = mockFetch()

    for (const timeout of [0, -1, Number.NaN, '0s', 'soon']) {
      await expect(
        getSandbox('build', { fetch, siteID: payload.site_id, token: 'token', timeout }),
      ).rejects.toMatchObject({ code: 'invalid_request' })
    }

    expect(fetch).not.toHaveBeenCalled()
  })

  test('sends a timeout given as a string in seconds', async () => {
    const fetch = mockFetch(json({ ...payload, timeout_s: 600 }, 201))

    await getSandbox('build', { fetch, siteID: payload.site_id, token: 'token', timeout: '10m' })

    expect(callOf(fetch, 0).body).toStrictEqual({ name: 'build', timeout_s: 600 })
  })

  test('refuses a sandbox it found with another timeout', async () => {
    const fetch = mockFetch(json(payload))
    const call = getSandbox('build', { fetch, siteID: payload.site_id, token: 'token', timeout: 600_000 })

    await expect(call).rejects.toThrow(/timeout is 28800000, not the 600000 asked for/)
  })

  test('accepts resources that match the sandbox it found', async () => {
    const fetch = mockFetch(json(payload))
    const sandbox = await getSandbox('build', {
      fetch,
      siteID: payload.site_id,
      token: 'token',
      memory: payload.memory_mb,
      vcpus: payload.vcpus,
      timeout: 28_800_000,
    })

    expect(sandbox.memory).toBe(payload.memory_mb)
    expect(sandbox.timeout).toBe(28_800_000)
  })
})
