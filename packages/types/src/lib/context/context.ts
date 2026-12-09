import { Cookies } from './cookies.js'
import { Geo } from './geo.js'
import { NetlifyUser } from './netlify-user.js'
import { Server } from './server.js'
import { Site } from './site.js'

interface NextOptions {
  sendConditionalRequest?: boolean
}

interface Deploy {
  context: string
  id: string
  published: boolean
  skewProtectionToken?: string
}

interface BaseContext {
  account: {
    id: string
  }
  cookies: Cookies
  deploy: Deploy
  geo: Geo
  ip: string
  requestId: string
  server: Server
  site: Site
  url: URL

  /**
   * The Netlify user who passed SSO site protection for this request.
   */
  user?: NetlifyUser

  waitUntil: (promise: Promise<unknown>) => void
}

// Undocumented members kept for backwards compatibility.
interface LegacyContext {
  /**
   * @deprecated Use `Response.json()` instead.
   */
  json: (input: unknown) => Response

  /**
   * @deprecated Use `console.log()` instead.
   */
  log: {
    (...data: any[]): void
    (message?: any, ...optionalParams: any[]): void
  }

  /**
   * @deprecated Use a `URL` object instead: https://ntl.fyi/edge-rewrite
   */
  rewrite(url: string | URL): Promise<Response>
}

type DeployWithBranch = Deploy & {
  branch?: string
}

/** {@link https://docs.netlify.com/build/functions/api/#context-object} */
export interface FunctionContext extends BaseContext, LegacyContext {
  deploy: DeployWithBranch
  params: Record<string, string>
}

/** {@link https://docs.netlify.com/build/edge-functions/api/#netlify-specific-context-object} */
export interface EdgeFunctionContext extends BaseContext, LegacyContext {
  next(options?: NextOptions): Promise<Response>

  /**
   * @param request `Request` to be passed down the request chain. Defaults to the original `request` object passed into the Edge Function.
   */
  next(request: Request, options?: NextOptions): Promise<Response>

  params: Record<string, string>
}

/** {@link https://docs.netlify.com/build/server/api/#context} */
export interface ServerContext extends BaseContext, LegacyContext {
  deploy: DeployWithBranch
  params: Record<string, string>
}

/** Members of every kind of compute. Prefer the type of the one you're writing. */
export type Context = FunctionContext & EdgeFunctionContext & ServerContext
