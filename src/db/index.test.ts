import { expect, it, vi } from 'vitest'

import { db } from './index'

// Set before `./index` is imported, which reads them. Nothing here connects.
vi.hoisted(() => {
  vi.stubEnv('DATABASE_URL', 'postgresql://localhost:5432/test')
  vi.stubEnv('BETTER_AUTH_SECRET', 'a-test-secret-of-at-least-32-characters')
  vi.stubEnv('BETTER_AUTH_URL', 'http://localhost:3000')
  vi.stubEnv('GOOGLE_CLIENT_ID', 'client-id')
  vi.stubEnv('GOOGLE_CLIENT_SECRET', 'client-secret')
  vi.stubEnv('ALLOWED_EMAILS', 'sam@example.com')
})

it('keeps running when an unused connection is lost', () => {
  const log = vi.spyOn(console, 'error').mockImplementation(() => {})

  // `emit` throws when nothing listens for the error, as `pg` would.
  db.$client.emit('error', new Error('terminating connection'))

  expect(log).toHaveBeenCalledWith(expect.any(String), 'terminating connection')
})

it('does not let unused connections delay shutdown', () => {
  expect(db.$client.options.allowExitOnIdle).toBe(true)
})
