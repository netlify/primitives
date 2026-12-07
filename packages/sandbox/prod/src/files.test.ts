import { expect, test } from 'vitest'

import { SandboxError } from './error.js'
import { client, json, mockFetch, payload, type FetchMock } from './test_helpers.js'

const API = `https://${payload.hostname}/.netlify/sandbox`

// requestOf reads a recorded file request back. Unlike a command, its body
// isn't JSON.
const requestOf = (fetch: FetchMock, index: number) => {
  const [input, init = {}] = fetch.mock.calls[index]

  return { url: input as string, ...(init as RequestInit & { duplex?: string }) }
}

const entry = { name: 'notes.txt', type: 'file', size: 5, mode: '644', modified_at: '2026-11-25T10:00:00Z' }

test('reads a file as text, as bytes and as a stream', async () => {
  const bytes = new Uint8Array([0, 255, 128, 10])
  const fetch = mockFetch(json(payload, 201), new Response('héllo'), new Response(bytes), new Response(bytes))
  const sandbox = await client(fetch).create()

  await expect(sandbox.files.read('notes.txt')).resolves.toBe('héllo')
  await expect(sandbox.files.readBytes('/work/blob.bin')).resolves.toStrictEqual(bytes)

  const stream = await sandbox.files.stream('/work/blob.bin')
  expect(new Uint8Array(await new Response(stream).arrayBuffer())).toStrictEqual(bytes)

  expect(requestOf(fetch, 1)).toMatchObject({ url: `${API}/files?path=notes.txt`, method: 'GET' })
  expect(requestOf(fetch, 2).url).toBe(`${API}/files?path=%2Fwork%2Fblob.bin`)
  expect(requestOf(fetch, 1).headers).toStrictEqual({ authorization: 'Bearer token' })
})

const partial = (body: BodyInit, range: string, size: number) =>
  new Response(body, { status: 206, headers: { 'content-range': `bytes ${range}/${String(size)}` } })

test('reads part of a file with a Range header', async () => {
  const fetch = mockFetch(
    json(payload, 201),
    partial('llo', '2-4', 10),
    partial(new Uint8Array([3, 4]), '3-4', 10),
    partial(new Uint8Array([7, 8, 9]), '7-9', 10),
    partial(new Uint8Array([0, 1]), '0-1', 10),
  )
  const sandbox = await client(fetch).create()

  await expect(sandbox.files.read('notes.txt', { offset: 2, length: 3 })).resolves.toBe('llo')
  await expect(sandbox.files.readBytes('blob.bin', { offset: 3, length: 2 })).resolves.toStrictEqual(
    new Uint8Array([3, 4]),
  )

  const stream = await sandbox.files.stream('blob.bin', { offset: 7 })
  expect(new Uint8Array(await new Response(stream).arrayBuffer())).toStrictEqual(new Uint8Array([7, 8, 9]))

  await sandbox.files.readBytes('blob.bin', { length: 2 })

  expect(requestOf(fetch, 1)).toMatchObject({
    url: `${API}/files?path=notes.txt`,
    method: 'GET',
    headers: { authorization: 'Bearer token', range: 'bytes=2-4' },
  })
  expect(requestOf(fetch, 2).headers).toMatchObject({ range: 'bytes=3-4' })
  expect(requestOf(fetch, 3).headers).toMatchObject({ range: 'bytes=7-' })
  expect(requestOf(fetch, 4).headers).toMatchObject({ range: 'bytes=0-1' })
})

test('sends no Range header for a read of the whole file', async () => {
  const fetch = mockFetch(json(payload, 201), new Response('hello'))
  const sandbox = await client(fetch).create()

  await expect(sandbox.files.read('notes.txt', { offset: 0 })).resolves.toBe('hello')
  expect(requestOf(fetch, 1).headers).toStrictEqual({ authorization: 'Bearer token' })
})

test('cuts the range out of the whole file when the sandbox sends all of it', async () => {
  const whole = () => {
    // We send small chunks, so the range starts in one chunk and ends in another.
    const chunks = [
      new Uint8Array([0, 1, 2]),
      new Uint8Array([3, 4, 5]),
      new Uint8Array([6, 7, 8]),
      new Uint8Array([9]),
    ]

    return new Response(
      new ReadableStream<Uint8Array>({
        pull(controller) {
          const chunk = chunks.shift()

          if (chunk) {
            controller.enqueue(chunk)
          } else {
            controller.close()
          }
        },
      }),
    )
  }
  const fetch = mockFetch(json(payload, 201), whole(), whole(), whole(), new Response('héllo'))
  const sandbox = await client(fetch).create()

  await expect(sandbox.files.readBytes('/proc/x', { offset: 2, length: 5 })).resolves.toStrictEqual(
    new Uint8Array([2, 3, 4, 5, 6]),
  )
  await expect(sandbox.files.readBytes('/proc/x', { offset: 8 })).resolves.toStrictEqual(new Uint8Array([8, 9]))
  await expect(sandbox.files.readBytes('/proc/x', { offset: 8, length: 50 })).resolves.toStrictEqual(
    new Uint8Array([8, 9]),
  )
  await expect(sandbox.files.read('/proc/x', { offset: 3 })).resolves.toBe('llo')
})

test('rejects an offset past the end of the whole file the sandbox sends', async () => {
  const fetch = mockFetch(
    json(payload, 201),
    new Response('hello'),
    new Response('hello'),
    new Response(null),
    new Response(null),
  )
  const sandbox = await client(fetch).create()
  const pastEnd = { code: 'range_not_satisfiable', message: 'The offset 5 is past the end of /proc/x' }

  await expect(sandbox.files.readBytes('/proc/x', { offset: 5 })).rejects.toMatchObject(pastEnd)

  const stream = await sandbox.files.stream('/proc/x', { offset: 5, length: 2 })
  await expect(new Response(stream).arrayBuffer()).rejects.toMatchObject(pastEnd)

  await expect(sandbox.files.read('/proc/x', { offset: 5 })).rejects.toMatchObject(pastEnd)

  // An empty file read from the start is empty, not an error.
  await expect(sandbox.files.readBytes('/proc/x', { length: 2 })).resolves.toStrictEqual(new Uint8Array([]))
})

test('slices with the range it asked for, even if the options change while it waits', async () => {
  const fetch = mockFetch(json(payload, 201))
  const sandbox = await client(fetch).create()
  let answer = (_: Response) => {}

  fetch.mockReturnValueOnce(new Promise((resolve) => (answer = resolve)))

  const options = { offset: 1, length: 2 }
  const read = sandbox.files.read('/proc/x', options)

  options.offset = 3
  answer(new Response('hello'))

  await expect(read).resolves.toBe('el')
})

test('stops reading the whole file once it has the range', async () => {
  let pulls = 0
  let cancelled = false
  const body = new ReadableStream<Uint8Array>({
    pull(controller) {
      pulls++
      controller.enqueue(new Uint8Array([pulls]))
    },
    cancel() {
      cancelled = true
    },
  })
  const fetch = mockFetch(json(payload, 201), new Response(body))
  const sandbox = await client(fetch).create()

  await expect(sandbox.files.readBytes('/dev/endless', { offset: 1, length: 2 })).resolves.toStrictEqual(
    new Uint8Array([2, 3]),
  )
  expect(cancelled).toBe(true)
})

test('turns a 416 into an error that names the offset', async () => {
  const fetch = mockFetch(
    json(payload, 201),
    new Response('invalid range: failed to overlap\n', {
      status: 416,
      headers: { 'content-range': 'bytes */10', 'x-nf-request-id': 'req-1' },
    }),
  )
  const sandbox = await client(fetch).create()
  const error = await sandbox.files.readBytes('notes.txt', { offset: 10 }).catch((err: unknown) => err)

  expect(error).toBeInstanceOf(SandboxError)
  expect(error).toMatchObject({ code: 'range_not_satisfiable', status: 416, requestID: 'req-1' })
  expect((error as SandboxError).message).toContain('The offset 10 is past the end of notes.txt')
})

test('names the offset it used in a 416 for a read without one', async () => {
  const fetch = mockFetch(json(payload, 201), new Response('invalid range: failed to overlap\n', { status: 416 }))
  const sandbox = await client(fetch).create()

  await expect(sandbox.files.readBytes('empty.txt', { length: 4 })).rejects.toMatchObject({
    code: 'range_not_satisfiable',
    message: expect.stringContaining('The offset 0 is past the end of empty.txt') as unknown,
  })
})

test.each([
  [{ offset: -1 }, 'The offset must be a whole number of bytes, not -1'],
  [{ offset: 1.5 }, 'The offset must be a whole number of bytes, not 1.5'],
  [{ length: 0 }, 'The length must be a whole number of bytes above zero, not 0'],
  [{ offset: 4, length: Number.NaN }, 'The length must be a whole number of bytes above zero, not NaN'],
])('rejects the range %o without sending a request', async (range, message) => {
  const fetch = mockFetch(json(payload, 201))
  const sandbox = await client(fetch).create()

  await expect(sandbox.files.readBytes('notes.txt', range)).rejects.toMatchObject({ code: 'invalid_request', message })
  expect(fetch).toHaveBeenCalledTimes(1)
})

test('writes the contents as the request body, whatever they are', async () => {
  const fetch = mockFetch(json(payload, 201), json({ size: 3 }), json({ size: 4 }), json({ size: 2 }))
  const sandbox = await client(fetch).create()
  const bytes = new Uint8Array([0, 255, 128, 10])
  const stream = new Blob(['ab']).stream()

  await sandbox.files.write('/work/a b&c.txt', 'one')
  await sandbox.files.write('run.sh', bytes, { mode: 0o755 })
  await sandbox.files.write('big.bin', stream)

  expect(requestOf(fetch, 1)).toMatchObject({
    url: `${API}/files?path=%2Fwork%2Fa+b%26c.txt`,
    method: 'PUT',
    body: 'one',
    headers: { authorization: 'Bearer token', 'content-type': 'application/octet-stream' },
  })
  expect(requestOf(fetch, 1).duplex).toBeUndefined()
  expect(requestOf(fetch, 2)).toMatchObject({ url: `${API}/files?path=run.sh&mode=755`, body: bytes })

  // A stream is only sent as it is read when fetch is asked to.
  expect(requestOf(fetch, 3)).toMatchObject({ body: stream, duplex: 'half' })
})

test('lists and describes entries', async () => {
  const fetch = mockFetch(
    json(payload, 201),
    json({ entries: [entry, { ...entry, name: 'src', type: 'directory', mode: '755' }] }),
    json(entry),
  )
  const sandbox = await client(fetch).create()
  const expected = { name: 'notes.txt', type: 'file', size: 5, mode: 0o644, modifiedAt: new Date(entry.modified_at) }

  await expect(sandbox.files.list('/work')).resolves.toStrictEqual([
    expected,
    { ...expected, name: 'src', type: 'directory', mode: 0o755 },
  ])
  await expect(sandbox.files.stat('/work/notes.txt')).resolves.toStrictEqual(expected)

  expect(requestOf(fetch, 1).url).toBe(`${API}/files/entries?path=%2Fwork`)
  expect(requestOf(fetch, 2).url).toBe(`${API}/files/info?path=%2Fwork%2Fnotes.txt`)
})

test('lists the root when no path is given', async () => {
  const fetch = mockFetch(json(payload, 201), json({ entries: [] }))
  const sandbox = await client(fetch).create()

  await expect(sandbox.files.list()).resolves.toStrictEqual([])
  expect(requestOf(fetch, 1).url).toBe(`${API}/files/entries?path=%2F`)
})

test('says whether a path exists, and rejects when it could not tell', async () => {
  const fetch = mockFetch(
    json(payload, 201),
    json(entry),
    json({ error: '/nope: no such file or directory' }, 404),
    json({ error: 'boom' }, 502),
  )
  const sandbox = await client(fetch).create()

  await expect(sandbox.files.exists('notes.txt')).resolves.toBe(true)
  await expect(sandbox.files.exists('/nope')).resolves.toBe(false)
  await expect(sandbox.files.exists('/nope')).rejects.toMatchObject({ code: 'unavailable' })
})

test('removes a file, or a directory and everything in it', async () => {
  const fetch = mockFetch(json(payload, 201), new Response(null, { status: 204 }), new Response(null, { status: 204 }))
  const sandbox = await client(fetch).create()

  await sandbox.files.remove('notes.txt')
  await sandbox.files.remove('/work/src', { recursive: true })

  expect(requestOf(fetch, 1)).toMatchObject({ url: `${API}/files?path=notes.txt`, method: 'DELETE' })
  expect(requestOf(fetch, 2).url).toBe(`${API}/files?path=%2Fwork%2Fsrc&recursive=true`)
})

test.each([
  [404, 'not_found'],
  [409, 'file_error'],
  [507, 'file_error'],
  [502, 'unavailable'],
])('turns a %i into an error with the reason and the code %s', async (status, code) => {
  const fetch = mockFetch(json(payload, 201), json({ error: '/work: is a directory' }, status))
  const sandbox = await client(fetch).create()
  const error = await sandbox.files.read('/work').catch((err: unknown) => err)

  expect(error).toBeInstanceOf(SandboxError)
  expect((error as SandboxError).code).toBe(code)
  expect((error as SandboxError).status).toBe(status)
  expect((error as SandboxError).message).toContain('/work: is a directory')
})

test('rejects with a SandboxError when the request never gets an answer', async () => {
  const fetch = mockFetch(json(payload, 201))
  const sandbox = await client(fetch).create()
  const failure = new TypeError('fetch failed')

  fetch.mockRejectedValueOnce(failure)

  const call = sandbox.files.read('notes.txt')

  await expect(call).rejects.toBeInstanceOf(SandboxError)
  await expect(call).rejects.toMatchObject({
    code: 'unavailable',
    message: `GET ${API}/files?path=notes.txt could not be sent: fetch failed`,
    cause: failure,
  })
})

test('rejects with the reason given when the caller aborts', async () => {
  const fetch = mockFetch(json(payload, 201))
  const sandbox = await client(fetch).create()
  const controller = new AbortController()
  const reason = new Error('changed my mind')

  controller.abort(reason)
  fetch.mockRejectedValueOnce(reason)

  await expect(sandbox.files.read('notes.txt', { signal: controller.signal })).rejects.toBe(reason)
})
