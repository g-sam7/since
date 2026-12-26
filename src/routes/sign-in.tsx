import { createFileRoute, redirect } from '@tanstack/react-router'
import { z } from 'zod'

import { SignInCard } from '#/components/SignInCard'
import { getAuthSession } from '#/lib/auth-session'

export const Route = createFileRoute('/sign-in')({
  // Better Auth returns here with `?error=<code>` when a sign-in fails.
  validateSearch: z.object({ error: z.string().optional().catch(undefined) }),
  head: () => ({ meta: [{ title: 'Sign in · Since' }] }),
  beforeLoad: async () => {
    const session = await getAuthSession()
    if (session) {
      throw redirect({ to: '/app' })
    }
  },
  component: SignIn,
})

function SignIn() {
  const { error } = Route.useSearch()
  const navigate = Route.useNavigate()

  return (
    <main className="page-wrap flex min-h-[60vh] items-center justify-center px-4 py-14">
      <SignInCard
        errorCode={error}
        onDismissError={() => void navigate({ search: {}, replace: true })}
      />
    </main>
  )
}
