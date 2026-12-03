import { SandboxError } from './error.js'
import type { PortPayload } from './types.js'

// We send a private port's token in this header.
const TOKEN_HEADER = 'x-netlify-sandbox-token'

/** A sandbox port that you can send requests to from outside the sandbox. */
export class Port {
  /** The port number. */
  readonly port: number

  /** Whether the port takes requests without a token. */
  readonly public: boolean

  /** The port's URL. */
  readonly url: string

  /**
   * The token for a private port. Requests send it in the
   * `X-Netlify-Sandbox-Token` header. It's `undefined` for a public port.
   */
  readonly token: string | undefined

  readonly #fetch: typeof globalThis.fetch

  constructor(payload: PortPayload, fetch: typeof globalThis.fetch) {
    this.port = payload.port
    this.public = payload.public
    this.url = payload.url
    this.token = payload.token

    this.#fetch = fetch
  }

  /**
   * Sends a request to the port and returns the response, whatever its status.
   * The path is relative to the port's URL, and we add the token when the port
   * is private.
   *
   *     const response = await port.fetch('/health')
   */
  async fetch(path = '/', init: RequestInit = {}): Promise<Response> {
    const base = new URL(this.url)
    const url = new URL(path, base)

    if (url.origin !== base.origin) {
      throw new SandboxError('invalid_request', `${path} isn't a path on ${base.host}`)
    }

    const headers = new Headers(init.headers)

    if (this.token !== undefined) {
      headers.set(TOKEN_HEADER, this.token)
    }

    return await this.#fetch(url.toString(), { ...init, headers })
  }
}
