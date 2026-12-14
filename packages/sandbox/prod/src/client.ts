import { getEnvironmentContext, type ResolveContext } from './environment.js'
import { durationInSeconds, secondsInMs, type Duration } from './duration.js'
import { MissingSandboxEnvironmentError, SandboxConfigMismatchError, SandboxError } from './error.js'
import { type RequestOptions, HTTP_CREATED, sendJSON } from './request.js'
import { Port } from './port.js'
import { type OnStart, Sandbox } from './sandbox.js'
import { sizeInMB, type Size } from './size.js'
import { Snapshot } from './snapshot.js'
import type { ControlTokenPayload, NetworkPolicy, PortPayload, SandboxPayload, SnapshotPayload } from './types.js'

const DEFAULT_API_URL = 'https://api.netlify.com'

export interface ClientOptions {
  /** Overrides the Netlify API URL. */
  apiURL?: string

  /**
   * Optional implementation that overrides the global `fetch`.
   */
  fetch?: typeof globalThis.fetch

  /**
   * The ID of the site the sandboxes belong to. Comes from the environment
   * when running on Netlify.
   */
  siteID?: string

  /**
   * A Netlify API token. Comes from the environment when running on Netlify.
   */
  token?: string
}

export interface CreateSandboxOptions {
  /**
   * The sandbox's memory, as a number of megabytes or a string with a unit,
   * such as `"4gb"`.
   */
  memory?: Size

  /** The number of vCPUs the sandbox gets. */
  vcpus?: number

  /**
   * The size of the sandbox's disk, as a number of megabytes or a string with
   * a unit, such as `"8gb"`.
   */
  diskSize?: Size

  /**
   * The maximum duration the sandbox can run for each time it starts, up to 8
   * hours, as a number of milliseconds or a string such as `"2h"`. When it
   * runs out, we stop the sandbox and its processes. Defaults to 30 minutes.
   */
  timeout?: Duration

  /** What the sandbox can reach on the network, and the secrets it can use there. */
  network?: NetworkPolicy

  /** Lets commands in the sandbox call models through the AI Gateway. Defaults to `false`. */
  aiGateway?: boolean

  /** Environment variables for every command in the sandbox. */
  env?: Record<string, string>

  /**
   * A snapshot, or the ID of one, to start the sandbox from. The sandbox gets
   * the snapshot's disk size, so this can't be combined with `diskSize`.
   */
  from?: Snapshot | string

  /** Cancels the request. */
  signal?: AbortSignal
}

export interface SnapshotOptions {
  /**
   * How long after its last use the snapshot expires, in seconds. Creating a
   * sandbox from a snapshot counts as a use. Defaults to 30 days.
   */
  expiresAfterSeconds?: number

  /** Cancels the request. */
  signal?: AbortSignal
}

export interface ExposePortOptions {
  /**
   * Makes the port public, so anyone with its URL can open it. Ports are
   * private by default, and only requests with the port's token get through.
   */
  public?: boolean

  /** Cancels the request. */
  signal?: AbortSignal
}

export class Client {
  readonly #fetch: typeof globalThis.fetch
  readonly #options: ClientOptions

  constructor(options: ClientOptions = {}) {
    this.#fetch = options.fetch ?? globalThis.fetch
    this.#options = options
  }

  readonly #context: ResolveContext = () => {
    const edge = getEnvironmentContext()
    const apiURL = this.#options.apiURL ?? edge.apiURL ?? DEFAULT_API_URL
    const siteID = this.#options.siteID ?? edge.siteID
    const token = this.#options.token ?? edge.token

    if (!siteID || !token) {
      const missing: string[] = []

      if (!siteID) {
        missing.push('siteID')
      }

      if (!token) {
        missing.push('token')
      }

      throw new MissingSandboxEnvironmentError(missing)
    }

    return { apiURL: apiURL.replace(/\/$/, ''), siteID, token }
  }

  /** Creates a sandbox with a generated name. */
  async create(options: CreateSandboxOptions = {}, onStart?: OnStart): Promise<Sandbox> {
    const { body } = await this.#requestSandbox(createBody(options), options.signal)

    return new Sandbox(body, true, this.#fetch, this.#context, this, onStart)
  }

  /**
   * Resolves the sandbox with this name, creating one if it doesn't already
   * exist.
   */
  async resolve(name: string, options: CreateSandboxOptions = {}, onStart?: OnStart): Promise<Sandbox> {
    const { body, status } = await this.#requestSandbox({ name, ...createBody(options) }, options.signal)

    assertResourcesMatch(name, options, body)

    return new Sandbox(body, status === HTTP_CREATED, this.#fetch, this.#context, this, onStart)
  }

  async delete(name: string, options: { signal?: AbortSignal } = {}): Promise<void> {
    await this.#request(`/sandbox/${pathSegment(name)}`, { method: 'DELETE', signal: options.signal })
  }

  async stop(name: string, options: { signal?: AbortSignal } = {}): Promise<void> {
    await this.#request(`/sandbox/${pathSegment(name)}/stop`, { signal: options.signal })
  }

  async snapshot(name: string, options: SnapshotOptions = {}): Promise<Snapshot> {
    const payload = await this.#request<SnapshotPayload>(`/sandbox/${pathSegment(name)}/snapshots`, {
      body: { expires_after_seconds: options.expiresAfterSeconds },
      signal: options.signal,
    })

    return new Snapshot(payload, this)
  }

  async exposePort(name: string, port: number, options: ExposePortOptions = {}): Promise<Port> {
    const payload = await this.#request<PortPayload>(`/sandbox/${pathSegment(name)}/ports`, {
      body: { port, public: options.public ?? false },
      signal: options.signal,
    })

    return new Port(payload, this.#fetch)
  }

  async controlToken(name: string, options: { signal?: AbortSignal } = {}): Promise<ControlTokenPayload> {
    return await this.#request<ControlTokenPayload>(`/sandbox/${pathSegment(name)}/token`, {
      signal: options.signal,
    })
  }

  async listSnapshots(options: { signal?: AbortSignal } = {}): Promise<Snapshot[]> {
    const payloads = await this.#request<SnapshotPayload[]>('/sandbox/snapshots', {
      method: 'GET',
      signal: options.signal,
    })

    return payloads.map((payload) => new Snapshot(payload, this))
  }

  async deleteSnapshot(id: string, options: { signal?: AbortSignal } = {}): Promise<void> {
    await this.#request(`/sandbox/snapshots/${pathSegment(id)}`, { method: 'DELETE', signal: options.signal })
  }

  // The API answers 201 for a sandbox it created and 200 for one that existed.
  #requestSandbox(body: Record<string, unknown>, signal?: AbortSignal) {
    const { apiURL, siteID, token } = this.#context()

    return sendJSON<SandboxPayload>(this.#fetch, `${apiURL}/api/v1/sites/${siteID}/sandbox`, token, {
      body,
      signal,
    })
  }

  async #request<T>(path: string, options: RequestOptions): Promise<T> {
    const { apiURL, siteID, token } = this.#context()
    const { body } = await sendJSON<T>(this.#fetch, `${apiURL}/api/v1/sites/${siteID}${path}`, token, options)

    return body
  }
}

// pathSegment encodes a value for one segment of a URL path. URL parsing
// resolves `.` and `..`, which would send the request to another resource.
function pathSegment(value: string): string {
  if (value === '.' || value === '..') {
    throw new SandboxError('invalid_request', `"${value}" isn't a valid sandbox name or snapshot ID.`)
  }

  return encodeURIComponent(value)
}

function createBody(options: CreateSandboxOptions): Record<string, unknown> {
  return {
    memory_mb: sizeInMB('memory', options.memory),
    vcpus: options.vcpus,
    disk_size_mb: sizeInMB('diskSize', options.diskSize),
    timeout_s: durationInSeconds('timeout', options.timeout),
    network: options.network,
    ai_gateway: options.aiGateway,
    env: options.env,
    from_snapshot: typeof options.from === 'string' ? options.from : options.from?.id,
  }
}

function assertResourcesMatch(name: string, options: CreateSandboxOptions, payload: SandboxPayload) {
  const differences = (
    [
      ['memory', sizeInMB('memory', options.memory), payload.memory_mb],
      ['vcpus', options.vcpus, payload.vcpus],
      ['diskSize', sizeInMB('diskSize', options.diskSize), payload.disk_size_mb],
      ['timeout', secondsInMs(durationInSeconds('timeout', options.timeout)), secondsInMs(payload.timeout_s)],
    ] as const
  )
    .filter(([, asked, actual]) => asked !== undefined && asked !== actual)
    .map(([option, asked, actual]) => `${option} is ${String(actual)}, not the ${String(asked)} asked for`)

  if (differences.length !== 0) {
    throw new SandboxConfigMismatchError(name, differences)
  }
}
