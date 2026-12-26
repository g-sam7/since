import { drizzle } from 'drizzle-orm/node-postgres'

import * as schema from './schema'
import { env } from '#/env'

export const db = drizzle({
  connection: {
    connectionString: env.DATABASE_URL,
    // Otherwise unused connections delay shutdown by up to 10 seconds.
    allowExitOnIdle: true,
  },
  schema,
})

// Without a listener, losing an unused connection (when the database restarts,
// for example) stops the whole app. The next query opens a new connection.
db.$client.on('error', (error) => {
  console.error('Lost an unused database connection:', error.message)
})
