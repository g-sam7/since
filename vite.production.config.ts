import { defineConfig } from 'vite'

// Builds the programs the production image runs, next to the app that
// `vite.config.ts` builds. Dependencies are bundled in, as they are there.
export default defineConfig({
  publicDir: false,
  environments: { ssr: { resolve: { noExternal: true } } },
  build: {
    ssr: true,
    outDir: 'dist',
    emptyOutDir: false,
    target: 'node24',
    rolldownOptions: {
      input: {
        serve: './src/production/serve.ts',
        migrate: './src/production/migrate.ts',
      },
      // An optional part of `pg` that isn't installed.
      external: ['pg-native'],
    },
  },
})
