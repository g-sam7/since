// Applies the migrations in `drizzle/`. Built to `dist/migrate.js` by
// `vite.production.config.ts`, because drizzle-kit isn't in the image.
import { fileURLToPath } from 'node:url'

import { drizzle } from 'drizzle-orm/node-postgres'
import { migrate } from 'drizzle-orm/node-postgres/migrator'

// Not from `#/env`, so this can run without the app's other settings.
const databaseUrl = process.env.DATABASE_URL
if (!databaseUrl) throw new Error('DATABASE_URL is not set.')

const db = drizzle(databaseUrl)
try {
  await migrate(db, {
    migrationsFolder: fileURLToPath(new URL('../drizzle', import.meta.url)),
  })
  console.log('Migrations are up to date.')
} finally {
  await db.$client.end()
}
