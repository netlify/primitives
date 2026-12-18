# @netlify/access

[![@netlify/access version](https://npmx.dev/api/registry/badge/version/@netlify/access?color=28b5ac&name=true)](https://npmx.dev/package/@netlify/access)
[![license](https://npmx.dev/api/registry/badge/license/@netlify/access?color=28b5ac)](https://npmx.dev/package/@netlify/access)
[![node](https://npmx.dev/api/registry/badge/engines/@netlify/access?color=28b5ac)](https://npmx.dev/package/@netlify/access)
[![downloads/mo](https://npmx.dev/api/registry/badge/downloads/@netlify/access?color=28b5ac)](https://npmx.dev/package/@netlify/access)

Ask visitors to sign in with their Netlify account from your functions, edge functions, or Netlify Server. Only members
of your Netlify team can sign in. Once they do, your code knows who they are through `context.user`.

Learn more in
[Sign in with Netlify](https://docs.netlify.com/manage/security/secure-access-to-sites/sign-in-with-netlify/).

## Installation

```bash
npm install @netlify/access
```

## Require sign-in

`context.user` returns information about the visitor who signed in. If no one has signed in, it's `undefined`.

In that case, return the result of `redirectToSignIn()`. It takes the visitor through the sign-in flow and then brings
them back to the same page, now signed in.

### Functions

```ts
import { redirectToSignIn } from '@netlify/access'
import type { Config, Context } from '@netlify/functions'

export default async (req: Request, context: Context) => {
  if (!context.user) {
    return redirectToSignIn()
  }

  return new Response(`Hello, ${context.user.email}`)
}

export const config: Config = {
  path: '/dashboard',
}
```

### Edge Functions

```ts
import { redirectToSignIn } from '@netlify/access'
import type { Config, Context } from '@netlify/edge-functions'

export default async (req: Request, context: Context) => {
  if (!context.user) {
    return redirectToSignIn()
  }

  return new Response(`Hello, ${context.user.email}`)
}

export const config: Config = {
  path: '/admin',
}
```

### Server

```ts
import { redirectToSignIn } from '@netlify/access'
import { getContext } from '@netlify/server'
import express from 'express'

const app = express()

app.get('/dashboard', (req, res) => {
  const { user } = getContext()

  if (!user) {
    return redirectToSignIn(res)
  }

  res.send(`Hello, ${user.email}`)
})

export default app
```

With a framework that writes to a Node.js response, such as Express, pass the response to `redirectToSignIn`. With a
handler that returns a `Response`, call it without one, like in a function.

<!-- prettier-ignore -->
> [!WARNING]
> Only return `redirectToSignIn()` when `context.user` is `undefined`. If the visitor is already signed in, sending them
> to sign in again would never end. Instead, we show them a `403` error.

## Redirect path

By default, visitors come back to the page they started on. To send them to a different page on your site, pass the path
as `redirectPath`.

```ts
return redirectToSignIn({ redirectPath: '/dashboard/welcome' })
```

With a Node.js response, pass the options after it.

```ts
return redirectToSignIn(res, { redirectPath: '/dashboard/welcome' })
```

The path starts with `/` and can include a query string, like `/reports?year=2026`. You can't send visitors to another
site. A full URL, or a path that starts with `//`, throws a `TypeError`.
