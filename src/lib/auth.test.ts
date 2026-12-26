import { beforeAll, describe, expect, it, vi } from 'vitest'

import type { auth as authInstance } from './auth'

let userHooks: typeof authInstance.options.databaseHooks.user

beforeAll(async () => {
  vi.stubEnv('DATABASE_URL', 'postgresql://localhost:5432/test')
  vi.stubEnv('BETTER_AUTH_SECRET', 'a-test-secret-of-at-least-32-characters')
  vi.stubEnv('BETTER_AUTH_URL', 'http://localhost:3000')
  const { auth } = await import('./auth')
  userHooks = auth.options.databaseHooks.user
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
