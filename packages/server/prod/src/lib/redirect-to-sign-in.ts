import type { ServerResponse } from 'node:http'

import {
  getRedirectToSignInResponse,
  redirectToSignIn as createRedirectToSignInResponse,
  type RedirectToSignInOptions,
} from '@netlify/runtime-utils'

export type { RedirectToSignInOptions }

/**
 * Sends the visitor to sign in with Netlify. Only members of your team can
 * sign in. Returns a `Response`, or writes to a Node.js response if you pass
 * one, such as Express's `res`.
 *
 * ```ts
 * if (!getContext().user) {
 *   return redirectToSignIn(res)
 * }
 * ```
 */
export function redirectToSignIn(options?: RedirectToSignInOptions): Response
export function redirectToSignIn(res: ServerResponse, options?: RedirectToSignInOptions): void
export function redirectToSignIn(
  resOrOptions?: ServerResponse | RedirectToSignInOptions,
  options: RedirectToSignInOptions = {},
): Response | void {
  if (!isServerResponse(resOrOptions)) {
    return createRedirectToSignInResponse(resOrOptions)
  }

  const { body, headers, status } = getRedirectToSignInResponse(options)
  resOrOptions.writeHead(status, headers)
  resOrOptions.end(body)
}

const isServerResponse = (value: unknown): value is ServerResponse =>
  typeof (value as ServerResponse | undefined)?.writeHead === 'function'
