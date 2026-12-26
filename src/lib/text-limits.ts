import { z } from 'zod'

// Imported by client code, so this module must stay free of server imports.

export const tooLongMessage = (max: number) => `Use ${max} characters or fewer`

const limitedText = (max: number) => z.string().max(max, tooLongMessage(max))

/**
 * Limits on the user fields that come from Google or, through Better Auth's
 * update-user endpoint, from a client. Better Auth has none of its own, so
 * `auth.ts` checks every user it saves against these.
 */
export const userLimitsSchema = z.object({
  name: limitedText(200),
  // The longest address that can receive mail.
  email: limitedText(254),
  image: limitedText(2000).nullish(),
})
