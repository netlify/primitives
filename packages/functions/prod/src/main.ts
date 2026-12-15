import { purgeCache as purgeCacheFromCache } from '@netlify/cache'
import type { NetlifyGlobal } from '@netlify/types'

declare global {
  // Using `var` instead of `const` to allow TypeScript declaration merging.
  // Multiple packages can declare the same global with `var`, but `const` cannot be redeclared.
  var Netlify: NetlifyGlobal
}

export { builder } from './lib/builder.js'
export { getContext } from './lib/get_context.js'
/**
 * @deprecated Import `purgeCache` from `@netlify/cache` instead.
 */
export const purgeCache = purgeCacheFromCache
export { redirectToSignIn, type RedirectToSignInOptions } from '@netlify/runtime-utils'
export { schedule } from './lib/schedule.js'
export { stream } from './lib/stream.js'
export { SYNCHRONOUS_FUNCTION_TIMEOUT, BACKGROUND_FUNCTION_TIMEOUT } from './lib/consts.js'
export * from './function/index.js'
