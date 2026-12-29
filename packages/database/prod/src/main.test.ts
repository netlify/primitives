import { EventEmitter } from 'node:events'

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

import { getConnectionString, getDatabase, MissingDatabaseConnectionError } from './main.js'

const {
  mockWaddlerNodePostgres,
  mockWaddlerNeonHttp,
  mockWaddlerNeonServerless,
  mockPgPool,
  mockNeonClient,
  mockNeonPool,
  mockNeon,
  mockNeonConfig,
} = vi.hoisted(() => {
  const createSQL = (driver: string) =>
    Object.assign(() => ({ toSQL: () => ({ sql: 'SELECT 1', params: [] }) }), { driver })

  return {
    mockWaddlerNodePostgres: vi.fn().mockReturnValue(createSQL('node-postgres')),
    mockWaddlerNeonHttp: vi.fn().mockReturnValue(createSQL('neon-http')),
    mockWaddlerNeonServerless: vi.fn(),
    mockPgPool: vi.fn(),
    mockNeonClient: vi.fn(),
    mockNeonPool: vi.fn(),
    mockNeon: vi.fn().mockReturnValue('neon-http-client'),
    mockNeonConfig: {},
  }
})

vi.mock('waddler/node-postgres', () => ({
  waddler: mockWaddlerNodePostgres,
}))

vi.mock('waddler/neon-http', () => ({
  waddler: mockWaddlerNeonHttp,
}))

vi.mock('waddler/neon-serverless', () => ({
  waddler: mockWaddlerNeonServerless,
}))

vi.mock('pg', () => ({
  default: { Pool: mockPgPool },
}))

vi.mock('@neondatabase/serverless', () => ({
  Client: mockNeonClient,
  Pool: mockNeonPool,
  neon: mockNeon,
  neonConfig: mockNeonConfig,
}))

vi.mock('ws', () => ({
  default: function MockWebSocket() {},
}))

const CONNECTION_STRING = 'postgres://user:pass@localhost:5432/mydb'
const OTHER_CONNECTION_STRING = 'postgres://other:pass@localhost:5432/otherdb'

describe('getDatabase', () => {
  const originalEnv = process.env

  beforeEach(() => {
    process.env = { ...originalEnv }
    delete process.env.NETLIFY_DB_URL
    delete process.env.NETLIFY_DB_DRIVER
  })

  afterEach(() => {
    process.env = originalEnv
    vi.clearAllMocks()
  })

  it('throws MissingDatabaseConnectionError when no connection string is available', () => {
    expect(() => getDatabase()).toThrow(MissingDatabaseConnectionError)
    expect(() => getDatabase()).toThrow(
      'The environment has not been configured to use Netlify Database. You must supply the `connectionString` option when calling `getDatabase()`. See https://ntl.fyi/database-environment for details.',
    )
  })

  it('returns an object with sql, pool, and connectionString using node-postgres by default', () => {
    process.env.NETLIFY_DB_URL = CONNECTION_STRING

    const result = getDatabase()

    expect(mockPgPool).toHaveBeenCalledWith({ connectionString: CONNECTION_STRING })
    expect(mockWaddlerNodePostgres).toHaveBeenCalledWith({ client: expect.any(Object) })
    expect(mockWaddlerNeonHttp).not.toHaveBeenCalled()
    expect(mockNeonPool).not.toHaveBeenCalled()
    expect(result).toEqual({
      driver: 'server',
      sql: expect.objectContaining({ driver: 'node-postgres' }),
      pool: expect.any(Object),
      connectionString: CONNECTION_STRING,
    })
  })

  it('uses node-postgres when NETLIFY_DB_DRIVER is "server"', () => {
    process.env.NETLIFY_DB_URL = CONNECTION_STRING
    process.env.NETLIFY_DB_DRIVER = 'server'

    const result = getDatabase()

    expect(mockWaddlerNodePostgres).toHaveBeenCalled()
    expect(mockWaddlerNeonHttp).not.toHaveBeenCalled()
    expect(result.connectionString).toBe(CONNECTION_STRING)
  })

  it('uses neon-http for sql and neon Pool for pool when NETLIFY_DB_DRIVER is "serverless"', () => {
    process.env.NETLIFY_DB_URL = CONNECTION_STRING
    process.env.NETLIFY_DB_DRIVER = 'serverless'

    const result = getDatabase()

    expect(mockWaddlerNeonHttp).toHaveBeenCalledWith({ client: expect.any(Function) })
    expect(mockNeonPool).toHaveBeenCalledWith({ connectionString: CONNECTION_STRING })
    expect(mockWaddlerNodePostgres).not.toHaveBeenCalled()
    expect(mockPgPool).not.toHaveBeenCalled()
    expect(mockNeon).toHaveBeenCalledWith(CONNECTION_STRING)
    expect(result).toEqual({
      driver: 'serverless',
      sql: expect.objectContaining({ driver: 'neon-http' }),
      pool: expect.any(Object),
      httpClient: expect.any(Function),
      connectionString: CONNECTION_STRING,
    })
  })

  it('sets neonConfig.webSocketConstructor from ws when WebSocket is not globally available', () => {
    process.env.NETLIFY_DB_URL = CONNECTION_STRING
    process.env.NETLIFY_DB_DRIVER = 'serverless'
    delete mockNeonConfig.webSocketConstructor

    const originalWebSocket = globalThis.WebSocket
    // @ts-expect-error — removing global to simulate older Node
    delete globalThis.WebSocket

    try {
      getDatabase()
      expect(mockNeonConfig.webSocketConstructor).toBeDefined()
    } finally {
      globalThis.WebSocket = originalWebSocket
    }
  })

  it('does not override neonConfig.webSocketConstructor if already set', () => {
    process.env.NETLIFY_DB_URL = CONNECTION_STRING
    process.env.NETLIFY_DB_DRIVER = 'serverless'
    const existingWs = function ExistingWebSocket() {}
    mockNeonConfig.webSocketConstructor = existingWs

    getDatabase()

    expect(mockNeonConfig.webSocketConstructor).toBe(existingWs)
  })

  it('allows override via connectionString option', () => {
    process.env.NETLIFY_DB_URL = CONNECTION_STRING

    const result = getDatabase({ connectionString: OTHER_CONNECTION_STRING })

    expect(mockPgPool).toHaveBeenCalledWith({ connectionString: OTHER_CONNECTION_STRING })
    expect(result.connectionString).toBe(OTHER_CONNECTION_STRING)
  })

  it('uses NETLIFY_DB_URL environment variable', () => {
    process.env.NETLIFY_DB_URL = CONNECTION_STRING

    const result = getDatabase()

    expect(mockPgPool).toHaveBeenCalledWith({ connectionString: CONNECTION_STRING })
    expect(result.connectionString).toBe(CONNECTION_STRING)
  })

  it.each(['prefer', 'require', 'verify-ca'])('passes sslmode=%s to node-postgres as verify-full', (sslMode) => {
    const connectionString = `postgres://user:pass@ep-example-pooler.neon.tech/mydb?sslmode=${sslMode}&channel_binding=require`
    process.env.NETLIFY_DB_URL = connectionString

    const result = getDatabase()

    expect(mockPgPool).toHaveBeenCalledWith({
      connectionString:
        'postgres://user:pass@ep-example-pooler.neon.tech/mydb?sslmode=verify-full&channel_binding=require',
    })
    expect(result.connectionString).toBe(connectionString)
  })

  it.each([
    [
      'postgres://user:pass@localhost:5432/mydb?uselibpqcompat=false&sslmode=require',
      'postgres://user:pass@localhost:5432/mydb?uselibpqcompat=false&sslmode=verify-full',
    ],
    [
      'postgres://user:pass@localhost:5432/mydb?sslmode=disable&sslmode=require',
      'postgres://user:pass@localhost:5432/mydb?sslmode=verify-full',
    ],
  ])('rewrites %s to verify-full', (connectionString, expected) => {
    process.env.NETLIFY_DB_URL = connectionString

    getDatabase()

    expect(mockPgPool).toHaveBeenCalledWith({ connectionString: expected })
  })

  it.each([
    'postgres://user:pass@localhost:5432/mydb?sslmode=require&sslmode=disable',
    'postgres://user:pass@localhost:5432/mydb?uselibpqcompat=false&uselibpqcompat=true&sslmode=require',
    'postgres://user:pass@localhost:5432/mydb?sslmode=disable',
    'postgres://user:pass@localhost:5432/mydb?sslmode=no-verify',
    'postgres://user:pass@localhost:5432/mydb?sslmode=verify-full',
    'postgres://user:pass@localhost:5432/mydb?uselibpqcompat=true&sslmode=require',
    'socket:/var/run/postgresql?db=mydb',
    'not a url',
  ])('passes %s to node-postgres unchanged', (connectionString) => {
    process.env.NETLIFY_DB_URL = connectionString

    getDatabase()

    expect(mockPgPool).toHaveBeenCalledWith({ connectionString })
  })

  it('passes sslmode=require to the serverless driver unchanged', () => {
    const connectionString = 'postgres://user:pass@ep-example-pooler.neon.tech/mydb?sslmode=require'
    process.env.NETLIFY_DB_URL = connectionString
    process.env.NETLIFY_DB_DRIVER = 'serverless'

    getDatabase()

    expect(mockNeonPool).toHaveBeenCalledWith({ connectionString })
  })

  it('re-resolves NETLIFY_DB_URL on use so rotated credentials take effect', () => {
    process.env.NETLIFY_DB_URL = CONNECTION_STRING
    process.env.NETLIFY_DB_DRIVER = 'serverless'
    // Return a callable (with the connection string attached) so the httpClient
    // Proxy can be invoked.
    mockNeon.mockImplementation((connectionString: string) => Object.assign(() => undefined, { connectionString }))

    // A connection obtained once, as with the common module-scope pattern.
    const db = getDatabase()
    expect(db.connectionString).toBe(CONNECTION_STRING)
    expect(mockNeon).toHaveBeenLastCalledWith(CONNECTION_STRING)

    // Credentials rotate: NETLIFY_DB_URL is refreshed with a new value.
    process.env.NETLIFY_DB_URL = OTHER_CONNECTION_STRING

    // The live connection string reflects the rotation immediately...
    expect(db.connectionString).toBe(OTHER_CONNECTION_STRING)

    // ...and the next query rebuilds the underlying client for the new
    // credentials instead of reusing the stale one.
    expect(db.driver).toBe('serverless')
    if (db.driver !== 'serverless')
      return // The real call signature is tagged-template only; cast to invoke it with a
      // plain string in the test, which is all the apply trap needs.
    ;(db.httpClient as unknown as (query: string) => unknown)('select 1')
    expect(mockNeon).toHaveBeenLastCalledWith(OTHER_CONNECTION_STRING)
  })

  it('streams over a pooled connection with node-postgres', async () => {
    const connect = vi.fn().mockRejectedValue(new Error('stop before querying'))
    mockPgPool.mockImplementation(function () {
      return { connect }
    })
    process.env.NETLIFY_DB_URL = CONNECTION_STRING

    await expect(getDatabase().sql`SELECT 1`.stream().next()).rejects.toThrow('Failed query')

    expect(connect).toHaveBeenCalledOnce()
    expect(mockNeonClient).not.toHaveBeenCalled()
  })

  it('streams over a new connection that uses rotated credentials when serverless', async () => {
    mockNeonClient.mockImplementation(function () {
      return { connect: vi.fn().mockRejectedValue(new Error('stop before querying')) }
    })
    process.env.NETLIFY_DB_URL = CONNECTION_STRING
    process.env.NETLIFY_DB_DRIVER = 'serverless'
    const db = getDatabase()
    process.env.NETLIFY_DB_URL = OTHER_CONNECTION_STRING

    await expect(db.sql`SELECT 1`.stream().next()).rejects.toThrow('Failed query')

    expect(mockNeonClient).toHaveBeenCalledExactlyOnceWith(OTHER_CONNECTION_STRING)
  })

  it('closes a failed serverless connection without waiting for it', async () => {
    const failure = new Error('Connection terminated unexpectedly')
    const client = Object.assign(new EventEmitter(), {
      connect: vi.fn().mockResolvedValue(undefined),
      // The Neon client never settles `end()` on a dropped connection.
      end: vi.fn(() => new Promise(() => undefined)),
    })
    mockNeonClient.mockImplementation(function () {
      return client
    })
    mockWaddlerNeonServerless.mockReturnValue(() => ({
      append: vi.fn(),
      stream: async function* () {
        yield await Promise.resolve({ id: 1 })
      },
    }))
    process.env.NETLIFY_DB_URL = CONNECTION_STRING
    process.env.NETLIFY_DB_DRIVER = 'serverless'
    const rows = getDatabase().sql`SELECT 1`.stream()

    await rows.next()
    client.emit('error', failure)

    await expect(rows.next()).rejects.toMatchObject({ cause: failure })
    expect(client.end).toHaveBeenCalledOnce()
  })
})

describe('getConnectionString', () => {
  const originalEnv = process.env

  beforeEach(() => {
    process.env = { ...originalEnv }
    delete process.env.NETLIFY_DB_URL
  })

  afterEach(() => {
    process.env = originalEnv
  })

  it('returns the connection string from NETLIFY_DB_URL', () => {
    process.env.NETLIFY_DB_URL = CONNECTION_STRING

    expect(getConnectionString()).toBe(CONNECTION_STRING)
  })

  it('throws MissingDatabaseConnectionError when NETLIFY_DB_URL is not set', () => {
    expect(() => getConnectionString()).toThrow(MissingDatabaseConnectionError)
  })
})
