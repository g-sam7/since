import { beforeEach, describe, expect, it, vi } from 'vitest'

const invalidEnv = 'Invalid environment variables'

beforeEach(() => {
  vi.resetModules()
  vi.unstubAllEnvs()
  vi.stubEnv('DATABASE_URL', 'postgresql://localhost:5432/test')
  vi.stubEnv('BETTER_AUTH_SECRET', 'a-test-secret-of-at-least-32-characters')
  // The env library logs the rejected variables before it throws.
  vi.spyOn(console, 'error').mockImplementation(() => {})
})

describe('BETTER_AUTH_URL', () => {
  it.each([
    'https://since.example',
    'https://since.example/',
    'http://localhost:3000',
  ])('accepts %s', async (url) => {
    vi.stubEnv('BETTER_AUTH_URL', url)
    const { env } = await import('#/env')
    expect(env.BETTER_AUTH_URL).toBe(url)
  })

  it.each([
    ['a missing value', ''],
    ['plain http on a remote host', 'http://since.example'],
    ['a host that only starts with localhost', 'http://localhost.example'],
    ['a URL with no scheme', 'localhost:3000'],
    ['a URL with a path', 'https://since.example/app'],
    ['a URL with a query', 'https://since.example?x=1'],
  ])('rejects %s', async (_, url) => {
    vi.stubEnv('BETTER_AUTH_URL', url)
    await expect(import('#/env')).rejects.toThrow(invalidEnv)
  })

  it('stops the server entry from loading when it is missing', async () => {
    vi.stubEnv('BETTER_AUTH_URL', '')
    await expect(import('#/server')).rejects.toThrow(invalidEnv)
  })
})
