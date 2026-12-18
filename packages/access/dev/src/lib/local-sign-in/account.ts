import type { LocalUser } from './session.js'

/**
 * Returns the Netlify account that owns `apiToken`, for pre-filling the local
 * sign-in form.
 */
export const getAccountUser = async (apiToken: string, apiURL = 'https://api.netlify.com'): Promise<LocalUser> => {
  const res = await fetch(new URL('/api/v1/user', apiURL), {
    headers: { authorization: `Bearer ${apiToken}` },
  })

  if (!res.ok) {
    throw new Error(`Could not load the Netlify account (status ${res.status.toString()})`)
  }

  const { id, email } = (await res.json()) as Partial<LocalUser>
  if (typeof id !== 'string' || typeof email !== 'string') {
    throw new Error('The Netlify account has no ID or email')
  }

  return { id, email }
}
