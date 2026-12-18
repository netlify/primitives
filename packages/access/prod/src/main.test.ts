import { createServer, type RequestListener } from 'node:http'
import type { AddressInfo } from 'node:net'

import { expect, test } from 'vitest'

import { redirectToSignIn } from './main.js'

const fetchFromServer = async (listener: RequestListener) => {
  const server = createServer(listener)
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))

  try {
    const { port } = server.address() as AddressInfo
    const response = await fetch(`http://127.0.0.1:${String(port)}/admin`)

    return { body: await response.text(), headers: response.headers, status: response.status }
  } finally {
    await new Promise((resolve) => server.close(resolve))
  }
}

test('`redirectToSignIn` returns a response that asks Netlify for a sign-in', async () => {
  const response = redirectToSignIn()

  expect(response.status).toBe(401)
  expect(response.headers.get('x-nf-sign-in')).toBe('1')
  expect(response.headers.get('cache-control')).toBe('private, no-store')
  expect(response.headers.get('content-type')).toBe('text/plain; charset=utf-8')
  expect(await response.text()).toBe('Sign in with Netlify to view this page.')
})

test('`redirectToSignIn` returns a fresh response each time, since a body can only be read once', () => {
  expect(redirectToSignIn()).not.toBe(redirectToSignIn())
})

test('`redirectToSignIn` brings the visitor back to the path it is given', () => {
  const response = redirectToSignIn({ redirectPath: '/dashboard?tab=billing' })

  expect(response.headers.get('x-nf-sign-in')).toBe('/dashboard?tab=billing')
})

test('`redirectToSignIn` refuses a redirect path that leaves the site', () => {
  for (const redirectPath of [
    'https://example.com/',
    '//example.com/',
    '/\\example.com/',
    'dashboard',
    '/.//example.com/',
    '/a/..//example.com/',
    '/%2e//example.com/',
  ]) {
    expect(() => redirectToSignIn({ redirectPath })).toThrow(TypeError)
  }
})

test('`redirectToSignIn` refuses a redirect path with control characters', () => {
  for (const redirectPath of ['/\t/example.com/', '/a\nb', '/a\rb', '/a\u0000b']) {
    expect(() => redirectToSignIn({ redirectPath })).toThrow(TypeError)
  }
})

test("`redirectToSignIn` percent-encodes a redirect path that isn't ASCII", () => {
  expect(redirectToSignIn({ redirectPath: '/账户?tab=账单' }).headers.get('x-nf-sign-in')).toBe(
    '/%E8%B4%A6%E6%88%B7?tab=%E8%B4%A6%E5%8D%95',
  )
  expect(redirectToSignIn({ redirectPath: '/caf%C3%A9?next=%2Fhome' }).headers.get('x-nf-sign-in')).toBe(
    '/caf%C3%A9?next=%2Fhome',
  )
})

test('`redirectToSignIn` writes the same response to a Node.js response', async () => {
  const response = await fetchFromServer((_, res) => {
    redirectToSignIn(res)
  })

  expect(response.status).toBe(401)
  expect(response.headers.get('x-nf-sign-in')).toBe('1')
  expect(response.headers.get('cache-control')).toBe('private, no-store')
  expect(response.headers.get('content-type')).toBe('text/plain; charset=utf-8')
  expect(response.body).toBe('Sign in with Netlify to view this page.')
})

test('`redirectToSignIn` writes the redirect path to a Node.js response', async () => {
  const response = await fetchFromServer((_, res) => {
    redirectToSignIn(res, { redirectPath: '/账户' })
  })

  expect(response.status).toBe(401)
  expect(response.headers.get('x-nf-sign-in')).toBe('/%E8%B4%A6%E6%88%B7')
})
