const COOKIE_NAME = 'nf_dev_user'

// How many minutes a local sign-in lasts unless the visitor picks another
// number. Production always uses 60.
export const DEFAULT_SESSION_MINUTES = 60

// Browsers keep a cookie for at most 400 days, so we never ask for longer.
export const MAX_SESSION_MINUTES = 400 * 24 * 60

export interface LocalUser {
  id: string
  email: string
}

export interface Session extends LocalUser {
  exp: number
}

/**
 * Returns the `Set-Cookie` value that signs `user` in for `minutes`.
 */
export const createSessionCookie = (user: LocalUser, minutes: number) => {
  const seconds = minutes * 60
  const session: Session = { ...user, exp: Math.floor(Date.now() / 1000) + seconds }
  const value = Buffer.from(JSON.stringify(session)).toString('base64url')

  return `${COOKIE_NAME}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${seconds.toString()}`
}

/**
 * Returns the `Set-Cookie` value that signs the visitor out.
 */
export const clearSessionCookie = () => `${COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`

/**
 * Returns the session in a `Cookie` header, or `undefined` if there's none or
 * it has expired.
 */
export const readSession = (cookieHeader: string | null | undefined): Session | undefined => {
  const value = cookieHeader
    ?.split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${COOKIE_NAME}=`))
    ?.slice(COOKIE_NAME.length + 1)

  if (!value) {
    return undefined
  }

  try {
    const session = JSON.parse(Buffer.from(value, 'base64url').toString('utf8')) as Partial<Session>
    const isValid =
      typeof session.id === 'string' &&
      typeof session.email === 'string' &&
      typeof session.exp === 'number' &&
      session.exp > Date.now() / 1000

    return isValid ? (session as Session) : undefined
  } catch {
    return undefined
  }
}

/**
 * Returns the `x-nf-access-info` value for a session, in the format the
 * runtimes read.
 */
export const getAccessInfo = (session: Session) => {
  const claims = { user_id: session.id, email: session.email, exp: session.exp }

  return Buffer.from(JSON.stringify(claims)).toString('base64')
}

/**
 * Parses the duration field of the sign-in form. Returns `undefined` for
 * anything that isn't a whole number of minutes above 0.
 */
export const parseMinutes = (text: string) => {
  if (!/^\d+$/.test(text)) {
    return undefined
  }

  const minutes = Math.min(Number(text), MAX_SESSION_MINUTES)

  return minutes > 0 ? minutes : undefined
}
