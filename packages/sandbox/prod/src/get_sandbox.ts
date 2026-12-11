import { type ClientOptions, type CreateSandboxOptions, Client } from './client.js'
import { SandboxError } from './error.js'
import type { OnStart, Sandbox } from './sandbox.js'

export interface SandboxOptions extends ClientOptions, CreateSandboxOptions {
  /**
   * An optional hook with logic to run every time the sandbox starts. That's
   * the first time, when this `getSandbox()` call creates the sandbox, and
   * every time the sandbox resumes after being idle.
   *
   * The first time, the hook gets `created` set to `true`. Use it for setup
   * that only needs to happen once, like installing dependencies.
   *
   * The hook runs before the first request the sandbox gets after it starts,
   * such as running a command or reading a file. To run it straight away, call
   * `sandbox.start()`.
   *
   *     const sandbox = await getSandbox('preview', {
   *       onStart: async (sandbox, { created }) => {
   *         if (created) {
   *           await sandbox.commands.run(['npm', 'install'])
   *         }
   *
   *         await sandbox.commands.start(['npm', 'run', 'dev'])
   *       },
   *     })
   */
  onStart?: OnStart
}

const split = ({ apiURL, fetch, siteID, token, onStart, ...create }: SandboxOptions) => ({
  client: new Client({ apiURL, fetch, siteID, token }),
  create,
  onStart,
})

/**
 * Resolves a sandbox. Without a name, it creates a sandbox with a name that
 * Netlify generates. With a name, it creates the sandbox the first time and
 * returns the same one after that. The options only apply when the sandbox is
 * created.
 *
 *     const scratch = await getSandbox()
 *     const build = await getSandbox('build', { memory: '4gb' })
 */
export function getSandbox(options?: SandboxOptions): Promise<Sandbox>
export function getSandbox(name: string, options?: SandboxOptions): Promise<Sandbox>
export async function getSandbox(
  nameOrOptions?: string | SandboxOptions,
  options: SandboxOptions = {},
): Promise<Sandbox> {
  if (typeof nameOrOptions !== 'string') {
    const { client, create, onStart } = split(nameOrOptions ?? {})

    return await client.create(create, onStart)
  }

  if (!nameOrOptions) {
    throw new SandboxError(
      'invalid_request',
      "A sandbox name can't be empty. Leave the name out to get a sandbox with a name that Netlify generates.",
    )
  }

  const { client, create, onStart } = split(options)

  return await client.resolve(nameOrOptions, create, onStart)
}

/**
 * Deletes a sandbox by its name, without fetching it first.
 *
 *     await deleteSandbox('build')
 */
export const deleteSandbox = async (
  name: string,
  { signal, ...options }: ClientOptions & { signal?: AbortSignal } = {},
): Promise<void> => {
  if (typeof name !== 'string' || !name) {
    throw new SandboxError('invalid_request', 'deleteSandbox needs the name of the sandbox.')
  }

  await new Client(options).delete(name, { signal })
}
