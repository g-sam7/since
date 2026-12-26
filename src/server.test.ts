import { beforeAll, describe, expect, it, vi } from 'vitest'

import type serverEntry from '#/server'

const ORIGIN = 'http://localhost:3000'

let server: typeof serverEntry

beforeAll(async () => {
  vi.stubEnv('DATABASE_URL', 'postgresql://localhost:5432/test')
  vi.stubEnv('BETTER_AUTH_SECRET', 'a-test-secret-of-at-least-32-characters')
  vi.stubEnv('BETTER_AUTH_URL', ORIGIN)
  vi.stubEnv('GOOGLE_CLIENT_ID', 'client-id')
  vi.stubEnv('GOOGLE_CLIENT_SECRET', 'client-secret')
  vi.stubEnv('ALLOWED_EMAILS', 'sam@example.com')
  server = (await import('#/server')).default
})

describe('security response headers', () => {
  // Start answers both of these before any request middleware runs, so they
  // fail if the headers move there.
  it.each([
    ['a redirect', 308, new Request(`${ORIGIN}//since.example`)],
    ['a malformed URL', 400, new Request(`${ORIGIN}/%E0%A4%A`)],
  ])('are set on %s', async (_, status, request) => {
    const response = await server.fetch(request)

    expect(response.status).toBe(status)
    expect(Object.fromEntries(response.headers)).toMatchObject({
      'x-content-type-options': 'nosniff',
      'x-frame-options': 'DENY',
      'referrer-policy': 'strict-origin-when-cross-origin',
      'permissions-policy':
        'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
    })
  })
})
