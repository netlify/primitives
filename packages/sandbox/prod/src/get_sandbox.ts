import { type ClientOptions, type CreateSandboxOptions, Client } from './client.js'
import { SandboxError } from './error.js'
import type { Sandbox } from './sandbox.js'

export interface SandboxOptions extends ClientOptions, CreateSandboxOptions {}

const split = ({ apiURL, fetch, siteID, token, ...create }: SandboxOptions) => ({
  client: new Client({ apiURL, fetch, siteID, token }),
  create,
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
    const { client, create } = split(nameOrOptions ?? {})

    return await client.create(create)
  }

  if (!nameOrOptions) {
    throw new SandboxError(
      'invalid_request',
      "A sandbox name can't be empty. Leave the name out to get a sandbox with a name that Netlify generates.",
    )
  }

  const { client, create } = split(options)

  return await client.resolve(nameOrOptions, create)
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
