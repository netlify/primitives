import { EventEmitter } from 'node:events'
import { Readable } from 'node:stream'

import { describe, expect, it, vi } from 'vitest'
import { waddler } from 'waddler/node-postgres'

import { withStreaming } from './streaming.js'

interface User {
  id: number
}

const USERS: User[] = [{ id: 1 }, { id: 2 }, { id: 3 }]
const CONNECTION_STRING = 'postgres://user:pass@localhost:5432/mydb'

const createClient = (createRows: () => Readable = () => Readable.from(USERS)) =>
  Object.assign(new EventEmitter(), { query: vi.fn(createRows) })

const setup = (client = createClient()) => {
  const release = vi.fn()
  const connect = vi.fn().mockResolvedValue({ client, release })
  const sql = withStreaming(waddler(CONNECTION_STRING), {
    connect,
    createSQL: (streamClient, extensions) => waddler({ client: streamClient as never, extensions }),
  })

  return { client, connect, release, sql }
}

interface SubmittedStream {
  callback: (error: Error | null) => void
  cursor: { text: string; values: unknown[] }
}

const getQueryStream = (client: ReturnType<typeof createClient>): SubmittedStream => {
  const [[stream]] = client.query.mock.calls as unknown as [[SubmittedStream]]

  return stream
}

const collect = async <T>(rows: AsyncIterable<T>): Promise<T[]> => {
  const result: T[] = []

  for await (const row of rows) {
    result.push(row)
  }

  return result
}

describe('withStreaming', () => {
  it('yields every row from `stream()` and releases the connection', async () => {
    const { release, sql } = setup()

    expect(await collect(sql<User>`SELECT * FROM users`.stream())).toEqual(USERS)
    expect(release).toHaveBeenCalledOnce()
  })

  it('groups rows by the requested size in `chunked()`', async () => {
    const { release, sql } = setup()

    expect(await collect(sql<User>`SELECT * FROM users`.chunked(2))).toEqual([USERS.slice(0, 2), USERS.slice(2)])
    expect(release).toHaveBeenCalledOnce()
  })

  it.each(['stream', 'chunked'] as const)(
    'releases the connection when the caller leaves `%s()` early',
    async (method) => {
      const { release, sql } = setup()

      for await (const _ of sql<User>`SELECT * FROM users`[method]()) {
        break
      }

      expect(release).toHaveBeenCalledOnce()
    },
  )

  it('releases the connection and exposes the original error when the query fails', async () => {
    const failure = new Error('canceling statement due to statement timeout')
    const { release, sql } = setup(
      createClient(
        () =>
          new Readable({
            objectMode: true,
            read() {
              this.destroy(failure)
            },
          }),
      ),
    )

    await expect(collect(sql`SELECT * FROM users`.stream())).rejects.toMatchObject({
      message: expect.stringContaining('Failed query: SELECT * FROM users'),
      cause: failure,
    })
    expect(release).toHaveBeenCalledOnce()
  })

  it('reports a failed connection in the same way as a failed query', async () => {
    const failure = new Error('connection refused')
    const { connect, release, sql } = setup()
    connect.mockRejectedValue(failure)

    await expect(collect(sql`SELECT ${1}`.stream())).rejects.toMatchObject({
      message: expect.stringContaining('Failed query: SELECT $1'),
      cause: failure,
    })
    expect(release).not.toHaveBeenCalled()
  })

  it('fails instead of waiting forever when the connection drops during a read', async () => {
    const failure = new Error('Connection terminated unexpectedly')
    // pg-query-stream never settles a read on a dropped connection.
    const { client, release, sql } = setup(
      createClient(() => new Readable({ objectMode: true, read: () => undefined })),
    )

    const rows = collect(sql`SELECT * FROM users`.stream())
    await vi.waitFor(() => {
      expect(client.query).toHaveBeenCalled()
    })
    client.emit('error', failure)

    await expect(rows).rejects.toMatchObject({
      message: expect.stringContaining('Failed query: SELECT * FROM users'),
      cause: failure,
    })
    expect(release).toHaveBeenCalledOnce()
  })

  it('fails on the next read when the connection drops between reads', async () => {
    const failure = new Error('Connection terminated unexpectedly')
    const { client, release, sql } = setup()
    const rows = sql<User>`SELECT * FROM users`.stream()

    await expect(rows.next()).resolves.toEqual({ done: false, value: USERS[0] })
    client.emit('error', failure)

    await expect(rows.next()).rejects.toMatchObject({ cause: failure })
    expect(release).toHaveBeenCalledOnce()
  })

  it('tells `release` that the connection dropped, and keeps handling its errors', async () => {
    const failure = new Error('Connection terminated unexpectedly')
    const { client, release, sql } = setup()
    const rows = sql<User>`SELECT * FROM users`.stream()

    await rows.next()
    client.emit('error', failure)
    await expect(rows.next()).rejects.toMatchObject({ cause: failure })

    expect(release).toHaveBeenCalledExactlyOnceWith(failure)
    // An `error` event without a listener throws.
    expect(() => client.emit('error', failure)).not.toThrow()
  })

  it('stops when the connection drops while an early exit closes the stream', async () => {
    const failure = new Error('Connection terminated unexpectedly')
    const { client, release, sql } = setup(
      createClient(() =>
        Object.assign(Readable.from(USERS), {
          // pg-query-stream never finishes closing on a dropped connection.
          _destroy: () => {
            client.emit('error', failure)
          },
        }),
      ),
    )

    for await (const _ of sql<User>`SELECT * FROM users`.stream()) {
      break
    }

    expect(release).toHaveBeenCalledExactlyOnceWith(failure)
  })

  // With `query_timeout` set, both clients wrap the query's `callback`. They call
  // it with an error on a timeout, and with `null` when the query finishes.
  it('fails right away when the query times out during a read', async () => {
    const failure = new Error('Query read timeout')
    const { client, release, sql } = setup(
      createClient(() => new Readable({ objectMode: true, read: () => undefined })),
    )

    const rows = collect(sql`SELECT * FROM users`.stream())
    await vi.waitFor(() => {
      expect(client.query).toHaveBeenCalled()
    })
    getQueryStream(client).callback(failure)

    await expect(rows).rejects.toMatchObject({
      message: expect.stringContaining('Failed query: SELECT * FROM users'),
      cause: failure,
    })
    expect(release).toHaveBeenCalledExactlyOnceWith(failure)
  })

  it('keeps yielding rows after the client reports that the query finished', async () => {
    const { client, release, sql } = setup()
    const rows = sql<User>`SELECT * FROM users`.stream()

    await rows.next()
    getQueryStream(client).callback(null)

    expect(await collect(rows)).toEqual(USERS.slice(1))
    expect(release).toHaveBeenCalledExactlyOnceWith(undefined)
  })

  it('removes its listener from the client when it finishes', async () => {
    const { client, sql } = setup()

    await collect(sql`SELECT * FROM users`.stream())

    expect(client.listenerCount('error')).toBe(0)
  })

  it('streams the full query, including parameters and appended parts', async () => {
    const { client, sql } = setup()
    const minID = 1
    const maxID = 9
    const query = sql`SELECT * FROM users WHERE id > ${minID}`
    query.append(sql` AND id < ${maxID}`)

    await collect(query.stream())

    const stream = getQueryStream(client)
    expect(stream.cursor.text).toBe('SELECT * FROM users WHERE id > $1 AND id < $2')
    expect(stream.cursor.values).toEqual([String(minID), String(maxID)])
  })

  it('streams without a Node.js `global`, as in Edge Functions', async () => {
    const { sql } = setup()
    vi.stubGlobal('global', undefined)

    try {
      expect(await collect(sql<User>`SELECT * FROM users`.stream())).toEqual(USERS)
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('does not connect until the rows are read', () => {
    const { connect, sql } = setup()

    sql`SELECT * FROM users`.stream()

    expect(connect).not.toHaveBeenCalled()
  })

  it('keeps the `sql` helpers', () => {
    const { sql } = setup()

    expect(sql`SELECT * FROM ${sql.identifier('users')} ${sql.raw('LIMIT 1')}`.toSQL().sql).toBe(
      'SELECT * FROM "users" LIMIT 1',
    )
  })
})
