import type { Meta, StoryObj } from '@storybook/tanstack-react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { expect, fn, mocked, userEvent, within } from 'storybook/test'

import { SignInCard } from '#/components/SignInCard'
import { authClient } from '#/lib/auth-client'

const meta = {
  title: 'SignInCard',
  component: SignInCard,
  tags: ['autodocs'],
  args: { onDismissError: fn() },
  decorators: [
    (Story) => (
      <QueryClientProvider client={new QueryClient()}>
        <Story />
      </QueryClientProvider>
    ),
  ],
} satisfies Meta<typeof SignInCard>

export default meta
type Story = StoryObj<typeof meta>

const googleButton = (canvasElement: HTMLElement) =>
  within(canvasElement).getByRole('button', { name: 'Sign in with Google' })

export const Playground: Story = {
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).queryByRole('alert')).toBeNull()
    await userEvent.click(googleButton(canvasElement))
    await expect(authClient.signIn.social).toHaveBeenCalledWith({
      provider: 'google',
      callbackURL: '/app',
      errorCallbackURL: '/sign-in',
    })
  },
}

export const Cancelled: Story = {
  args: { errorCode: 'access_denied' },
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getByRole('alert')).toHaveTextContent(
      'Sign-in was cancelled.',
    )
    await userEvent.click(canvas.getByRole('button', { name: 'Dismiss error' }))
    await expect(args.onDismissError).toHaveBeenCalled()
  },
}

export const NotOnTheList: Story = {
  args: { errorCode: 'not_allowed' },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole('alert')).toHaveTextContent(
      'This Google account doesn’t have access to Since.',
    )
  },
}

export const EmailAlreadyUsed: Story = {
  args: { errorCode: 'account_not_linked' },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole('alert')).toHaveTextContent(
      'This email already belongs to another account.',
    )
  },
}

// Anyone can put text in the URL, so the page must never show it.
export const UnknownError: Story = {
  args: { errorCode: 'call 555-0100 to unlock' },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole('alert')).toHaveTextContent(
      /^Something went wrong. Please try again.$/,
    )
  },
}

export const RequestFails: Story = {
  beforeEach: () => {
    mocked(authClient.signIn.social).mockRejectedValueOnce(new Error('offline'))
  },
  play: async ({ canvasElement }) => {
    await userEvent.click(googleButton(canvasElement))
    await expect(
      await within(canvasElement).findByRole('alert'),
    ).toHaveTextContent('Something went wrong. Please try again.')
    await expect(googleButton(canvasElement)).toBeEnabled()
  },
}
