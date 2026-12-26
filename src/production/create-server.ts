import { serve } from 'srvx'
import type { ServerMiddleware } from 'srvx'
import { staticMiddleware } from 'srvx/static'

// Far more than any form here sends. The load balancer may not have a limit.
export const MAX_BODY_BYTES = 1024 * 1024

type ServerOptions = {
  app: { fetch: (request: Request) => Response | Promise<Response> }
  /** The folder of files to serve as they are. */
  clientDir: string
  port: number
}

/** Answers an oversized request with a 413 before the app sees it. */
const rejectLargeBodies: ServerMiddleware = (request, next) =>
  Number(request.headers.get('content-length')) > MAX_BODY_BYTES
    ? new Response('Request body too large', {
        status: 413,
        headers: { 'X-Content-Type-Options': 'nosniff' },
      })
    : next()

function staticFiles(clientDir: string): ServerMiddleware {
  const serveFile = staticMiddleware({ dir: clientDir })
  const noFile = new Response()
  return async (request, next) => {
    const file = await serveFile(request, () => noFile)
    // `src/server.ts` sets the headers of everything that isn't a file.
    if (file === noFile) return next()
    file.headers.set('X-Content-Type-Options', 'nosniff')
    // Vite puts a hash of the content in these names, so they never change.
    if (new URL(request.url).pathname.startsWith('/assets/')) {
      file.headers.set('Cache-Control', 'public, max-age=31536000, immutable')
    }
    return file
  }
}

/** Serves the built app and its static files over HTTP. */
export function createServer({ app, clientDir, port }: ServerOptions) {
  return serve({
    port,
    // The load balancer handles HTTPS, so only its headers give the address the
    // visitor used. Start's CSRF check compares that with `Origin`. This is safe
    // only while nothing else can reach this port (see README.md).
    trustProxy: true,
    // Stops a body that doesn't declare its size once it passes the limit.
    maxRequestBodySize: MAX_BODY_BYTES,
    middleware: [rejectLargeBodies, staticFiles(clientDir)],
    fetch: (request) => app.fetch(request),
  })
}
