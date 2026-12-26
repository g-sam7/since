import { z } from 'zod'

// Imported by client code, so this module must stay free of server imports.

export const tooLongMessage = (max: number) => `Use ${max} characters or fewer`

export const MAX_USER_NAME_LENGTH = 200

const limitedText = (max: number) => z.string().max(max, tooLongMessage(max))

/**
 * Limits on the user fields a client can set. Better Auth has none of its own,
 * so `auth.ts` checks every user it saves against these.
 */
export const userLimitsSchema = z.object({
  name: limitedText(MAX_USER_NAME_LENGTH),
  // The longest address that can receive mail.
  email: limitedText(254),
  image: limitedText(2000).nullish(),
})
