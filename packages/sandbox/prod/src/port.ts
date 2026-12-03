import { SandboxError } from './error.js'
import type { PortPayload } from './types.js'

// The header that carries the token for a private port.
const TOKEN_HEADER = 'x-netlify-sandbox-token'

/** A port of a sandbox that can be reached from outside it. */
export class Port {
  /** The port number. */
  readonly port: number

  /** Whether anyone with the URL can reach the port, without a token. */
  readonly public: boolean

  /** The URL that reaches the port. */
  readonly url: string

  /**
   * The token a request to a private port needs, in the
   * `X-Netlify-Sandbox-Token` header. It is `undefined` for a public port.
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
   * Sends a request to the port and resolves with the response, whatever its
   * status. The path is resolved against the port's URL, and the token is
   * added when the port is private.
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
