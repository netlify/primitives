import { expect, test } from 'vitest'

import * as main from './main.js'

test('Main file exports only the runtime helpers', () => {
  expect(Object.keys(main)).toStrictEqual(['redirectToSignIn'])
})

test('`redirectToSignIn` returns a response that asks Netlify for a sign-in', async () => {
  const response = main.redirectToSignIn()

  expect(response.status).toBe(401)
  expect(response.headers.get('x-nf-sign-in')).toBe('1')
  expect(response.headers.get('cache-control')).toBe('private, no-store')
  expect(await response.text()).toBe('Sign in with Netlify to view this page.')
})
