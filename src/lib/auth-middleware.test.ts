import { expect, it, vi } from 'vitest'

import { authMiddleware } from './auth-middleware'

vi.mock('@tanstack/react-start/server', () => ({
  getRequestHeaders: () => new Headers(),
}))
// Someone removed from the allowed list: Better Auth still has their session.
vi.mock('./auth', () => ({
  auth: { api: { getSession: async () => ({ user: { id: 'removed' } }) } },
  getAllowedSession: async () => null,
}))

it('rejects a user who is no longer allowed', async () => {
  const next = vi.fn()
  const run = authMiddleware.options.server as unknown as (options: {
    next: typeof next
  }) => Promise<unknown>

  await expect(run({ next })).rejects.toMatchObject({ code: 'unauthorized' })
  expect(next).not.toHaveBeenCalled()
})
