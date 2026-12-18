// We ask the visitor to sign in when a response has this header. Its value is
// the path we send them back to, or `1` for the page they asked for.
export const SIGN_IN_HEADER = 'x-nf-sign-in'

// We pass the signed-in user to the runtimes in this request header.
export const ACCESS_INFO_HEADER = 'x-nf-access-info'

export const SIGN_IN_PATH = '/.netlify/dev/sign-in'
export const SIGN_OUT_PATH = '/.netlify/dev/sign-out'

export const DOCS_URL = 'https://docs.netlify.com/manage/security/secure-access-to-sites/sign-in-with-netlify/'
