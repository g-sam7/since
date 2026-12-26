import { beforeEach, describe, expect, it, vi } from 'vitest'

import type * as authModule from './auth'

const ORIGIN = 'http://localhost:3000'

type Row = Record<string, unknown>

const store = vi.hoisted(() => ({
  user: [] as Array<Row>,
  session: [] as Array<Row>,
  account: [] as Array<Row>,
  verification: [] as Array<Row>,
}))

// The app's own auth config, on an in-memory database.
vi.mock('better-auth/adapters/drizzle', async () => {
  const { memoryAdapter } = await import('better-auth/adapters/memory')
  return { drizzleAdapter: () => memoryAdapter(store) }
})
// Sign-up creates a workspace, which needs the real database.
vi.mock('#/lib/tasks/repository', () => ({ createPersonalWorkspace: vi.fn() }))

let auth: typeof authModule.auth
let getAllowedSession: typeof authModule.getAllowedSession

const sam = {
  sub: 'google-sam',
  email: 'sam@example.com',
  email_verified: true,
  name: 'Sam',
  picture: 'https://images.example/sam',
}

/** Answers Better Auth's request for the signed-in person's tokens. */
function stubGoogle(profile: object) {
  const encode = (part: object) =>
    Buffer.from(JSON.stringify(part)).toString('base64url')
  vi.stubGlobal(
    'fetch',
    vi.fn(async () =>
      Response.json({
        access_token: 'access-token',
        refresh_token: 'refresh-token',
        id_token: `${encode({ alg: 'RS256' })}.${encode(profile)}.signature`,
        expires_in: 3600,
        scope: 'openid email profile',
        token_type: 'Bearer',
      }),
    ),
  )
}

const post = (path: string, body: object, cookie = '') =>
  auth.handler(
    new Request(`${ORIGIN}/api/auth${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: ORIGIN, cookie },
      body: JSON.stringify(body),
    }),
  )

const cookiesFrom = (response: Response) =>
  response.headers
    .getSetCookie()
    .map((value) => value.split(';')[0])
    .join('; ')

const startSignIn = (extra: object = {}) =>
  post('/sign-in/social', {
    provider: 'google',
    callbackURL: '/app',
    errorCallbackURL: '/sign-in',
    ...extra,
  })

/** Goes to Google and back, as `profile` or with Google's `error`. */
async function signIn(profile: object, error?: string) {
  stubGoogle(profile)
  const started = await startSignIn()
  const { url } = await started.json()
  const query = new URLSearchParams({
    state: new URL(url).searchParams.get('state') ?? '',
    ...(error ? { error } : { code: 'code' }),
  })
  const response = await auth.handler(
    new Request(`${ORIGIN}/api/auth/callback/google?${query}`, {
      headers: { cookie: cookiesFrom(started) },
    }),
  )
  const location = new URL(response.headers.get('location') ?? '', ORIGIN)
  return {
    path: location.pathname,
    error: location.searchParams.get('error'),
    cookie: cookiesFrom(response),
  }
}

beforeEach(async () => {
  vi.stubEnv('DATABASE_URL', 'postgresql://localhost:5432/test')
  vi.stubEnv('BETTER_AUTH_SECRET', 'a-test-secret-of-at-least-32-characters')
  vi.stubEnv('BETTER_AUTH_URL', ORIGIN)
  vi.stubEnv('GOOGLE_CLIENT_ID', 'client-id')
  vi.stubEnv('GOOGLE_CLIENT_SECRET', 'client-secret')
  vi.stubEnv('ALLOWED_EMAILS', 'sam@example.com')
  for (const table of Object.values(store)) table.length = 0
  ;({ auth, getAllowedSession } = await import('./auth'))
})

describe('signing in with Google', () => {
  it('asks only for the email, profile and openid scopes', async () => {
    const { url } = await (await startSignIn()).json()

    expect(new URL(url).searchParams.get('scope')?.split(' ').sort()).toEqual([
      'email',
      'openid',
      'profile',
    ])
  })

  it('refuses extra scopes', async () => {
    const response = await startSignIn({
      scopes: ['https://www.googleapis.com/auth/drive'],
    })

    expect(response.status).toBe(400)
  })

  it('creates an account for an allowed email, without its tokens', async () => {
    const result = await signIn({ ...sam, email: 'Sam@Example.com' })

    expect(result).toMatchObject({ path: '/app', error: null })
    expect(store.user).toMatchObject([{ email: 'sam@example.com' }])
    expect(store.account).toMatchObject([
      {
        providerId: 'google',
        accountId: 'google-sam',
        accessToken: null,
        refreshToken: null,
        idToken: null,
      },
    ])
  })

  it.each([
    ['is not on the list', { email: 'alex@example.com' }],
    ['is not verified', { email_verified: false }],
  ])('creates nothing when the email %s', async (_, change) => {
    const result = await signIn({ ...sam, ...change })

    expect(result).toMatchObject({ path: '/sign-in', error: 'not_allowed' })
    expect(store.user).toHaveLength(0)
    expect(store.session).toHaveLength(0)
  })

  it('updates a returning user and still stores no tokens', async () => {
    await signIn(sam)
    await signIn({
      ...sam,
      name: 'Samuel',
      picture: 'https://images.example/2',
    })

    expect(store.user).toMatchObject([
      { name: 'Samuel', image: 'https://images.example/2' },
    ])
    expect(store.account).toMatchObject([
      { accessToken: null, refreshToken: null, idToken: null },
    ])
  })

  it('does not match a different Google account by email', async () => {
    await signIn(sam)
    const result = await signIn({ ...sam, sub: 'google-other' })

    expect(result).toMatchObject({
      path: '/sign-in',
      error: 'account_not_linked',
    })
    expect(store.account).toHaveLength(1)
  })

  it('returns to the sign-in page when cancelled', async () => {
    const result = await signIn(sam, 'access_denied')

    expect(result).toMatchObject({ path: '/sign-in', error: 'access_denied' })
  })

  it('returns to the sign-in page when the request cannot be matched', async () => {
    const response = await auth.handler(
      new Request(`${ORIGIN}/api/auth/callback/google?code=code&state=unknown`),
    )

    expect(response.headers.get('location')).toMatch(/^\/sign-in\?error=/)
  })
})

describe('other ways in', () => {
  it.each([
    ['/sign-up/email', { name: 'Sam' }],
    ['/sign-in/email', {}],
  ])('refuses %s', async (path, extra) => {
    const response = await post(path, {
      email: 'sam@example.com',
      password: 'a-long-password',
      ...extra,
    })

    expect(response.status).toBe(400)
    expect(store.user).toHaveLength(0)
  })

  it('does not let a signed-in user link another Google account', async () => {
    const { cookie } = await signIn(sam)
    const response = await post('/link-social', { provider: 'google' }, cookie)

    expect(response.status).toBe(404)
  })
})

describe('getAllowedSession', () => {
  it('returns the session of an allowed user', async () => {
    const { cookie } = await signIn(sam)
    const session = await getAllowedSession(new Headers({ cookie }))

    expect(session?.user.email).toBe('sam@example.com')
  })

  it('ends the session of a user who is no longer allowed', async () => {
    const { cookie } = await signIn(sam)
    store.user[0].email = 'removed@example.com'

    expect(await getAllowedSession(new Headers({ cookie }))).toBeNull()
    expect(store.session).toHaveLength(0)
  })
})

// Better Auth runs these before it saves a user: `create` at the first
// sign-in, and `update` at later ones and for its update-user endpoint, which
// any signed-in user can call.
describe.each(['create', 'update'] as const)('user %s', (operation) => {
  it.each([
    ['name', 200],
    ['email', 254],
    ['image', 2000],
  ])('limits %s to %i characters', async (field, max) => {
    const { before } = auth.options.databaseHooks.user[operation]

    await expect(before({ [field]: 'x'.repeat(max) })).resolves.toBeUndefined()
    await expect(
      before({ [field]: 'x'.repeat(max + 1) }),
    ).rejects.toMatchObject({ status: 'BAD_REQUEST' })
  })

  it('accepts a user with no image', async () => {
    const { before } = auth.options.databaseHooks.user[operation]

    await expect(
      before({ name: 'Sam', email: 'sam@example.com', image: null }),
    ).resolves.toBeUndefined()
  })
})

// These fail if Better Auth stops running the hooks.
describe('user limits on Better Auth endpoints', () => {
  it('rejects an over-limit name at the first sign-in', async () => {
    const result = await signIn({ ...sam, name: 'x'.repeat(201) })

    expect(result).toMatchObject({
      path: '/sign-in',
      error: 'invalid_user_details',
    })
    expect(store.user).toHaveLength(0)
  })

  it('rejects an over-limit name from update-user', async () => {
    const { cookie } = await signIn(sam)

    const accepted = await post('/update-user', { name: 'Samuel' }, cookie)
    expect(accepted.status).toBe(200)
    const rejected = await post(
      '/update-user',
      { name: 'x'.repeat(201) },
      cookie,
    )
    expect(rejected.status).toBe(400)
  })
})
