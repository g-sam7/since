// Start loads the app on the first request, so without this import a server with
// a missing or invalid environment variable would start and then fail every
// request. Loading it here stops the server from starting at all.
import '#/env'

import startEntry, {
  createServerEntry,
} from '@tanstack/react-start/server-entry'

const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy':
    'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
}

// Start's default server entry, with the security headers added. They are set
// here because request middleware misses errors and some redirects. Static
// files don't pass through here, so whatever serves them sets their headers.
export default createServerEntry({
  async fetch(...args) {
    const startResponse = await startEntry.fetch(...args)
    // A copy, because the headers of some redirects can't be changed.
    const response = new Response(startResponse.body, startResponse)
    for (const [name, value] of Object.entries(SECURITY_HEADERS)) {
      response.headers.set(name, value)
    }
    return response
  },
})
