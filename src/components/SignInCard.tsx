import { useMutation } from '@tanstack/react-query'

import { ErrorAlert } from '#/components/ErrorAlert'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '#/components/utils/Card'
import { authClient } from '#/lib/auth-client'

const GENERIC_ERROR = 'Something went wrong. Please try again.'

// Keyed by the `error` code that Google, Better Auth or `auth.ts` sends back.
const ERROR_MESSAGES = new Map([
  ['access_denied', 'Sign-in was cancelled.'],
  ['not_allowed', 'This Google account doesn’t have access to Since.'],
  ['account_not_linked', 'This email already belongs to another account.'],
])

export type SignInCardProps = {
  /** Why the last attempt failed, from the page's URL. */
  errorCode?: string
  onDismissError: () => void
}

export function SignInCard({ errorCode, onDismissError }: SignInCardProps) {
  const signIn = useMutation({
    // On success, the client sends the browser to Google.
    mutationFn: async () => {
      const { error } = await authClient.signIn.social({
        provider: 'google',
        callbackURL: '/app',
        errorCallbackURL: '/sign-in',
      })
      if (error) throw error
    },
  })

  // A failed request is newer than the error in the URL.
  const errorMessage = signIn.error
    ? GENERIC_ERROR
    : errorCode && (ERROR_MESSAGES.get(errorCode) ?? GENERIC_ERROR)

  return (
    <Card className="w-full max-w-sm border-border/80 shadow-[0_18px_40px_var(--shadow-color)]">
      <CardHeader>
        <CardTitle className="text-2xl">Welcome</CardTitle>
        <CardDescription>Since is invite-only for now.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {errorMessage && (
          <ErrorAlert
            onDismiss={() => {
              signIn.reset()
              onDismissError()
            }}
          >
            {errorMessage}
          </ErrorAlert>
        )}
        {/* Not the shared `Button`: Google's branding rules fix how this looks,
            so it shows their approved images, unchanged. From
            https://developers.google.com/identity/branding-guidelines */}
        <button
          type="button"
          onClick={() => signIn.mutate()}
          disabled={signIn.isPending}
          className="self-center rounded-[4px] outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:opacity-50"
        >
          <img
            src="/sign-in-with-google-light.png"
            alt="Sign in with Google"
            width={180}
            height={40}
            className="dark:hidden"
          />
          <img
            src="/sign-in-with-google-dark.png"
            alt="Sign in with Google"
            width={180}
            height={40}
            className="hidden dark:block"
          />
        </button>
      </CardContent>
    </Card>
  )
}
