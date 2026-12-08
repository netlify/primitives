import type { CommandResult } from './commands.js'
import { SandboxError } from './error.js'
import type { SandboxRequest } from './request.js'

/** How long we ask the sandbox to hold a read open when there is no new output. */
const OUTPUT_WAIT_MS = 25_000

export interface OutputChunk {
  /** What the process wrote to standard output since the last read. */
  stdout: string

  /** What the process wrote to standard error since the last read. */
  stderr: string

  /** Output was dropped because the process produced more than the sandbox keeps. */
  truncated: boolean
}

interface ProcessOptions {
  /** Cancels the request. */
  signal?: AbortSignal
}

export interface PollOptions extends ProcessOptions {
  /**
   * How long to wait between reads, in milliseconds. By default we read again
   * at once, since each read waits in the sandbox for new output.
   */
  interval?: number
}

export interface ProcessPayload {
  id: string
  argv?: string[]
  started_at?: string
  exited?: boolean
  exit_code?: number
  timed_out?: boolean
  ended_at?: string
  error?: string
}

interface OutputPayload {
  stdout: string
  stderr: string
  stdout_offset: number
  stderr_offset: number
  truncated?: boolean
  process: ProcessPayload
}

/**
 * A command started in the sandbox. Output is read from a cursor rather than
 * over a held connection, so a caller that keeps the ID and the cursor can pick
 * up where it left off in a later request.
 */
export class Process {
  /** The ID of the process, to pass to `commands.get`. */
  readonly id: string

  /** Unknown until the first call on a handle built by `commands.get`. */
  argv: string[] | undefined

  /** Unknown until the first call on a handle built by `commands.get`. */
  startedAt: Date | undefined

  /** Whether the process had exited when the sandbox was last asked. */
  exited: boolean

  /** The code the process exited with, once it has exited. */
  exitCode: number | undefined

  /** Whether the process was killed because it ran for longer than its timeout. */
  timedOut: boolean

  /** The error the sandbox reported for the process, if any. */
  error: string | undefined

  readonly #request: SandboxRequest
  #stdoutOffset = 0
  #stderrOffset = 0

  constructor(request: SandboxRequest, payload: ProcessPayload, cursor?: string) {
    this.#request = request

    this.id = payload.id
    this.exited = false
    this.timedOut = false
    this.#apply(payload)

    if (cursor !== undefined) {
      const [stdoutOffset, stderrOffset] = cursor.split(':').map(Number)

      this.#stdoutOffset = stdoutOffset || 0
      this.#stderrOffset = stderrOffset || 0
    }
  }

  /**
   * Where the next read starts. Pass it to `commands.get` to carry on reading
   * from another request. Treat it as opaque.
   */
  get cursor(): string {
    return `${String(this.#stdoutOffset)}:${String(this.#stderrOffset)}`
  }

  /** Refreshes `exited` and `exitCode` from the sandbox. */
  async status(options: ProcessOptions = {}): Promise<this> {
    const payload = await this.#request<ProcessPayload>(`/processes/${encodeURIComponent(this.id)}`, {
      method: 'GET',
      signal: options.signal,
    })

    return this.#apply(payload)
  }

  /** Reads whatever has been written since the cursor, and advances it. */
  async read(options: ProcessOptions = {}): Promise<OutputChunk> {
    return this.#read(0, options.signal)
  }

  /**
   * Reads from the cursor, letting the sandbox hold the request for up to
   * `waitMs` until there is new output.
   */
  async #read(waitMs: number, signal?: AbortSignal): Promise<OutputChunk> {
    let query = `stdout_since=${String(this.#stdoutOffset)}&stderr_since=${String(this.#stderrOffset)}`

    if (waitMs > 0) {
      query += `&wait_ms=${String(waitMs)}`
    }

    const payload = await this.#request<OutputPayload>(`/processes/${encodeURIComponent(this.id)}/output?${query}`, {
      method: 'GET',
      signal,
    })

    this.#stdoutOffset = payload.stdout_offset
    this.#stderrOffset = payload.stderr_offset
    this.#apply(payload.process)

    return { stdout: payload.stdout, stderr: payload.stderr, truncated: Boolean(payload.truncated) }
  }

  /**
   * Yields output as the process writes it, from the cursor until the process
   * exits.
   *
   *     for await (const chunk of process.output()) console.log(chunk.stdout)
   */
  async *output(options: PollOptions = {}): AsyncGenerator<OutputChunk, void, undefined> {
    const { interval, signal } = options

    let isLastRead = false

    while (!isLastRead) {
      const exitedBefore = this.exited
      const cursorBefore = this.cursor
      const chunk = await this.#read(OUTPUT_WAIT_MS, signal)

      if (chunk.stdout || chunk.stderr || chunk.truncated) {
        yield chunk
      }

      // We get at most 1 MiB of each stream per read, so output can be left over
      // after the exit. We stop once a read after the exit brings nothing new.
      isLastRead = exitedBefore && this.cursor === cursorBefore

      if (!this.exited && interval !== undefined) {
        await sleep(interval, signal)
      }
    }
  }

  /**
   * Resolves once the process has exited, with its exit code and the output it
   * wrote from the cursor on. A non-zero exit is returned, not thrown.
   */
  async wait(options: PollOptions = {}): Promise<CommandResult> {
    const result = { exitCode: 0, stdout: '', stderr: '', truncated: false, timedOut: false }

    for await (const chunk of this.output(options)) {
      result.stdout += chunk.stdout
      result.stderr += chunk.stderr
      result.truncated ||= chunk.truncated
    }

    // A process that never ran, or was cut short, has no exit code to return.
    if (this.exitCode === undefined) {
      throw new SandboxError(
        'command_failed',
        `process ${this.id} ended without an exit code${this.error ? `: ${this.error}` : ''}`,
      )
    }

    result.exitCode = this.exitCode
    result.timedOut = this.timedOut

    return result
  }

  /** Stops the process and resolves once it is gone, not once asked. */
  async kill(options: ProcessOptions = {}): Promise<this> {
    const payload = await this.#request<ProcessPayload>(`/processes/${encodeURIComponent(this.id)}`, {
      method: 'DELETE',
      signal: options.signal,
    })

    return this.#apply(payload)
  }

  #apply(payload: ProcessPayload): this {
    this.argv = payload.argv ?? this.argv
    this.startedAt = payload.started_at === undefined ? this.startedAt : new Date(payload.started_at)
    this.exited = payload.exited ?? this.exited
    this.exitCode = payload.exit_code ?? this.exitCode
    this.timedOut = payload.timed_out ?? this.timedOut
    this.error = payload.error

    return this
  }
}

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(signal.reason as Error)

      return
    }

    const onAbort = () => {
      clearTimeout(timer)
      reject(signal?.reason as Error)
    }

    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort)
      resolve()
    }, ms)

    signal?.addEventListener('abort', onAbort, { once: true })
  })
}
