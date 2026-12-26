// Start loads the app on the first request, so without this import a server with
// a missing or invalid environment variable would start and then fail every
// request. Loading it here stops the server from starting at all.
import '#/env'

// Start's default server entry, unchanged.
export { default } from '@tanstack/react-start/server-entry'
