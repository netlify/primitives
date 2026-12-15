import type { Client, ExposePortOptions, SnapshotOptions } from './client.js'
import { type Commands, type Shell, createCommands, createShell } from './commands.js'
import type { ResolveContext } from './environment.js'
import { SandboxError, errorFromResponse } from './error.js'
import { createFiles, type Files } from './files.js'
import type { Port } from './port.js'
import {
  type RawRequestOptions,
  type RequestOptions,
  type SandboxRequest,
  jsonRequest,
  readJSON,
  send,
  sendOnce,
  waitToRetry,
} from './request.js'
import { sleep } from './sleep.js'
import type { Snapshot } from './snapshot.js'
import type { ControlTokenPayload, SandboxPayload } from './types.js'
import { waitForPort, type WaitForPortOptions } from './wait_for_port.js'

// The namespace for the Sandbox control plane.
const SANDBOX_API = '/.netlify/sandbox'

// The sandbox only runs a request with this header if it's in the state we
// put in the header.
const REQUIRE_STATE_HEADER = 'x-netlify-sandbox-require-state'

// The sandbox's states. For us, a prepared sandbox is one where `onStart` has
// run since it started. The client that moves the state from booted to
// preparing runs the hook, then moves it to prepared.
const BOOTED = 'booted'
const PREPARING = 'preparing'
const PREPARED = 'prepared'

// How long we wait before we try again while another client runs its hook.
const PREPARING_RETRY_MS = 1_000

const HTTP_PRECONDITION_FAILED = 412

export interface StartContext {
  /**
   * `true` when the `getSandbox()` call that returned this sandbox created it,
   * and this is the first time the hook runs. Use it for setup that only needs
   * to happen once, like installing dependencies.
   */
  created: boolean
}

/**
 * Runs every time the sandbox starts, before any other request reaches it.
 * Send the hook's requests through the sandbox the hook receives. The one that
 * `getSandbox()` returned waits for the hook to finish, so a request through it
 * would get stuck waiting for itself.
 */
export type OnStart = (sandbox: Sandbox, context: StartContext) => Promise<void> | void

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

  /** The maximum duration the sandbox can run for each time it starts, in milliseconds. */
  readonly timeout: number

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
  readonly #fetch: typeof globalThis.fetch
  readonly #payload: SandboxPayload
  readonly #onStart: OnStart | undefined
  readonly #request: SandboxRequest
  #controlToken: ControlTokenPayload | undefined
  #refreshingControlToken: Promise<ControlTokenPayload> | undefined

  // Whether the next run of `onStart` gets `created` set to `true`.
  #startsCreated: boolean

  // The ID of the preparation we're running. We only set it on the sandbox we
  // give to `onStart`, whose requests only run while that preparation lasts.
  #preparationID: string | undefined

  // Whether one of our requests got a 412 because our preparation had ended.
  #preparationEnded = false

  constructor(
    payload: SandboxPayload,
    created: boolean,
    fetch: typeof globalThis.fetch,
    context: ResolveContext,
    client: Client,
    onStart?: OnStart,
  ) {
    this.name = payload.name
    this.siteID = payload.site_id
    this.hostname = payload.hostname
    this.memory = payload.memory_mb
    this.vcpus = payload.vcpus
    this.diskSize = payload.disk_size_mb
    this.timeout = payload.timeout_s * 1000
    this.createdAt = new Date(payload.created_at)
    this.created = created

    this.#client = client
    this.#context = context
    this.#fetch = fetch
    this.#payload = payload
    this.#onStart = onStart
    this.#controlToken = payload.control_token
    this.#startsCreated = created

    this.#request = async <T>(path: string, options?: RequestOptions) =>
      readJSON<T>(await this.#send(path, jsonRequest(options)))

    this.commands = createCommands(this.#request)
    this.files = createFiles((path, options) => this.#send(path, options))
    this.$ = createShell(this.commands)
  }

  // #send sends a request to the control plane. When the caller passed
  // `onStart` and nobody has prepared the sandbox since it started, we run the
  // hook first and then send the request again.
  async #send(path: string, options: RawRequestOptions = {}): Promise<Response> {
    const url = this.#url(path)
    const onStart = this.#onStart

    // We can't send a stream twice, so a stream upload doesn't wait for the hook.
    if (onStart === undefined || options.body instanceof ReadableStream) {
      const preparationID = this.#preparationID

      if (preparationID === undefined) {
        return await send(this.#fetch, url, await this.#token(), options)
      }

      try {
        return await send(
          this.#fetch,
          url,
          await this.#token(),
          withHeaders(options, { [REQUIRE_STATE_HEADER]: preparingWith(preparationID) }),
        )
      } catch (error) {
        if (error instanceof SandboxError && error.status === HTTP_PRECONDITION_FAILED) {
          this.#preparationEnded = true
        }

        throw error
      }
    }

    const required = withHeaders(options, { [REQUIRE_STATE_HEADER]: PREPARED })
    let response = await sendOnce(this.#fetch, url, await this.#token(), required)
    let retries = 0

    while (await this.#waitToSendAgain(response, onStart, retries, options.signal)) {
      if (response.status !== HTTP_PRECONDITION_FAILED) {
        retries++
      }

      response = await sendOnce(this.#fetch, url, await this.#token(), required)
    }

    if (!response.ok) {
      throw await errorFromResponse(options.method ?? 'GET', url, response)
    }

    return response
  }

  // We call #waitToSendAgain with each response to a request that requires a
  // prepared sandbox. If the sandbox isn't ready for the request, we wait or
  // run the hook, then resolve with `true` so we send it again. Otherwise we
  // resolve with `false`. `retries` is how many times the sandbox has already
  // asked us to retry this request.
  async #waitToSendAgain(
    response: Response,
    onStart: OnStart,
    retries: number,
    signal?: AbortSignal,
  ): Promise<boolean> {
    if (response.status !== HTTP_PRECONDITION_FAILED) {
      return await waitToRetry(response, retries, signal)
    }

    const state = await stateFrom(response)

    if (state !== BOOTED && state !== PREPARING) {
      return false
    }

    await cancelBody(response)

    if (state === PREPARING) {
      await sleep(PREPARING_RETRY_MS, signal)

      return true
    }

    // A caller that has given up doesn't start the hook. Once we've started
    // preparing the sandbox, we run the hook to the end, because other clients
    // wait on it.
    signal?.throwIfAborted()

    // The client that moves the state to preparing runs the hook.
    const preparationID = await this.#startPreparing()

    if (preparationID !== undefined) {
      await this.#runOnStart(onStart, preparationID)
    }

    return true
  }

  async #runOnStart(onStart: OnStart, preparationID: string): Promise<void> {
    const created = this.#startsCreated

    // The hook gets a sandbox without `onStart`, whose requests only run while
    // the sandbox is preparing.
    const sandbox = new Sandbox(
      { ...this.#payload, control_token: this.#controlToken },
      this.created,
      this.#fetch,
      this.#context,
      this.#client,
    )

    sandbox.#preparationID = preparationID

    let failed = false
    let hookError: unknown

    try {
      await onStart(sandbox, { created })
    } catch (error) {
      failed = true
      hookError = error
    }

    // If one of the hook's requests got a 412, our preparation has ended,
    // because the sandbox restarted or the preparation expired. We leave the state alone and
    // send the original request again, which runs the hook again if it needs
    // to.
    if (sandbox.#preparationEnded) {
      return
    }

    if (failed) {
      // We set the sandbox back to booted, so the next request runs the
      // hook again.
      await this.#setState(BOOTED, preparationID).catch(() => {})

      throw hookError
    }

    // If our preparation ended just before we finished, we leave the state alone,
    // the same way.
    if (!(await this.#setState(PREPARED, preparationID))) {
      return
    }

    // We only clear `created` once a run finishes, so a run that doesn't
    // finish passes it on to the next one.
    this.#startsCreated = false
  }

  // #startPreparing sets the state to preparing if the sandbox is booted, and
  // returns the preparation ID we got back. It returns `undefined` when another
  // client got there first.
  async #startPreparing(): Promise<string | undefined> {
    const response = await this.#putState(PREPARING, BOOTED)

    if (!response.ok) {
      await cancelBody(response)

      return undefined
    }

    const { preparation_id: preparationID } = await readJSON<{ preparation_id: string }>(response)

    return preparationID
  }

  // #setState ends our preparation by setting the sandbox's state, if the
  // preparation is still ours, and returns whether it did.
  async #setState(state: string, preparationID: string): Promise<boolean> {
    const response = await this.#putState(state, preparingWith(preparationID))

    await cancelBody(response)

    return response.ok
  }

  // #putState sends a request to set the sandbox's state if it's in the
  // required state. It resolves with the response when the sandbox sets the
  // state or answers with a 412.
  async #putState(state: string, required: string): Promise<Response> {
    const url = this.#url('/state')
    const options = withHeaders(jsonRequest({ method: 'PUT', body: { state } }), { [REQUIRE_STATE_HEADER]: required })
    const response = await sendOnce(this.#fetch, url, await this.#token(), options)

    if (!response.ok && response.status !== HTTP_PRECONDITION_FAILED) {
      throw await errorFromResponse('PUT', url, response)
    }

    return response
  }

  #url(path: string): string {
    return `https://${this.hostname}${SANDBOX_API}${path}`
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

  /**
   * Starts the sandbox if it isn't running. When `getSandbox()` got `onStart`,
   * this resolves once the hook has run.
   */
  async start(options: { signal?: AbortSignal } = {}): Promise<void> {
    await this.commands.list(options)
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

// preparingWith returns the state we require while we run the preparation with
// this ID.
const preparingWith = (preparationID: string): string => `${PREPARING}:${preparationID}`

const withHeaders = (options: RawRequestOptions, headers: Record<string, string>): RawRequestOptions => ({
  ...options,
  headers: { ...options.headers, ...headers },
})

// stateFrom reads the sandbox's state from the body of a 412. It returns
// `undefined` when the body doesn't have one. It reads a copy, so the body is
// still there for the error message.
const stateFrom = async (response: Response): Promise<string | undefined> => {
  try {
    const { state } = (await response.clone().json()) as { state?: unknown }

    return typeof state === 'string' ? state : undefined
  } catch {
    return undefined
  }
}

// cancelBody discards a response's body. If the body has already failed, we
// still go on with whatever we were doing.
const cancelBody = async (response: Response): Promise<void> => {
  await response.body?.cancel().catch(() => {})
}
