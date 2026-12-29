import { Client as NeonClient, neon, neonConfig, Pool as NeonPool } from '@neondatabase/serverless'
import ws from 'ws'
import pg from 'pg'
import type { SQL } from 'waddler'
import { waddler as waddlerNeonHttp } from 'waddler/neon-http'
import { waddler as waddlerNeonServerless } from 'waddler/neon-serverless'
import { waddler as waddlerNodePostgres } from 'waddler/node-postgres'

import { getEnvironment } from '@netlify/runtime-utils'

import { MissingDatabaseConnectionError } from './environment.js'
import { withStreaming } from './streaming.js'

type NeonHttpClient = ReturnType<typeof neon>

export interface GetDatabaseOptions {
  connectionString?: string
  debug?: boolean
}

export interface ServerDatabaseConnection {
  driver: 'server'
  sql: SQL
  pool: pg.Pool
  connectionString: string
}

export interface ServerlessDatabaseConnection {
  driver: 'serverless'
  sql: SQL
  pool: NeonPool
  httpClient: NeonHttpClient
  connectionString: string
}

export type DatabaseConnection = ServerDatabaseConnection | ServerlessDatabaseConnection

export function getConnectionString(): string {
  const env = getEnvironment()
  const connectionString = env.get('NETLIFY_DB_URL')

  if (!connectionString) {
    throw new MissingDatabaseConnectionError()
  }

  return connectionString
}

const SSL_MODES_TREATED_AS_VERIFY_FULL = new Set(['prefer', 'require', 'verify-ca'])

// lastSearchParam returns the last value of a query parameter, which is the one
// node-postgres uses when a parameter is repeated.
function lastSearchParam(url: URL, name: string): string | null {
  return url.searchParams.getAll(name).at(-1) ?? null
}

// withExplicitSSLMode replaces `prefer`, `require` and `verify-ca` with
// `verify-full`. node-postgres already treats them as `verify-full`, but logs a
// warning when it sees them.
function withExplicitSSLMode(connectionString: string): string {
  let url: URL

  try {
    url = new URL(connectionString)
  } catch {
    return connectionString
  }

  // `uselibpqcompat=true` gives these modes libpq's meaning, so strings that set
  // it are returned unchanged.
  if (lastSearchParam(url, 'uselibpqcompat') === 'true') {
    return connectionString
  }

  const sslMode = lastSearchParam(url, 'sslmode')

  if (sslMode === null || !SSL_MODES_TREATED_AS_VERIFY_FULL.has(sslMode)) {
    return connectionString
  }

  url.searchParams.set('sslmode', 'verify-full')

  return url.toString()
}

function ensureNeonWebSocket(): void {
  // We can remove this, and the dependency on `ws`, once we stop supporting
  // Node.js 22.

  if (!neonConfig.webSocketConstructor && typeof WebSocket === 'undefined') {
    neonConfig.webSocketConstructor = ws
  }
}

// Returns an HTTP client that lazily loads the connection string from the
// environment and, when it changes, rebuilds the underlying Neon client.
//
// A Proxy is used because the client is both callable (tagged-template queries)
// and carries methods (`query`, `transaction`, `unsafe`).
function createRefreshingHttpClient(readConnectionString: () => string): NeonHttpClient {
  let cachedConnectionString: string | undefined
  let cachedClient: NeonHttpClient | undefined

  const getClient = (): NeonHttpClient => {
    const connectionString = readConnectionString()

    if (connectionString !== cachedConnectionString || cachedClient === undefined) {
      cachedConnectionString = connectionString
      cachedClient = neon(connectionString)
    }

    return cachedClient
  }

  // Construct eagerly so getDatabase() fails fast and the client is warm.
  getClient()

  // The Proxy target is a throwaway callable — it only has to be a callable
  // object for the traps to attach.
  const target = (() => undefined) as unknown as NeonHttpClient

  return new Proxy<NeonHttpClient>(target, {
    apply: (_target, _thisArg, args: unknown[]) => (getClient() as (...callArgs: unknown[]) => unknown)(...args),
    get: (_target, prop, receiver) => {
      const value: unknown = Reflect.get(getClient(), prop, receiver)

      // Data property: nothing to defer, hand back the value as-is.
      if (typeof value !== 'function') {
        return value
      }

      // Method: return a wrapper so the call is deferred to a freshly-resolved
      // client. This is what makes a captured method reference use the updated
      // credentials after rotation.
      return (...args: unknown[]): unknown => {
        const fn = Reflect.get(getClient(), prop, receiver) as (...callArgs: unknown[]) => unknown

        return fn.apply(getClient(), args)
      }
    },
  })
}

export function getDatabase(options: GetDatabaseOptions = {}): DatabaseConnection {
  const env = getEnvironment()
  const { connectionString: override } = options

  const readConnectionString = (): string => {
    const connectionString = override ?? env.get('NETLIFY_DB_URL')
    if (!connectionString) {
      throw new MissingDatabaseConnectionError()
    }

    return connectionString
  }

  const connectionString = readConnectionString()
  const driver = env.get('NETLIFY_DB_DRIVER')

  if (driver === 'serverless') {
    ensureNeonWebSocket()

    const httpClient = createRefreshingHttpClient(readConnectionString)

    // Unlike the stateless HTTP client, a pool holds live, already-authenticated
    // connections, so it can't transparently swap credentials, as that would
    // mean tearing down the pool and interrupting in-flight queries. It stays
    // pinned to the connection string at construction.
    const pool = new NeonPool({ connectionString })

    return {
      driver: 'serverless',
      sql: withStreaming(waddlerNeonHttp({ client: httpClient }), {
        // Not taken from `pool`, which keeps its original credentials after a
        // rotation.
        connect: async () => {
          const client = new NeonClient(readConnectionString())
          await client.connect()

          return {
            client,
            release: async (failure) => {
              const closed = client.end()

              // `end()` never settles on a connection that has already dropped.
              if (!failure) {
                await closed
              }
            },
          }
        },
        createSQL: (client, extensions) => waddlerNeonServerless({ client, extensions }),
      }),
      pool,
      httpClient,
      get connectionString() {
        return readConnectionString()
      },
    }
  }

  // Default ("server"): node-postgres for long-running servers.
  const pool = new pg.Pool({ connectionString: withExplicitSSLMode(connectionString) })

  return {
    driver: 'server',
    sql: withStreaming(waddlerNodePostgres({ client: pool }), {
      connect: async () => {
        const client = await pool.connect()

        return {
          client,
          release: (failure) => {
            client.release(failure)
          },
        }
      },
      createSQL: (client, extensions) => waddlerNodePostgres({ client, extensions }),
    }),
    pool,
    get connectionString() {
      return readConnectionString()
    },
  }
}

export { MissingDatabaseConnectionError }
