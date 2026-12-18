import { describe, expect, test } from 'vitest'

import { LocalSignIn } from './index.js'

const signInResponse = (value = '1') =>
  new Response('Sign in with Netlify to view this page.', { status: 401, headers: { 'x-nf-sign-in': value } })

const signIn = async (localSignIn: LocalSignIn, fields: Record<string, string>) => {
  const res = await localSignIn.handleRoute(
    new Request('http://localhost:8888/.netlify/dev/sign-in', {
      method: 'POST',
      body: new URLSearchParams(fields),
    }),
  )

  const cookie = res?.headers.get('set-cookie')?.split(';')[0]

  return { res, cookie }
}

describe('LocalSignIn', () => {
  test('shows the sign-in form with the default user', async () => {
    const localSignIn = new LocalSignIn({
      getDefaultUser: () => Promise.resolve({ id: 'abc123', email: 'jane@example.com' }),
    })
    const res = await localSignIn.handleResponse(new Request('http://localhost:8888/admin?tab=1'), signInResponse())
    const body = await res.text()

    expect(res.status).toBe(401)
    expect(res.headers.get('x-nf-sign-in')).toBeNull()
    expect(res.headers.get('cache-control')).toBe('private, no-store')
    expect(body).toContain('value="jane@example.com"')
    expect(body).toContain('value="abc123"')
    expect(body).toContain('name="redirect" value="/admin?tab=1"')
  })

  test('uses a placeholder user when there is no default', async () => {
    const localSignIn = new LocalSignIn({ getDefaultUser: () => Promise.reject(new Error('offline')) })
    const res = await localSignIn.handleResponse(new Request('http://localhost:8888/'), signInResponse())

    expect(await res.text()).toContain('value="dev@example.com"')
  })

  test('uses the redirect path from the response', async () => {
    const localSignIn = new LocalSignIn()
    const res = await localSignIn.handleResponse(new Request('http://localhost:8888/a'), signInResponse('/dashboard'))

    expect(await res.text()).toContain('name="redirect" value="/dashboard"')
  })

  test('leaves other responses alone', async () => {
    const localSignIn = new LocalSignIn()
    const original = new Response('hello')

    expect(await localSignIn.handleResponse(new Request('http://localhost:8888/'), original)).toBe(original)
  })

  test('signs in with the submitted details and sets the access info', async () => {
    const localSignIn = new LocalSignIn()
    const { res, cookie } = await signIn(localSignIn, { email: 'sam@example.com', id: 'u1', redirect: '/admin' })

    expect(res?.status).toBe(303)
    expect(res?.headers.get('location')).toBe('/admin')
    expect(res?.headers.get('set-cookie')).toContain('Max-Age=3600')

    const headers = new Headers({ cookie: `other=1; ${cookie ?? ''}`, 'x-nf-access-info': 'forged' })
    localSignIn.setAccessInfo(headers)

    const claims = JSON.parse(Buffer.from(headers.get('x-nf-access-info') ?? '', 'base64').toString()) as Record<
      string,
      unknown
    >
    expect(claims.user_id).toBe('u1')
    expect(claims.email).toBe('sam@example.com')
    expect(claims.exp).toBeGreaterThan(Date.now() / 1000)
  })

  test('uses the duration from the form', async () => {
    const localSignIn = new LocalSignIn()
    const { res } = await signIn(localSignIn, { email: 'a@b.c', id: 'u1', redirect: '/', duration: ' 90 ' })

    expect(res?.headers.get('set-cookie')).toMatch(/Max-Age=5400$/)

    const page = await localSignIn.handleResponse(new Request('http://localhost:8888/'), signInResponse())
    expect(await page.text()).toContain('name="duration" type="number" value="90"')
  })

  test.each([
    ['1', 60],
    ['', 3600],
    ['forever', 3600],
    ['1.5', 3600],
    ['0', 3600],
    ['999999999', 400 * 86400],
  ])('turns a duration of "%s" minutes into %i seconds', async (duration, seconds) => {
    const localSignIn = new LocalSignIn()
    const { res } = await signIn(localSignIn, { email: 'a@b.c', id: 'u1', redirect: '/', duration })

    expect(res?.headers.get('set-cookie')).toMatch(new RegExp(`Max-Age=${seconds.toString()}$`))
  })

  test('drops access info the client sent without signing in', () => {
    const localSignIn = new LocalSignIn()
    const headers = new Headers({ 'x-nf-access-info': 'forged' })
    localSignIn.setAccessInfo(headers)

    expect(headers.get('x-nf-access-info')).toBeNull()
  })

  test('pre-fills the form with the last details used', async () => {
    const localSignIn = new LocalSignIn()
    await signIn(localSignIn, { email: 'sam@example.com', id: 'u1', redirect: '/' })

    const res = await localSignIn.handleResponse(new Request('http://localhost:8888/'), signInResponse())

    expect(await res.text()).toContain('value="sam@example.com"')
  })

  test('refuses to redirect to another site', async () => {
    const localSignIn = new LocalSignIn()
    const { res } = await signIn(localSignIn, { email: 'a@b.c', id: 'u1', redirect: '//evil.example' })

    expect(res?.headers.get('location')).toBe('/')
  })

  test('returns a 403 when a signed-in visitor is asked to sign in', async () => {
    const localSignIn = new LocalSignIn()
    const { cookie } = await signIn(localSignIn, { email: 'a@b.c', id: 'u1', redirect: '/' })
    const request = new Request('http://localhost:8888/', { headers: { cookie: cookie ?? '' } })
    const res = await localSignIn.handleResponse(request, signInResponse())

    expect(res.status).toBe(403)
  })

  test('signs out', async () => {
    const localSignIn = new LocalSignIn()
    const res = await localSignIn.handleRoute(new Request('http://localhost:8888/.netlify/dev/sign-out?redirect=/'))

    expect(res?.status).toBe(303)
    expect(res?.headers.get('set-cookie')).toContain('Max-Age=0')
  })

  test('ignores expired sessions', () => {
    const localSignIn = new LocalSignIn()
    const expired = Buffer.from(JSON.stringify({ id: 'u1', email: 'a@b.c', exp: 1 })).toString('base64url')

    expect(localSignIn.getAccessInfo(`nf_dev_user=${expired}`)).toBeUndefined()
  })

  test('ignores other routes', async () => {
    const localSignIn = new LocalSignIn()

    expect(await localSignIn.handleRoute(new Request('http://localhost:8888/.netlify/dev/sign-in'))).toBeUndefined()
    expect(await localSignIn.handleRoute(new Request('http://localhost:8888/'))).toBeUndefined()
  })
})
