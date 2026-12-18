import { writeFile } from 'node:fs/promises'
import path from 'node:path'

import { describe, expect, test, beforeAll, afterAll, vi } from 'vitest'

import { HTTPServer } from '@netlify/dev-utils'
import { Fixture } from '@netlify/test-utils'
import { EdgeFunctionsHandler } from './main.js'

describe('`EdgeFunctionsHandler`', () => {
  let serverAddress: string
  let server: HTTPServer

  const geolocation = {
    city: 'San Francisco',
    country: { code: 'US', name: 'United States' },
    subdivision: { code: 'CA', name: 'California' },
    longitude: 0,
    latitude: 0,
    timezone: 'UTC',
  }

  beforeAll(async () => {
    server = new HTTPServer(async () => new Response('From origin'))

    serverAddress = await server.start()
  })

  afterAll(async () => {
    await server.stop()
  })

  test('Runs an edge function', async () => {
    const fixture = new Fixture()
      .withFile(
        'netlify.toml',
        `[build]
        publish = "public"
        `,
      )
      .withFile(
        'netlify/edge-functions/echo.mjs',
        `export default async (req, context) => Response.json({
             env: {
               VAR_1: Netlify.env.get("VAR_1"),
               VAR_2: Netlify.env.get("VAR_2")             
             },
             geo: context.geo,
             params: context.params,
             path: context.path,
             server: context.server,
             site: context.site,
             url: context.url
           });
           
           export const config = { path: "/echo" };`,
      )

    const directory = await fixture.create()
    const handler = new EdgeFunctionsHandler({
      configDeclarations: [],
      directories: [path.resolve(directory, 'netlify/edge-functions')],
      env: {
        VAR_1: 'value1',
        VAR_2: 'value2',
      },
      geolocation,
      logger: console,
      siteID: '123',
      siteName: 'test',
    })

    const req = new Request('https://site.netlify/echo')
    req.headers.set('x-nf-request-id', 'req-id')

    const match = await handler.match(req)
    expect(match).toBeTruthy()

    const res = await match?.handle(req, serverAddress)

    expect(await res?.json()).toStrictEqual({
      env: { VAR_1: 'value1', VAR_2: 'value2' },
      geo: {
        city: 'San Francisco',
        country: { code: 'US', name: 'United States' },
        subdivision: { code: 'CA', name: 'California' },
        longitude: 0,
        latitude: 0,
        timezone: 'UTC',
      },
      params: {},
      path: '/echo',
      server: { region: 'dev' },
      site: { id: '123', name: 'test', url: serverAddress },
      url: `${serverAddress}/echo`,
    })

    await fixture.destroy()
  })

  test('Runs an edge function that uses the `Netlify` global at the top level', async () => {
    const fixture = new Fixture()
      .withFile(
        'netlify.toml',
        `[build]
        publish = "public"
        `,
      )
      .withFile(
        'netlify/edge-functions/echo.mjs',
        `const VAR_1 = Netlify.env.get("VAR_1");

        export default async () => Response.json({ VAR_1 });

        export const config = { path: "/echo" };`,
      )

    const directory = await fixture.create()
    const handler = new EdgeFunctionsHandler({
      configDeclarations: [],
      directories: [path.resolve(directory, 'netlify/edge-functions')],
      env: {
        VAR_1: 'value1',
      },
      geolocation,
      logger: console,
      siteID: '123',
      siteName: 'test',
    })

    const req = new Request('https://site.netlify/echo')
    req.headers.set('x-nf-request-id', 'req-id')

    const match = await handler.match(req)
    expect(match).toBeTruthy()

    const res = await match?.handle(req, serverAddress)

    expect(await res?.json()).toStrictEqual({ VAR_1: 'value1' })

    await fixture.destroy()
  })

  test('Runs an edge function with a passthrough call', async () => {
    const fixture = new Fixture()
      .withFile(
        'netlify.toml',
        `[build]
        publish = "public"
        `,
      )
      .withFile(
        'netlify/edge-functions/echo.mjs',
        `export default async (req, context) => {
          const res = await context.next();
          const text = await res.text();

          return new Response(text.toUpperCase(), res);
        }
           
        export const config = { path: "/yell" };`,
      )

    const directory = await fixture.create()
    const handler = new EdgeFunctionsHandler({
      configDeclarations: [],
      directories: [path.resolve(directory, 'netlify/edge-functions')],
      env: {
        VAR_1: 'value1',
        VAR_2: 'value2',
      },
      geolocation,
      logger: console,
      siteID: '123',
      siteName: 'test',
    })

    const req = new Request('https://site.netlify/yell')
    req.headers.set('x-nf-request-id', 'req-id')

    const match = await handler.match(req)
    expect(match).toBeTruthy()

    const res = await match?.handle(req, serverAddress)

    expect(await res?.text()).toStrictEqual('FROM ORIGIN')

    await fixture.destroy()
  })

  test('Runs an edge function with an npm package', async () => {
    const fixture = new Fixture()
      .withFile(
        'netlify.toml',
        `[build]
        publish = "public"
        `,
      )
      .withFile(
        'netlify/edge-functions/slugify.mjs',
        `import slugify from 'slugify'

        export default async (req) => {
          const text = new URL(req.url).searchParams.get('text') || ''
          const slug = slugify(text, { lower: true })
          
          return Response.json({ slug })
        }
           
        export const config = { path: "/slugify" };`,
      )
      .withPackages({
        slugify: '^1.6.0',
      })

    const directory = await fixture.create()
    const handler = new EdgeFunctionsHandler({
      configDeclarations: [],
      directories: [path.resolve(directory, 'netlify/edge-functions')],
      env: {
        VAR_1: 'value1',
        VAR_2: 'value2',
      },
      geolocation,
      logger: console,
      siteID: '123',
      siteName: 'test',
    })

    const req = new Request('https://site.netlify/slugify?text=Hello World')
    req.headers.set('x-nf-request-id', 'req-id')

    const match = await handler.match(req)
    expect(match).toBeTruthy()

    const res = await match?.handle(req, serverAddress)

    expect(await res?.json()).toStrictEqual({
      slug: 'hello-world',
    })

    await fixture.destroy()
  })

  test('Runs an edge function with header conditions', async () => {
    const fixture = new Fixture()
      .withFile(
        'netlify.toml',
        `[build]
        publish = "public"
        `,
      )
      .withFile(
        'netlify/edge-functions/echo.mjs',
        `export default async (req, context) => new Response("Hello from edge function");
           
         export const config = {
           path: "/echo",
           header: {
             "x-present": true,
             "x-absent": false,
             "x-match": "something"
           }
         };`,
      )

    const directory = await fixture.create()
    const handler = new EdgeFunctionsHandler({
      configDeclarations: [],
      directories: [path.resolve(directory, 'netlify/edge-functions')],
      env: {},
      geolocation,
      logger: console,
      siteID: '123',
      siteName: 'test',
    })

    const req1 = new Request('https://site.netlify/echo')
    req1.headers.set('x-nf-request-id', 'req-id')
    expect(await handler.match(req1)).toBeFalsy()

    const req2 = new Request('https://site.netlify/echo')
    req2.headers.set('x-nf-request-id', 'req-id')
    req2.headers.set('x-present', '1')
    req2.headers.set('x-match', 'something good')
    expect(await handler.match(req2)).toBeTruthy()

    const req3 = new Request('https://site.netlify/echo')
    req3.headers.set('x-nf-request-id', 'req-id')
    req3.headers.set('x-present', '1')
    req3.headers.set('x-absent', '1')
    req3.headers.set('x-match', 'something good')
    expect(await handler.match(req3)).toBeFalsy()

    await fixture.destroy()
  })

  test('Extracts the function configs again only when a function file changes', async () => {
    const fixture = new Fixture()
      .withFile(
        'netlify.toml',
        `[build]
        publish = "public"
        `,
      )
      .withFile(
        'netlify/edge-functions/echo.mjs',
        `export default async () => new Response("Hello from edge function");

        export const config = { path: "/one" };`,
      )

    const directory = await fixture.create()
    const handler = new EdgeFunctionsHandler({
      configDeclarations: [],
      directories: [path.resolve(directory, 'netlify/edge-functions')],
      env: {},
      geolocation,
      logger: console,
      siteID: '123',
      siteName: 'test',
    })

    const fetchSpy = vi.spyOn(globalThis, 'fetch')
    const configRequests = () => fetchSpy.mock.calls.filter(([, init]) => init?.method === 'NETLIFYCONFIG').length

    try {
      expect(await handler.match(new Request('https://site.netlify/one'))).toBeTruthy()
      expect(await handler.match(new Request('https://site.netlify/one'))).toBeTruthy()
      expect(await handler.match(new Request('https://site.netlify/two'))).toBeFalsy()
      expect(configRequests()).toBe(1)

      await writeFile(
        path.resolve(directory, 'netlify/edge-functions/echo.mjs'),
        `export default async () => new Response("Hello from edge function");

        export const config = { path: "/two" };`,
      )

      await vi.waitFor(async () => {
        expect(await handler.match(new Request('https://site.netlify/two'))).toBeTruthy()
      })
      expect(await handler.match(new Request('https://site.netlify/one'))).toBeFalsy()
      expect(configRequests()).toBeGreaterThan(1)
    } finally {
      fetchSpy.mockRestore()
      await handler.stop()
      await fixture.destroy()
    }
  })

  test('Extracts the function configs again when a module that a function imports changes', async () => {
    const fixture = new Fixture()
      .withFile(
        'netlify.toml',
        `[build]
        publish = "public"
        `,
      )
      .withFile('lib/path.mjs', `export const path = "/one";`)
      .withFile(
        'netlify/edge-functions/echo.mjs',
        `import { path } from "../../lib/path.mjs";

        export default async () => new Response("Hello from edge function");

        export const config = { path };`,
      )

    const directory = await fixture.create()
    const handler = new EdgeFunctionsHandler({
      configDeclarations: [],
      directories: [path.resolve(directory, 'netlify/edge-functions')],
      env: {},
      geolocation,
      logger: console,
      siteID: '123',
      siteName: 'test',
    })

    try {
      expect(await handler.match(new Request('https://site.netlify/one'))).toBeTruthy()

      // The handler starts to watch the imported module after the extraction.
      await vi.waitFor(async () => {
        await writeFile(path.resolve(directory, 'lib/path.mjs'), `export const path = "/two";`)
        expect(await handler.match(new Request('https://site.netlify/two'))).toBeTruthy()
      })
      expect(await handler.match(new Request('https://site.netlify/one'))).toBeFalsy()
    } finally {
      await handler.stop()
      await fixture.destroy()
    }
  })

  test('Extracts the function configs again when an imported module changes during the first extraction', async () => {
    const fixture = new Fixture()
      .withFile(
        'netlify.toml',
        `[build]
        publish = "public"
        `,
      )
      .withFile('lib/path.mjs', `export const path = "/one";`)
      .withFile(
        'netlify/edge-functions/echo.mjs',
        `import { path } from "../../lib/path.mjs";

        await new Promise((resolve) => setTimeout(resolve, 1_000));

        export default async () => new Response("Hello from edge function");

        export const config = { path };`,
      )

    const directory = await fixture.create()
    const handler = new EdgeFunctionsHandler({
      configDeclarations: [],
      directories: [path.resolve(directory, 'netlify/edge-functions')],
      env: {},
      geolocation,
      logger: console,
      siteID: '123',
      siteName: 'test',
    })

    const fetchSpy = vi.spyOn(globalThis, 'fetch')

    try {
      const pending = handler.match(new Request('https://site.netlify/one'))

      // Change the module after Deno read it, but before the extraction ends.
      await vi.waitFor(
        () => {
          expect(fetchSpy.mock.calls.some(([, init]) => init?.method === 'NETLIFYCONFIG')).toBe(true)
        },
        { timeout: 5_000 },
      )
      await new Promise((resolve) => setTimeout(resolve, 500))
      await writeFile(path.resolve(directory, 'lib/path.mjs'), `export const path = "/two";`)

      expect(await pending).toBeTruthy()

      await vi.waitFor(
        async () => {
          const req = new Request('https://site.netlify/two')
          req.headers.set('x-nf-request-id', 'req-id')
          const match = await handler.match(req)
          const res = await match?.handle(req, serverAddress)

          expect(await res?.text()).toBe('Hello from edge function')
        },
        { timeout: 5_000 },
      )
      expect(await handler.match(new Request('https://site.netlify/one'))).toBeFalsy()
    } finally {
      fetchSpy.mockRestore()
      await handler.stop()
      await fixture.destroy()
    }
  }, 15_000)

  test('Stops waiting for a config extraction that takes too long', async () => {
    const fixture = new Fixture()
      .withFile(
        'netlify.toml',
        `[build]
        publish = "public"
        `,
      )
      .withFile(
        'netlify/edge-functions/slow.mjs',
        `await new Promise((resolve) => setTimeout(resolve, 1_000));

        export default async () => new Response("Hello from edge function");

        export const config = { path: "/slow" };`,
      )

    const directory = await fixture.create()
    const logger = { error: vi.fn(), log: vi.fn(), warn: vi.fn() }
    const handler = new EdgeFunctionsHandler({
      configDeclarations: [{ function: 'slow', path: '/declared-in-toml' }],
      directories: [path.resolve(directory, 'netlify/edge-functions')],
      env: {},
      geolocation,
      logger,
      requestTimeout: 300,
      siteID: '123',
      siteName: 'test',
    })

    const fetchSpy = vi.spyOn(globalThis, 'fetch')
    const configRequests = () => fetchSpy.mock.calls.filter(([, init]) => init?.method === 'NETLIFYCONFIG').length

    try {
      // Wait for the Deno server to start, so that the time limit applies only
      // to the extractions below.
      await handler.match(new Request('https://site.netlify/other'))

      const requestsBefore = configRequests()

      // The request that waits stops waiting after the time limit. The handler
      // logs the error and lets the request pass through.
      expect(await handler.match(new Request('https://site.netlify/slow'))).toBeFalsy()
      expect(logger.error).toHaveBeenCalledWith(
        expect.stringContaining('Timed out after 300ms while reading the edge function configs'),
      )

      // The next request starts a new extraction.
      await handler.match(new Request('https://site.netlify/slow'))
      expect(configRequests() - requestsBefore).toBe(2)

      // A request that `netlify.toml` routes to a function does not run
      // without the in-source config. It shows the error of the extraction.
      const declaredReq = new Request('https://site.netlify/declared-in-toml')
      const declaredMatch = await handler.match(declaredReq)
      expect(declaredMatch).toBeTruthy()
      const declaredRes = await declaredMatch?.handle(declaredReq, serverAddress)
      expect(declaredRes?.status).toBe(500)
      expect(await declaredRes?.text()).toContain('Timed out after 300ms while reading the edge function configs')
    } finally {
      fetchSpy.mockRestore()
      await handler.stop()
      await fixture.destroy()
    }
  })

  test('Skips an edge function that has unparseable code and logs its error once', async () => {
    const fixture = new Fixture()
      .withFile(
        'netlify.toml',
        `[build]
        publish = "public"
        `,
      )
      .withFile(
        'netlify/edge-functions/echo.mjs',
        `export default async () => new Response("Hello from edge function");

        export const config = { path: "/echo" };`,
      )
      .withFile(
        'netlify/edge-functions/unparseable.mjs',
        `export default async () => new Response("Hello");
           
        // This is the problem!
        export const config = { path: "/unparseable };`,
      )

    const directory = await fixture.create()
    const logger = { error: vi.fn(), log: vi.fn(), warn: vi.fn() }
    const handler = new EdgeFunctionsHandler({
      configDeclarations: [{ function: 'unparseable', path: '/declared-in-toml' }],
      directories: [path.resolve(directory, 'netlify/edge-functions')],
      env: {},
      geolocation,
      logger,
      requestTimeout: 1_000,
      siteID: '123',
      siteName: 'test',
    })

    try {
      // The function that loaded still runs.
      const echoReq = new Request('https://site.netlify/echo')
      echoReq.headers.set('x-nf-request-id', 'req-id')
      const echoMatch = await handler.match(echoReq)
      expect(echoMatch).toBeTruthy()
      const echoRes = await echoMatch?.handle(echoReq, serverAddress)
      expect(await echoRes?.text()).toBe('Hello from edge function')

      // Requests that no function matches pass through.
      expect(await handler.match(new Request('https://site.netlify/styles.css'))).toBeFalsy()
      expect(await handler.match(new Request('https://site.netlify/unparseable'))).toBeFalsy()

      // A request that `netlify.toml` routes to the broken function shows its error.
      const declaredReq = new Request('https://site.netlify/declared-in-toml')
      const declaredMatch = await handler.match(declaredReq)
      expect(declaredMatch).toBeTruthy()
      const declaredRes = await declaredMatch?.handle(declaredReq, serverAddress)
      expect(declaredRes?.status).toBe(500)
      expect(await declaredRes?.text()).toContain('Failed to parse edge function `unparseable`')

      expect(logger.error).toHaveBeenCalledTimes(1)
      expect(logger.error).toHaveBeenCalledWith(expect.stringContaining('Failed to parse edge function `unparseable`'))
    } finally {
      await handler.stop()
      await fixture.destroy()
    }
  })

  test('Aborts an invocation if the function takes too long to produce a response', async () => {
    const fixture = new Fixture()
      .withFile(
        'netlify.toml',
        `[build]
        publish = "public"
        `,
      )
      .withFile(
        'netlify/edge-functions/slow.mjs',
        `export default async () => {
          await new Promise(resolve => setTimeout(resolve, 2_000));

          return new Response("Done");
        };
           
        export const config = { path: "/slow" };`,
      )

    const directory = await fixture.create()
    const handler = new EdgeFunctionsHandler({
      configDeclarations: [],
      directories: [path.resolve(directory, 'netlify/edge-functions')],
      env: {},
      geolocation,
      logger: console,
      requestTimeout: 1_000,
      siteID: '123',
      siteName: 'test',
    })

    const req = new Request('https://site.netlify/slow')
    req.headers.set('x-nf-request-id', 'req-id')

    const match = await handler.match(req)
    expect(match).toBeTruthy()

    const res = await match?.handle(req, serverAddress)

    expect(res?.status).toBe(500)
    expect(await res?.text()).toContain('An edge function took too long to produce a response')

    await fixture.destroy()
  })
})
