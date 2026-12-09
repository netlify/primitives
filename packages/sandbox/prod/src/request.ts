import { errorFromResponse, SandboxError } from './error.js'
import { sleep } from './sleep.js'

export interface RequestOptions {
  body?: unknown
  method?: string
  signal?: AbortSignal
}

/** Sends a request to the API running inside a sandbox. */
export type SandboxRequest = <T>(path: string, options?: RequestOptions) => Promise<T>

export interface RawRequestOptions {
  body?: BodyInit
  headers?: Record<string, string>
  method?: string
  signal?: AbortSignal
}

/** Sends a request to the API running inside a sandbox and resolves with the raw response. */
export type SandboxRawRequest = (path: string, options?: RawRequestOptions) => Promise<Response>

// We retry these when they come with a Retry-After. A 429 is a sandbox at its
// limit, and a 409 is a sandbox whose previous session is still stopping.
const RETRYABLE_STATUSES = new Set([409, 429])

// How many times we retry a request that was refused with a Retry-After.
const MAX_RETRIES = 5

// The longest we wait before one retry.
const MAX_RETRY_AFTER_MS = 5_000

/**
 * Reads how long a refused request asks us to wait before we retry it, or
 * returns `undefined` when it doesn't ask for a retry.
 */
const retryAfterMs = (response: Response): number | undefined => {
  const header = response.headers.get('retry-after')?.trim()

  if (!RETRYABLE_STATUSES.has(response.status) || !header || !/^\d+$/.test(header)) {
    return undefined
  }

  return Math.min(Number(header) * 1000, MAX_RETRY_AFTER_MS)
}

/**
 * Sends an authenticated request and resolves with the response. Rejects with
 * a `SandboxError` when the request fails. A request refused with a 409 or a
 * 429 and a `Retry-After` is sent again after that wait, a few times at most,
 * unless its body is a stream we can't read twice.
 */
export const send = async (
  fetch: typeof globalThis.fetch,
  url: string,
  token: string,
  options: RawRequestOptions = {},
): Promise<Response> => {
  for (let retries = 0; ; retries++) {
    const response = await sendOnce(fetch, url, token, options)
    const delay = retryAfterMs(response)

    if (delay === undefined || retries === MAX_RETRIES || options.body instanceof ReadableStream) {
      if (!response.ok) {
        throw await errorFromResponse(options.method ?? 'GET', url, response)
      }

      return response
    }

    // If the body has already failed, we still retry.
    await response.body?.cancel().catch(() => {})
    await sleep(delay, options.signal)
  }
}

const sendOnce = async (
  fetch: typeof globalThis.fetch,
  url: string,
  token: string,
  { body, headers, method = 'GET', signal }: RawRequestOptions,
): Promise<Response> => {
  const init: RequestInit & { duplex?: 'half' } = {
    method,
    headers: { ...headers, authorization: `Bearer ${token}` },
    body,
    signal,
  }

  // A body that is a stream is sent as it is read, which fetch only does when
  // asked.
  if (body instanceof ReadableStream) {
    init.duplex = 'half'
  }

  try {
    return await fetch(url, init)
  } catch (error) {
    // A request the caller aborted rejects with the reason they gave.
    if (signal?.aborted) {
      throw error
    }

    const reason = error instanceof Error ? error.message : String(error)

    throw new SandboxError('unavailable', `${method} ${url} could not be sent: ${reason}`, { cause: error })
  }
}

export const HTTP_CREATED = 201

export const HTTP_PARTIAL_CONTENT = 206

interface JSONResponse<T> {
  status: number

  /** The parsed body, which is `undefined` when the response has none. */
  body: T
}

/**
 * Sends an authenticated JSON request and resolves with the response's status
 * and parsed body. Rejects with a `SandboxError` when the request fails.
 */
export const sendJSON = async <T>(
  fetch: typeof globalThis.fetch,
  url: string,
  token: string,
  { body, method = 'POST', signal }: RequestOptions = {},
): Promise<JSONResponse<T>> => {
  const response = await send(fetch, url, token, {
    method,
    headers: { accept: 'application/json', 'content-type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal,
  })

  const text = await response.text()

  return { status: response.status, body: (text === '' ? undefined : JSON.parse(text)) as T }
}
