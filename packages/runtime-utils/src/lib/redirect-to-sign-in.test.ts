import { expect, test } from 'vitest'

import { getRedirectToSignInResponse, redirectToSignIn } from './redirect-to-sign-in.js'

test('`redirectToSignIn` returns a response that asks Netlify for a sign-in', async () => {
  const response = redirectToSignIn()

  expect(response.status).toBe(401)
  expect(response.headers.get('x-nf-sign-in')).toBe('1')
  expect(response.headers.get('cache-control')).toBe('private, no-store')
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
  for (const redirectPath of ['https://example.com/', '//example.com/', '/\\example.com/', 'dashboard']) {
    expect(() => redirectToSignIn({ redirectPath })).toThrow(TypeError)
  }
})

test('`getRedirectToSignInResponse` describes the same response', () => {
  expect(getRedirectToSignInResponse({ redirectPath: '/dashboard' })).toStrictEqual({
    body: 'Sign in with Netlify to view this page.',
    headers: {
      'cache-control': 'private, no-store',
      'content-type': 'text/plain; charset=utf-8',
      'x-nf-sign-in': '/dashboard',
    },
    status: 401,
  })
})
