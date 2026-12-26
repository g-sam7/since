import { betterAuth } from 'better-auth'
import { drizzleAdapter } from 'better-auth/adapters/drizzle'
import { APIError } from 'better-auth/api'
import { tanstackStartCookies } from 'better-auth/tanstack-start'

import { db } from '#/db/index'
import * as authSchema from '#/db/auth-schema'
import { env } from '#/env'
import { createPersonalWorkspace } from '#/lib/tasks/repository'
import { userLimitsSchema } from '#/lib/text-limits'

/** Rejects a new or changed user with an invalid or over-limit field. */
async function checkUserLimits(user: object) {
  // Partial, because an update only has the fields being changed.
  if (!userLimitsSchema.partial().safeParse(user).success) {
    throw new APIError('BAD_REQUEST', { message: 'Invalid user details' })
  }
}

export const auth = betterAuth({
  secret: env.BETTER_AUTH_SECRET,
  baseURL: env.BETTER_AUTH_URL,
  database: drizzleAdapter(db, {
    provider: 'pg',
    schema: authSchema,
  }),
  emailAndPassword: {
    enabled: true,
  },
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
  },
  plugins: [tanstackStartCookies()],
})
