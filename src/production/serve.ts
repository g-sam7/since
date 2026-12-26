// Starts the production server. Built to `dist/serve.js` by
// `vite.production.config.ts`, so paths are relative to `dist`.
import { fileURLToPath } from 'node:url'

import { createServer } from './create-server'

// Not a plain import, because it only exists once the app is built.
const appUrl = new URL('./server/server.js', import.meta.url).href
const { default: app } = await import(/* @vite-ignore */ appUrl)

createServer({
  app,
  clientDir: fileURLToPath(new URL('./client', import.meta.url)),
  port: Number(process.env.PORT || 3000),
})
