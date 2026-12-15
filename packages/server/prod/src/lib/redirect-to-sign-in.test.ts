import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'

import { expect, test } from 'vitest'

import { redirectToSignIn } from '../main.js'

test('`redirectToSignIn` returns a response that asks Netlify for a sign-in', async () => {
  const response = redirectToSignIn()

  expect(response.status).toBe(401)
  expect(response.headers.get('x-nf-sign-in')).toBe('1')
  expect(response.headers.get('cache-control')).toBe('private, no-store')
  expect(await response.text()).toBe('Sign in with Netlify to view this page.')
})

test('`redirectToSignIn` writes the same response to a Node.js response', async () => {
  const server = createServer((_, res) => {
    redirectToSignIn(res)
  })
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))

  try {
    const { port } = server.address() as AddressInfo
    const response = await fetch(`http://127.0.0.1:${String(port)}/admin`)

    expect(response.status).toBe(401)
    expect(response.headers.get('x-nf-sign-in')).toBe('1')
    expect(response.headers.get('cache-control')).toBe('private, no-store')
    expect(await response.text()).toBe('Sign in with Netlify to view this page.')
  } finally {
    await new Promise((resolve) => server.close(resolve))
  }
})

test('`redirectToSignIn` brings the visitor back to the path it is given', async () => {
  expect(redirectToSignIn({ redirectPath: '/dashboard' }).headers.get('x-nf-sign-in')).toBe('/dashboard')

  const server = createServer((_, res) => {
    redirectToSignIn(res, { redirectPath: '/dashboard' })
  })
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))

  try {
    const { port } = server.address() as AddressInfo
    const response = await fetch(`http://127.0.0.1:${String(port)}/login`)

    expect(response.status).toBe(401)
    expect(response.headers.get('x-nf-sign-in')).toBe('/dashboard')
  } finally {
    await new Promise((resolve) => server.close(resolve))
  }
})

test("`redirectToSignIn` writes a redirect path that isn't ASCII to a Node.js response", async () => {
  const server = createServer((_, res) => {
    redirectToSignIn(res, { redirectPath: '/账户' })
  })
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))

  try {
    const { port } = server.address() as AddressInfo
    const response = await fetch(`http://127.0.0.1:${String(port)}/login`)

    expect(response.status).toBe(401)
    expect(response.headers.get('x-nf-sign-in')).toBe('/%E8%B4%A6%E6%88%B7')
  } finally {
    await new Promise((resolve) => server.close(resolve))
  }
})
