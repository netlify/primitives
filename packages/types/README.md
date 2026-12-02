# @netlify/types

[![@netlify/types version](https://npmx.dev/api/registry/badge/version/@netlify/types?color=28b5ac&name=true)](https://npmx.dev/package/@netlify/types)
[![license](https://npmx.dev/api/registry/badge/license/@netlify/types?color=28b5ac)](https://npmx.dev/package/@netlify/types)
[![node](https://npmx.dev/api/registry/badge/engines/@netlify/types?color=28b5ac)](https://npmx.dev/package/@netlify/types)
[![downloads/mo](https://npmx.dev/api/registry/badge/downloads/@netlify/types?color=28b5ac)](https://npmx.dev/package/@netlify/types)

TypeScript types for Netlify platform primitives.

## Installation

```shell
npm install @netlify/types
```

### Requirements

- Node.js 16.0.0 and above

## Usage

This package provides TypeScript type definitions for various Netlify platform primitives. Import the types you need in
your TypeScript code:

```typescript
import type { FunctionContext } from '@netlify/types'
import type { NetlifyGlobal } from '@netlify/types'
```

If you're writing a function, an edge function or a server, you can also import its context as `Context` from
`@netlify/functions`, `@netlify/edge-functions` or `@netlify/server`.

## Types

The package includes TypeScript definitions for:

- `FunctionContext`: the context object of a request handled by a
  [Netlify Function](https://docs.netlify.com/build/functions/api/#context-object)
- `EdgeFunctionContext`: the context object of a request handled by a
  [Netlify Edge Function](https://docs.netlify.com/build/edge-functions/api/#netlify-specific-context-object), which
  adds `next()` to call the next item in the request chain
- `ServerContext`: the context object of a request handled by a
  [Netlify Server](https://docs.netlify.com/build/server/api/#context), which has no `params` or `next()` and adds
  `deploy.branch`
- `Context`: a context object with the members of all of the above, for code that runs on more than one kind of compute.
  Prefer the type of the compute you're writing.
- `NetlifyGlobal`: Type definitions for Netlify's global variables

## Contributing

Contributions are welcome! If you encounter any issues or have suggestions for improvements, please open an issue or
submit a pull request.
