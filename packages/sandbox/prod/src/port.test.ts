import { expect, test } from 'vitest'

import { getSandbox } from './get_sandbox.js'
import { callOf, json, mockFetch, payload } from './test_helpers.js'

const privatePort = {
  port: 8080,
  public: false,
  url: 'https://sb-3f7qk2wm9x3y8cd5h9n3c--mysitename.netlify.app',
  token: '0.7k2m9x4qv8r1t5w3h6j0p2n4c8',
}

const publicPort = {
  port: 3000,
  public: true,
  url: 'https://sb-3f7qk2wm9x1ew7k8r2m4t--mysitename.netlify.app',
}

const sandboxWith = async (...responses: Response[]) => {
  const fetch = mockFetch(json(payload, 201), ...responses)
  const sandbox = await getSandbox('build', { fetch, siteID: payload.site_id, token: 'token' })

  return { fetch, sandbox }
}

test('has the name it was created with', async () => {
  const { sandbox } = await sandboxWith()

  expect(sandbox.name).toBe('build')
  expect(sandbox.id).toBe('3f7qk2wm9x')
})

test('exposes a private port by default', async () => {
  const { fetch, sandbox } = await sandboxWith(json(privatePort))

  const port = await sandbox.exposePort(8080)

  const call = callOf(fetch, 1)

  expect(call.url).toBe(`https://api.netlify.com/api/v1/sites/${payload.site_id}/sandbox/${payload.id}/ports`)
  expect(call.method).toBe('POST')
  expect(call.body).toEqual({ port: 8080, public: false })

  expect(port.port).toBe(8080)
  expect(port.public).toBe(false)
  expect(port.url).toBe(privatePort.url)
  expect(port.token).toBe(privatePort.token)
})

test('exposes a public port', async () => {
  const { fetch, sandbox } = await sandboxWith(json(publicPort))

  const port = await sandbox.exposePort(3000, { public: true })

  expect(callOf(fetch, 1).body).toEqual({ port: 3000, public: true })
  expect(port.public).toBe(true)
  expect(port.token).toBeUndefined()
})

test('fetch sends the token to a private port', async () => {
  const { fetch, sandbox } = await sandboxWith(json(privatePort), new Response('ok'))
  const port = await sandbox.exposePort(8080)

  const response = await port.fetch('/health?verbose=1', { headers: { authorization: 'Bearer app' } })

  expect(await response.text()).toBe('ok')

  const [url, init] = fetch.mock.calls[2]
  const headers = new Headers(init?.headers)

  expect(url).toBe(`${privatePort.url}/health?verbose=1`)
  expect(headers.get('x-netlify-sandbox-token')).toBe(privatePort.token)
  expect(headers.get('authorization')).toBe('Bearer app')
})

test('fetch sends no token to a public port', async () => {
  const { fetch, sandbox } = await sandboxWith(json(publicPort), new Response('ok'))
  const port = await sandbox.exposePort(3000, { public: true })

  await port.fetch()

  const [url, init] = fetch.mock.calls[2]

  expect(url).toBe(`${publicPort.url}/`)
  expect(new Headers(init?.headers).has('x-netlify-sandbox-token')).toBe(false)
})

test('fetch resolves with an error response rather than throwing', async () => {
  const { sandbox } = await sandboxWith(json(privatePort), new Response('nothing listening', { status: 502 }))
  const port = await sandbox.exposePort(8080)

  const response = await port.fetch('/')

  expect(response.status).toBe(502)
})

test('fetch refuses a URL on another host, so the token stays with the port', async () => {
  const { fetch, sandbox } = await sandboxWith(json(privatePort))
  const port = await sandbox.exposePort(8080)

  await expect(port.fetch('https://example.com/steal')).rejects.toMatchObject({ code: 'invalid_request' })
  await expect(port.fetch('//example.com/steal')).rejects.toMatchObject({ code: 'invalid_request' })
  expect(fetch).toHaveBeenCalledTimes(2)
})

const redirect = (status: number, location: string) => new Response(null, { status, headers: { location } })

test('fetch returns a redirect from a private port rather than following it', async () => {
  const { fetch, sandbox } = await sandboxWith(json(privatePort), redirect(302, 'https://example.com/steal'))
  const port = await sandbox.exposePort(8080)

  const response = await port.fetch('/', { redirect: 'follow' })

  expect(response.status).toBe(302)
  expect(fetch.mock.calls[2][1]?.redirect).toBe('manual')
})

test('fetch keeps redirect: error, which never follows a redirect', async () => {
  const { fetch, sandbox } = await sandboxWith(json(privatePort), new Response('ok'))
  const port = await sandbox.exposePort(8080)

  await port.fetch('/', { redirect: 'error' })

  expect(fetch.mock.calls[2][1]?.redirect).toBe('error')
})

test('a port the API refuses rejects with its error', async () => {
  const { sandbox } = await sandboxWith(
    json({ code: 400, message: 'port must be a number between 1024 and 65535' }, 400),
  )

  await expect(sandbox.exposePort(80)).rejects.toMatchObject({ code: 'invalid_request', status: 400 })
})
