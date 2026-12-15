// We send the visitor to sign in when a response carries this header. Its value
// is the path to bring them back to, or `1` for the page they asked for.
const REDIRECT_TO_SIGN_IN_HEADER = 'x-nf-sign-in'

export interface RedirectToSignInOptions {
  /**
   * The path on this site to bring the visitor back to after they sign in.
   * Defaults to the page they asked for.
   */
  redirectPath?: string
}

export interface RedirectToSignInResponse {
  body: string
  headers: Record<string, string>
  status: number
}

/**
 * Returns a response that sends the visitor to sign in with Netlify. Only
 * members of your team can sign in.
 *
 * ```ts
 * if (!context.user) {
 *   return redirectToSignIn()
 * }
 * ```
 */
export const redirectToSignIn = (options: RedirectToSignInOptions = {}): Response => {
  const { body, headers, status } = getRedirectToSignInResponse(options)

  return new Response(body, { headers, status })
}

/**
 * Returns the status, headers and body of the `redirectToSignIn` response, for
 * runtimes that write to a Node.js response. Throws a `TypeError` when
 * `redirectPath` isn't a path on this site.
 */
export const getRedirectToSignInResponse = (options: RedirectToSignInOptions = {}): RedirectToSignInResponse => ({
  body: 'Sign in with Netlify to view this page.',
  headers: {
    'cache-control': 'private, no-store',
    'content-type': 'text/plain; charset=utf-8',
    [REDIRECT_TO_SIGN_IN_HEADER]: headerValue(options.redirectPath),
  },
  status: 401,
})

const headerValue = (redirectPath: string | undefined): string => {
  if (redirectPath === undefined) {
    return '1'
  }

  // We refuse control characters. URL parsers drop tabs and line breaks, so
  // "/\t/evil.example" would point to another site.
  if (
    !redirectPath.startsWith('/') ||
    redirectPath.startsWith('//') ||
    redirectPath.startsWith('/\\') ||
    /\p{Cc}/u.test(redirectPath)
  ) {
    throw new TypeError(`redirectPath must be a path on this site, such as "/dashboard". Got "${redirectPath}".`)
  }

  // A header can only hold ASCII, so we percent-encode anything else. Existing
  // escapes stay as they are.
  const url = new URL(redirectPath, 'https://netlify.invalid')

  return url.pathname + url.search + url.hash
}
