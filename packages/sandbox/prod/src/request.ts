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
  let response = await sendOnce(fetch, url, token, options)

  // We can't send a stream again, because we've already read it.
  if (!(options.body instanceof ReadableStream)) {
    for (let retries = 0; await waitToRetry(response, retries, options.signal); retries++) {
      response = await sendOnce(fetch, url, token, options)
    }
  }

  if (!response.ok) {
    throw await errorFromResponse(options.method ?? 'GET', url, response)
  }

  return response
}

/**
 * Waits as long as a refused request asks us to, then resolves with `true` so
 * we send it again. Resolves with `false` straight away when it doesn't ask
 * for a retry, or when we've already retried it `MAX_RETRIES` times.
 */
export const waitToRetry = async (response: Response, retries: number, signal?: AbortSignal): Promise<boolean> => {
  const delay = retryAfterMs(response)

  if (delay === undefined || retries >= MAX_RETRIES) {
    return false
  }

  // If the body has already failed, we still retry.
  await response.body?.cancel().catch(() => {})
  await sleep(delay, signal)

  return true
}

/**
 * Sends an authenticated request and resolves with the response, whatever its
 * status. Rejects with a `SandboxError` only when the request can't be sent.
 */
export const sendOnce = async (
  fetch: typeof globalThis.fetch,
  url: string,
  token: string,
  { body, headers, method = 'GET', signal }: RawRequestOptions = {},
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

/** Builds the raw options for a JSON request. */
export const jsonRequest = ({ body, method = 'POST', signal }: RequestOptions = {}): RawRequestOptions => ({
  method,
  headers: { accept: 'application/json', 'content-type': 'application/json' },
  body: body === undefined ? undefined : JSON.stringify(body),
  signal,
})

/** Reads a JSON response body, which is `undefined` when the response has none. */
export const readJSON = async <T>(response: Response): Promise<T> => {
  const text = await response.text()

  return (text === '' ? undefined : JSON.parse(text)) as T
}

/**
 * Sends an authenticated JSON request and resolves with the response's status
 * and parsed body. Rejects with a `SandboxError` when the request fails.
 */
export const sendJSON = async <T>(
  fetch: typeof globalThis.fetch,
  url: string,
  token: string,
  options: RequestOptions = {},
): Promise<JSONResponse<T>> => {
  const response = await send(fetch, url, token, jsonRequest(options))

  return { status: response.status, body: await readJSON<T>(response) }
}
