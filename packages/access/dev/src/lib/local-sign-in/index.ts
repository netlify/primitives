import { ACCESS_INFO_HEADER, SIGN_IN_HEADER, SIGN_IN_PATH, SIGN_OUT_PATH } from './constants.js'
import { renderSignedInPage, renderSignInPage } from './pages.js'
import {
  clearSessionCookie,
  createSessionCookie,
  DEFAULT_SESSION_MINUTES,
  getAccessInfo,
  parseMinutes,
  readSession,
  type LocalUser,
} from './session.js'

export { getAccountUser } from './account.js'
export type { LocalUser } from './session.js'

const PLACEHOLDER_USER: LocalUser = { id: 'local-dev-user', email: 'dev@example.com' }

export interface LocalSignInOptions {
  /**
   * Returns the user to pre-fill the sign-in form with, such as the account
   * the Netlify CLI is logged in to. We use a placeholder when it returns
   * nothing or throws.
   */
  getDefaultUser?: () => Promise<LocalUser | undefined>
}

/**
 * Emulates signing in with Netlify during local development. Instead of the
 * real sign-in flow, visitors see a form where they choose the details that
 * end up in `context.user`. We don't verify anything.
 */
export class LocalSignIn {
  #getDefaultUser?: () => Promise<LocalUser | undefined>
  #lastSessionMinutes = DEFAULT_SESSION_MINUTES
  #lastUser?: LocalUser

  constructor(options: LocalSignInOptions = {}) {
    this.#getDefaultUser = options.getDefaultUser
  }

  /**
   * Returns the `x-nf-access-info` value for a request with these cookies, or
   * `undefined` if the visitor hasn't signed in.
   */
  getAccessInfo(cookieHeader: string | null | undefined): string | undefined {
    const session = readSession(cookieHeader)

    return session ? getAccessInfo(session) : undefined
  }

  /**
   * Sets the signed-in user on a request, replacing any value the client sent.
   */
  setAccessInfo(headers: Headers) {
    headers.delete(ACCESS_INFO_HEADER)

    const accessInfo = this.getAccessInfo(headers.get('cookie'))
    if (accessInfo) {
      headers.set(ACCESS_INFO_HEADER, accessInfo)
    }
  }

  /**
   * Reports whether a request is for the sign-in form or the sign-out link.
   * We only read the URL and method, so this works on a request without a body.
   */
  isRoute(request: Request): boolean {
    const { pathname } = new URL(request.url)

    return (pathname === SIGN_IN_PATH && request.method === 'POST') || pathname === SIGN_OUT_PATH
  }

  /**
   * Handles the routes behind the sign-in form and the sign-out link. Returns
   * `undefined` for any other request.
   */
  async handleRoute(request: Request): Promise<Response | undefined> {
    const url = new URL(request.url)

    if (url.pathname === SIGN_IN_PATH && request.method === 'POST') {
      return this.#signIn(request)
    }

    if (url.pathname === SIGN_OUT_PATH) {
      return redirect(safePath(url.searchParams.get('redirect')), clearSessionCookie())
    }

    return undefined
  }

  /**
   * Replaces a response that asks the visitor to sign in with the local
   * sign-in form. Returns any other response as it is.
   */
  async handleResponse(request: Request, response: Response): Promise<Response> {
    const signIn = response.headers.get(SIGN_IN_HEADER)
    if (signIn === null) {
      return response
    }

    // Signing in again would bring the visitor back as the same user. We show
    // a 403 instead, like production does.
    const session = readSession(request.headers.get('cookie'))
    if (session) {
      return htmlResponse(403, renderSignedInPage(session))
    }

    const url = new URL(request.url)
    const redirectPath = signIn === '1' ? url.pathname + url.search : safePath(signIn)
    const user = this.#lastUser ?? (await this.#defaultUser())

    return htmlResponse(401, renderSignInPage(user, this.#lastSessionMinutes, redirectPath))
  }

  async #signIn(request: Request) {
    const form = await request.formData()
    const field = (name: string) => {
      const value = form.get(name)

      return typeof value === 'string' ? value.trim() : ''
    }
    const user = {
      id: field('id') || PLACEHOLDER_USER.id,
      email: field('email') || PLACEHOLDER_USER.email,
    }
    const minutes = parseMinutes(field('duration')) ?? DEFAULT_SESSION_MINUTES

    this.#lastUser = user
    this.#lastSessionMinutes = minutes

    return redirect(safePath(field('redirect')), createSessionCookie(user, minutes))
  }

  async #defaultUser(): Promise<LocalUser> {
    try {
      return (await this.#getDefaultUser?.()) ?? PLACEHOLDER_USER
    } catch {
      return PLACEHOLDER_USER
    }
  }
}

// We only send visitors to paths on this site, as production does.
const safePath = (path: string | null | undefined) => {
  const isSitePath =
    typeof path === 'string' &&
    path.startsWith('/') &&
    !path.startsWith('//') &&
    !path.startsWith('/\\') &&
    !/\p{Cc}/u.test(path)

  return isSitePath ? path : '/'
}

const redirect = (location: string, cookie: string) =>
  new Response(null, {
    status: 303,
    headers: { 'cache-control': 'no-store', location, 'set-cookie': cookie },
  })

const htmlResponse = (status: number, body: string) =>
  new Response(body, {
    status,
    headers: { 'cache-control': 'private, no-store', 'content-type': 'text/html; charset=utf-8' },
  })
