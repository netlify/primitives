import type { Client, ExposePortOptions, SnapshotOptions } from './client.js'
import { type Commands, type Shell, createCommands, createShell } from './commands.js'
import type { ResolveContext } from './environment.js'
import { createFiles, type Files } from './files.js'
import type { Port } from './port.js'
import { type RequestOptions, type SandboxRequest, send, sendJSON } from './request.js'
import type { Snapshot } from './snapshot.js'
import type { ControlTokenPayload, SandboxPayload } from './types.js'
import { waitForPort, type WaitForPortOptions } from './wait_for_port.js'

// The namespace for the Sandbox control plane.
const SANDBOX_API = '/.netlify/sandbox'

// We ask for a new control token when the one we hold has less than this left.
const CONTROL_TOKEN_REFRESH_MARGIN_MS = 5 * 60 * 1000

// We keep sending the token we hold while a new one is on its way, until it has
// less than this left.
const CONTROL_TOKEN_MIN_LIFETIME_MS = 60 * 1000

export class Sandbox {
  /**
   * The sandbox's name, which is unique within its site. Netlify generates one
   * for a sandbox created without a name.
   */
  readonly name: string

  /** The ID of the site the sandbox belongs to. */
  readonly siteID: string

  /** The sandbox's own hostname. */
  readonly hostname: string

  /** The sandbox's memory, in megabytes. */
  readonly memory: number

  /** The number of vCPUs the sandbox has. */
  readonly vcpus: number

  /** The size of the sandbox's disk, in megabytes. */
  readonly diskSize: number

  /** When the sandbox was created. */
  readonly createdAt: Date

  /**
   * Whether the call that returned this sandbox created it. It is `false` for
   * a sandbox that `getSandbox` found by its name.
   */
  readonly created: boolean

  /** Runs commands and processes in the sandbox. */
  readonly commands: Commands

  /** Reads, writes, lists and removes files in the sandbox. */
  readonly files: Files

  /**
   * Runs a shell command written as a template and resolves with its output.
   * Interpolated values are quoted, so they reach the command as they are. A
   * non-zero exit rejects with a `CommandError`. It takes no options, so use
   * `commands.run` to set a directory or environment variables.
   *
   *     const { $ } = sandbox
   *     await $`git clone ${url} ${dir}`
   */
  readonly $: Shell

  readonly #client: Client
  readonly #context: ResolveContext
  readonly #request: SandboxRequest
  #controlToken: ControlTokenPayload | undefined
  #refreshingControlToken: Promise<ControlTokenPayload> | undefined

  constructor(
    payload: SandboxPayload,
    created: boolean,
    fetch: typeof globalThis.fetch,
    context: ResolveContext,
    client: Client,
  ) {
    this.name = payload.name
    this.siteID = payload.site_id
    this.hostname = payload.hostname
    this.memory = payload.memory_mb
    this.vcpus = payload.vcpus
    this.diskSize = payload.disk_size_mb
    this.createdAt = new Date(payload.created_at)
    this.created = created

    this.#client = client
    this.#context = context
    this.#controlToken = payload.control_token

    const url = (path: string) => `https://${this.hostname}${SANDBOX_API}${path}`

    this.#request = async <T>(path: string, options?: RequestOptions) => {
      const { body } = await sendJSON<T>(fetch, url(path), await this.#token(), options)

      return body
    }

    this.commands = createCommands(this.#request)
    this.files = createFiles(async (path, options) => send(fetch, url(path), await this.#token(), options))
    this.$ = createShell(this.commands)
  }

  // #token returns the token for the control plane. That's the sandbox's control
  // token if the API gave us one, or the token we use for the API if it didn't.
  async #token(): Promise<string> {
    const current = this.#controlToken

    if (current === undefined) {
      return this.#context().token
    }

    const timeLeft = Date.parse(current.expires_at) - Date.now()

    if (timeLeft > CONTROL_TOKEN_REFRESH_MARGIN_MS) {
      return current.token
    }

    const refresh = this.#refreshControlToken()

    if (timeLeft > CONTROL_TOKEN_MIN_LIFETIME_MS) {
      // If the refresh fails, we keep the token we hold and the next request
      // tries again.
      refresh.catch(() => {})

      return current.token
    }

    return (await refresh).token
  }

  #refreshControlToken(): Promise<ControlTokenPayload> {
    // Requests that need a new token at the same time share one call for it.
    this.#refreshingControlToken ??= this.#client
      .controlToken(this.name)
      .then((token) => {
        this.#controlToken = token

        return token
      })
      .finally(() => {
        this.#refreshingControlToken = undefined
      })

    return this.#refreshingControlToken
  }

  async delete(options: { signal?: AbortSignal } = {}): Promise<void> {
    await this.#client.delete(this.name, options)
  }

  /**
   * Stops the sandbox and saves its disk. The sandbox starts again on its next
   * request. Stopping a sandbox that isn't running does nothing.
   */
  async stop(options: { signal?: AbortSignal } = {}): Promise<void> {
    await this.#client.stop(this.name, options)
  }

  /**
   * Takes a snapshot of the sandbox's disk. A running sandbox is stopped
   * first, and it starts again on its next request.
   */
  async snapshot(options: SnapshotOptions = {}): Promise<Snapshot> {
    return await this.#client.snapshot(this.name, options)
  }

  /**
   * Gives a port in the sandbox a URL, so a server listening on it can take
   * requests from outside. Ports are private unless you set `public`, and
   * requests to a private port need its token. Asking for the same port again
   * returns the same URL and token.
   *
   *     const port = await sandbox.exposePort(3000, { public: true })
   *     console.log(port.url)
   */
  async exposePort(port: number, options: ExposePortOptions = {}): Promise<Port> {
    return await this.#client.exposePort(this.name, port, options)
  }

  /**
   * Resolves once something in the sandbox accepts TCP connections on the port.
   * Rejects with a `timeout` error when `timeout` runs out first, which is a
   * minute by default.
   *
   *     await sandbox.commands.start(['npm', 'run', 'dev'])
   *     await sandbox.waitForPort(3000, { timeout: 30_000 })
   */
  async waitForPort(port: number, options: WaitForPortOptions = {}): Promise<void> {
    await waitForPort(this.#request, port, options)
  }

  /** Deletes the sandbox at the end of an `await using` scope. */
  async [Symbol.asyncDispose](): Promise<void> {
    await this.delete()
  }
}
