# Since

A recurring task tracker centered around **time elapsed**. Since helps you answer: "How long since I last did this task?"

Track everyday recurring tasks — working out, changing air filters, car maintenance — and see what's overdue, due soon, or recently completed. This is not a traditional todo app; the primary value is time-based awareness.

## Prerequisites

- [Node.js](https://nodejs.org/) (v24+)
- [pnpm](https://pnpm.io/) (`npm install -g pnpm`)
- [Docker Desktop](https://www.docker.com/products/docker-desktop/) or another Docker installation with Docker Compose v2

## Getting Started

```sh
# Install dependencies
pnpm install

# Create a .env.local file in the repo root with:
# DATABASE_URL=postgresql://postgres:postgres@localhost:5432/since
# BETTER_AUTH_SECRET=replace-this-with-at-least-32-characters
# BETTER_AUTH_URL=http://localhost:3000
# GOOGLE_CLIENT_ID=your-client-id
# GOOGLE_CLIENT_SECRET=your-client-secret
# ALLOWED_EMAILS=you@example.com,friend@example.com

# Start PostgreSQL, run migrations, then start Vite
pnpm dev
```

`BETTER_AUTH_URL` is the address the app is served from. It must use `https`, except on `localhost`, and the production server won't start without it. Sign-in only works at this exact address, so change it to use `pnpm preview`, which runs on a different port.

`ALLOWED_EMAILS` lists the Google accounts that can sign in, separated by commas. Restart the app after changing it. Anyone removed loses access on their next request.

### Google sign-in

Signing in needs a Google OAuth client, which is free to create:

1. [Create a Google Cloud project](https://console.cloud.google.com/projectcreate) for local development. Production needs a separate one.
2. Open the [Google Auth Platform](https://console.developers.google.com/auth/overview), click **Get started**, and choose the **External** audience. No extra scopes or test users are needed.
3. Under [Clients](https://console.developers.google.com/auth/clients), create a **Web application** client with this authorized redirect URI: `http://localhost:3000/api/auth/callback/google`
4. Copy the client ID and secret into `.env.local`. Google shows the secret only once.

### Running parts separately

If PostgreSQL is already running, start just the app with:

```sh
pnpm dev:app
```

To start only the local database service:

```sh
pnpm dev:db
```

## Production

The `Dockerfile` builds an image that runs the app as a non-root user on port 3000 (set `PORT` to change it).

```sh
docker build --build-arg VITE_COMMIT_SHA="$(git rev-parse HEAD)" --tag since .
```

The image contains no settings. It needs the same variables as `.env.local`, passed in when it starts, and won't start without them. Before starting a new version, run its migrations once with the same image. They only need `DATABASE_URL`:

```sh
docker run --rm --env DATABASE_URL since node dist/migrate.js
```

To try the image on your machine, stop `pnpm dev` and start the development database with `pnpm dev:db`. Inside a container, `localhost` is the container itself, so `DATABASE_URL` has to be replaced:

```sh
docker run --rm --publish 127.0.0.1:3000:3000 --env-file .env.local \
  --env DATABASE_URL=postgresql://postgres:postgres@host.docker.internal:5432/since since
```

### What the load balancer or proxy must do

- **Serve HTTPS** and pass requests to the container over HTTP. `BETTER_AUTH_URL` must be the public `https` address.
- **Limit request bodies to 1 MB** if it can. The app enforces the same limit itself, in `src/production/create-server.ts`.
- **Be the only way in.** Nothing else should be able to reach the container's port, because the app trusts the `X-Forwarded-*` headers it receives.

## Tech Stack

- **Framework**: [TanStack Start](https://tanstack.com/start) (React 19 + Vite + Server Functions)
- **Language**: TypeScript (strict mode)
- **Database**: PostgreSQL + [Drizzle ORM](https://orm.drizzle.team/)
- **Auth**: [Better Auth](https://www.better-auth.com/) (Google sign-in, session-based)
- **Styling**: [Tailwind CSS](https://tailwindcss.com/) v4 + [shadcn/ui](https://ui.shadcn.com/)
- **Testing**: [Vitest](https://vitest.dev/)

## Development

See [CONTRIBUTING.md](CONTRIBUTING.md) for the full command list, architecture, and coding conventions.
