import type { EdgeFunctionContext, FunctionContext, ServerContext } from './context/context.js'
import type { EnvironmentVariables } from './environment-variables.js'

export type NetlifyGlobal = {
  context: FunctionContext | EdgeFunctionContext | ServerContext | null
  env: EnvironmentVariables
}
