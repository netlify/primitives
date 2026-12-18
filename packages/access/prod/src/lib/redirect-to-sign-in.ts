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

/**
 * The parts of a Node.js response we write to, such as Express's `res`.
 */
export interface NodeResponse {
  writeHead(status: number, headers: Record<string, string>): unknown
  end(body: string): unknown
}

/**
 * Sends the visitor to sign in with Netlify. Only members of your team can
 * sign in. Throws a `TypeError` when `redirectPath` isn't a path on this site.
 *
 * Returns a `Response`:
 *
 * ```ts
 * if (!context.user) {
 *   return redirectToSignIn()
 * }
 * ```
 *
 * Or writes to a Node.js response if you pass one, such as Express's `res`:
 *
 * ```ts
 * if (!getContext().user) {
 *   return redirectToSignIn(res)
 * }
 * ```
 */
export function redirectToSignIn(options?: RedirectToSignInOptions): Response
export function redirectToSignIn(res: NodeResponse, options?: RedirectToSignInOptions): void
export function redirectToSignIn(
  resOrOptions?: NodeResponse | RedirectToSignInOptions,
  options: RedirectToSignInOptions = {},
): Response | void {
  if (!isNodeResponse(resOrOptions)) {
    const { body, headers, status } = getResponse(resOrOptions)

    return new Response(body, { headers, status })
  }

  const { body, headers, status } = getResponse(options)
  resOrOptions.writeHead(status, headers)
  resOrOptions.end(body)
}

const isNodeResponse = (value: unknown): value is NodeResponse =>
  typeof (value as NodeResponse | undefined)?.writeHead === 'function'

const getResponse = (options: RedirectToSignInOptions = {}) => ({
  body: 'Sign in with Netlify to view this page.',
  headers: {
    'cache-control': 'private, no-store',
    'content-type': 'text/plain; charset=utf-8',
    [REDIRECT_TO_SIGN_IN_HEADER]: headerValue(options.redirectPath),
  },
  status: 401,
})

const isSitePath = (path: string) => path.startsWith('/') && !path.startsWith('//') && !path.startsWith('/\\')

const headerValue = (redirectPath: string | undefined): string => {
  if (redirectPath === undefined) {
    return '1'
  }

  const error = new TypeError(`redirectPath must be a path on this site, such as "/dashboard". Got "${redirectPath}".`)

  // We refuse control characters. URL parsers drop tabs and line breaks, so
  // "/\t/evil.example" would point to another site.
  if (!isSitePath(redirectPath) || /\p{Cc}/u.test(redirectPath)) {
    throw error
  }

  // A header can only hold ASCII, so we percent-encode anything else. Existing
  // escapes stay as they are.
  const url = new URL(redirectPath, 'https://netlify.invalid')
  const encodedPath = url.pathname + url.search + url.hash

  // Encoding collapses "/./" and "/../", which can turn a path into "//host".
  if (!isSitePath(encodedPath)) {
    throw error
  }

  return encodedPath
}
