import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, beforeEach, expect, it, vi } from 'vitest'

import { createServer, MAX_BODY_BYTES } from './create-server'

const app = {
  fetch: vi.fn(async (request: Request) => {
    await request.text()
    return new Response('from the app')
  }),
}

let clientDir: string
let server: ReturnType<typeof createServer>

beforeAll(async () => {
  clientDir = await mkdtemp(join(tmpdir(), 'since-client-'))
  await mkdir(join(clientDir, 'assets'))
  await writeFile(join(clientDir, 'robots.txt'), 'User-agent: *')
  await writeFile(join(clientDir, 'assets', 'index-abc123.js'), 'export {}')
  server = createServer({ app, clientDir, port: 0 })
  await server.ready()
})
beforeEach(() => {
  app.fetch.mockClear()
})
afterAll(async () => {
  await server.close(true)
  await rm(clientDir, { recursive: true })
})

const request = (path: string, init?: RequestInit) =>
  fetch(new URL(path, server.url), init)

it('serves static files with nosniff', async () => {
  const response = await request('/robots.txt')

  expect(await response.text()).toBe('User-agent: *')
  expect(response.headers.get('x-content-type-options')).toBe('nosniff')
  expect(response.headers.get('cache-control')).toBeNull()
  expect(app.fetch).not.toHaveBeenCalled()
})

it('lets browsers keep hashed assets', async () => {
  const response = await request('/assets/index-abc123.js')

  expect(await response.text()).toBe('export {}')
  expect(response.headers.get('x-content-type-options')).toBe('nosniff')
  expect(response.headers.get('cache-control')).toContain('immutable')
})

it('sends everything else to the app', async () => {
  const response = await request('/assets/missing.js')

  expect(await response.text()).toBe('from the app')
  expect(response.headers.get('cache-control')).toBeNull()
})

// Start's CSRF check compares this address with the `Origin` header.
it('gives the app the https address the visitor used', async () => {
  await request('/', { headers: { 'x-forwarded-proto': 'https' } })

  const [received] = app.fetch.mock.calls[0]
  expect(new URL(received.url).protocol).toBe('https:')
})

it('accepts a body at the size limit', async () => {
  const response = await request('/', {
    method: 'POST',
    body: 'x'.repeat(MAX_BODY_BYTES),
  })

  expect(response.status).toBe(200)
})

it('rejects a larger body before it reaches the app', async () => {
  const response = await request('/', {
    method: 'POST',
    body: 'x'.repeat(MAX_BODY_BYTES + 1),
  })

  expect(response.status).toBe(413)
  expect(response.headers.get('x-content-type-options')).toBe('nosniff')
  expect(app.fetch).not.toHaveBeenCalled()
})

it('stops the app reading a larger body that does not declare its size', async () => {
  let error: unknown
  app.fetch.mockImplementationOnce(async (received) => {
    error = await received.text().catch((reason: unknown) => reason)
    return new Response(null, { status: 400 })
  })
  await request('/', {
    method: 'POST',
    body: new Blob(['x'.repeat(MAX_BODY_BYTES + 1)]).stream(),
    duplex: 'half',
  } as RequestInit)

  expect(error).toMatchObject({ code: 'ERR_BODY_TOO_LARGE' })
})
