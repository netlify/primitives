import type { EdgeFunctionContext } from '@netlify/types'

export type EdgeFunction = (
  request: Request,
  context: EdgeFunctionContext,
) => Response | Promise<Response> | URL | Promise<URL> | undefined | Promise<void>
