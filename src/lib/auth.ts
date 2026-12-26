import { betterAuth } from 'better-auth'
import { drizzleAdapter } from 'better-auth/adapters/drizzle'
import { APIError, createAuthMiddleware } from 'better-auth/api'
import { tanstackStartCookies } from 'better-auth/tanstack-start'

import { db } from '#/db/index'
import * as authSchema from '#/db/auth-schema'
import { env } from '#/env'
import { createPersonalWorkspace } from '#/lib/tasks/repository'
import { userLimitsSchema } from '#/lib/text-limits'

const isAllowedEmail = (email: string | null | undefined) =>
  !!email && env.ALLOWED_EMAILS.includes(email.toLowerCase())

/** Rejects a new or changed user with an invalid or over-limit field. */
async function checkUserLimits(user: object) {
  // Partial, because an update only has the fields being changed.
  if (!userLimitsSchema.partial().safeParse(user).success) {
    throw new APIError('BAD_REQUEST', {
      // Without a code, a failed Google sign-in shows this error as raw JSON
      // instead of returning to the sign-in page.
      code: 'invalid_user_details',
      message: 'Invalid user details',
    })
  }
}

/**
 * Drops Google's tokens before an account is saved. Better Auth would store
 * them unencrypted, and nothing here calls Google after sign-in.
 */
async function dropTokens() {
  return {
    data: {
      accessToken: null,
      refreshToken: null,
      idToken: null,
      accessTokenExpiresAt: null,
      refreshTokenExpiresAt: null,
    },
  }
}

export const auth = betterAuth({
  secret: env.BETTER_AUTH_SECRET,
  baseURL: env.BETTER_AUTH_URL,
  database: drizzleAdapter(db, {
    provider: 'pg',
    schema: authSchema,
  }),
  socialProviders: {
    google: {
      clientId: env.GOOGLE_CLIENT_ID,
      clientSecret: env.GOOGLE_CLIENT_SECRET,
      // Keeps the saved email current, which `getAllowedSession` relies on.
      overrideUserInfoOnSignIn: true,
    },
  },
  user: {
    // Runs on every Google sign-in, before anything is saved.
    validateUserInfo: ({ user }) =>
      user.emailVerified && isAllowedEmail(user.email)
        ? undefined
        : { error: 'not_allowed' },
  },
  account: {
    // Google says to match people by its own ID (`sub`), never by email.
    accountLinking: { disableImplicitLinking: true },
  },
  // Would attach a second Google account to a signed-in user.
  disabledPaths: ['/link-social'],
  hooks: {
    // Better Auth lets the client ask for extra Google permissions.
    before: createAuthMiddleware(async (ctx) => {
      if (ctx.body?.scopes) {
        throw new APIError('BAD_REQUEST', {
          message: 'Extra scopes are not allowed',
        })
      }
    }),
  },
  onAPIError: { errorURL: '/sign-in' },
  databaseHooks: {
    user: {
      create: {
        before: checkUserLimits,
        after: async (user) => {
          await createPersonalWorkspace(user.id)
        },
      },
      // Better Auth's update-user endpoint is open to any signed-in user.
      update: { before: checkUserLimits },
    },
    account: {
      create: { before: dropTokens },
      update: { before: dropTokens },
    },
  },
  plugins: [tanstackStartCookies()],
})

/**
 * The request's session, or null if there is none or its user is no longer in
 * `ALLOWED_EMAILS`. Use this instead of `auth.api.getSession`: Better Auth
 * checks the list only at sign-in, and sessions renew for as long as they are
 * used.
 */
export async function getAllowedSession(headers: Headers) {
  const session = await auth.api.getSession({ headers })
  if (!session || isAllowedEmail(session.user.email)) return session
  // Ends the session, so Better Auth's own endpoints stop accepting it too.
  await auth.api.signOut({ headers })
  return null
}
