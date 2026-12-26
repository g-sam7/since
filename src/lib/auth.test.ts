import { betterAuth } from 'better-auth'
import { memoryAdapter } from 'better-auth/adapters/memory'
import { beforeAll, describe, expect, it, vi } from 'vitest'

import type { auth as authInstance } from './auth'

// Sign-up creates a workspace, which needs the real database.
vi.mock('#/lib/tasks/repository', () => ({ createPersonalWorkspace: vi.fn() }))

const ORIGIN = 'http://localhost:3000'

let userHooks: typeof authInstance.options.databaseHooks.user
let handler: typeof authInstance.handler

beforeAll(async () => {
  vi.stubEnv('DATABASE_URL', 'postgresql://localhost:5432/test')
  vi.stubEnv('BETTER_AUTH_SECRET', 'a-test-secret-of-at-least-32-characters')
  vi.stubEnv('BETTER_AUTH_URL', ORIGIN)
  const { auth } = await import('./auth')
  userHooks = auth.options.databaseHooks.user
  // The app's own auth options, with an in-memory database.
  handler = betterAuth({
    ...auth.options,
    database: memoryAdapter({
      user: [],
      session: [],
      account: [],
      verification: [],
    }),
  }).handler
})

// Better Auth runs these before it saves a user: `create` at sign-up, and
// `update` for its update-user endpoint, which any signed-in user can call.
describe.each(['create', 'update'] as const)('user %s', (operation) => {
  it.each([
    ['name', 200],
    ['email', 254],
    ['image', 2000],
  ])('limits %s to %i characters', async (field, max) => {
    const { before } = userHooks[operation]

    await expect(before({ [field]: 'x'.repeat(max) })).resolves.toBeUndefined()
    await expect(
      before({ [field]: 'x'.repeat(max + 1) }),
    ).rejects.toMatchObject({ status: 'BAD_REQUEST' })
  })

  it('accepts a user with no image', async () => {
    const { before } = userHooks[operation]

    await expect(
      before({ name: 'Sam', email: 'sam@example.com', image: null }),
    ).resolves.toBeUndefined()
  })
})

// Sends real requests, so these fail if Better Auth stops running the hooks.
describe('user limits on Better Auth endpoints', () => {
  const post = (path: string, body: object, cookie = '') =>
    handler(
      new Request(`${ORIGIN}/api/auth${path}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Origin: ORIGIN, cookie },
        body: JSON.stringify(body),
      }),
    )
  const signUp = (email: string, name: string) =>
    post('/sign-up/email', { email, name, password: 'a-long-password' })

  it('rejects an over-limit name at sign-up', async () => {
    const response = await signUp('long@example.com', 'x'.repeat(201))

    expect(response.status).toBe(400)
    expect(await response.json()).toMatchObject({
      message: 'Invalid user details',
    })
  })

  it('rejects an over-limit name from update-user', async () => {
    const signedUp = await signUp('sam@example.com', 'x'.repeat(200))
    expect(signedUp.status).toBe(200)
    const cookie = signedUp.headers
      .getSetCookie()
      .map((value) => value.split(';')[0])
      .join('; ')

    const accepted = await post('/update-user', { name: 'Sam' }, cookie)
    expect(accepted.status).toBe(200)
    const rejected = await post(
      '/update-user',
      { name: 'x'.repeat(201) },
      cookie,
    )
    expect(rejected.status).toBe(400)
  })
})
