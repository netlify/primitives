import QueryStream from 'pg-query-stream'
import type { SQL } from 'waddler'
import type { WaddlerDriverExtension } from 'waddler/extensions'

export interface StreamClient {
  on(event: 'error', listener: (error: Error) => void): unknown
  off(event: 'error', listener: (error: Error) => void): unknown
}

export interface StreamingOptions<Client extends StreamClient> {
  connect: () => Promise<{ client: Client; release: (failure?: Error) => void | Promise<void> }>
  createSQL: (client: Client, extensions: WaddlerDriverExtension[]) => SQL
}

const createQueryStreamExtension = (onError: (error: Error) => void): WaddlerDriverExtension => ({
  name: 'WaddlerPgQueryStream',
  constructor: class extends QueryStream {
    // With `query_timeout` set, both clients report a timeout here first, and the
    // Neon client throws if this is missing.
    callback = (error: Error | null) => {
      if (error) {
        onError(error)
      }
    }

    constructor(text: string, values?: unknown[], config?: QueryStream.Config) {
      // Without a `Promise` in its config, pg-cursor reads `global.Promise`, and
      // Edge Functions have no `global`.
      const portableConfig = { ...config, Promise }

      super(text, values, portableConfig)
    }
  },
})

// Waddler can't stream over HTTP, and with a pool it never releases the
// connection if the caller stops reading early. This gives each stream its own
// connection and always releases it.
export function withStreaming<Client extends StreamClient>(
  sql: SQL,
  { connect, createSQL }: StreamingOptions<Client>,
): SQL {
  const streamingSQL = <T>(...args: Parameters<SQL>) => {
    const template = sql<T>(...args)

    // Waddler doesn't export its error class. This matches its message, so that
    // errors look the same as when awaiting the query.
    const createQueryError = (cause: unknown) => {
      const { sql: query, params } = template.toSQL()

      return new Error(`Failed query: ${query}\nparams: ${String(params)}`, { cause })
    }

    template.stream = async function* () {
      const { client, release } = await connect().catch((error: unknown) => {
        throw createQueryError(error)
      })

      let failure: Error | undefined
      let rejectPending: ((error: Error) => void) | undefined

      const onError = (error: Error) => {
        failure ??= error
        rejectPending?.(createQueryError(failure))
      }

      client.on('error', onError)

      // pg-query-stream never settles a read or a close if the connection drops,
      // so both also fail as soon as an error is reported. `Promise.race` with
      // a single long-lived promise would leak memory on every row.
      const orFailure = <R>(run: () => Promise<R>) =>
        new Promise<R>((resolve, reject) => {
          if (failure) {
            reject(createQueryError(failure))
            return
          }

          rejectPending = reject
          run().then(resolve, reject)
        })

      try {
        const query = createSQL(client, [createQueryStreamExtension(onError)])<T>``
        query.append(template)
        const rows = query.stream()

        try {
          for (let row = await orFailure(() => rows.next()); !row.done; row = await orFailure(() => rows.next())) {
            yield row.value
          }
        } finally {
          // A failure here would replace the original error, or make an early
          // exit throw.
          await orFailure(() => rows.return()).catch(() => undefined)
        }
      } finally {
        await release(failure)

        // A failed client can emit more errors, which would crash the process
        // without a listener.
        if (!failure) {
          client.off('error', onError)
        }
      }
    }

    // Waddler's version doesn't close the stream if the caller stops reading.
    template.chunked = async function* (chunkSize = 1) {
      let rows: T[] = []

      for await (const row of template.stream()) {
        rows.push(row)

        if (rows.length === chunkSize) {
          yield rows
          rows = []
        }
      }

      if (rows.length !== 0) {
        yield rows
      }
    }

    return template
  }

  return Object.assign(streamingSQL, sql)
}
