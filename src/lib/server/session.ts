import { createServerFn } from '@tanstack/react-start'

// Server fn usable from loaders / components to read the session.
// The server-only helper is imported dynamically inside the handler so the
// `@tanstack/react-start/server` dependency never reaches the client bundle.
export const getSession = createServerFn({ method: 'GET' }).handler(
  async () => {
    const { getAuth } = await import('./auth.server')
    return getAuth()
  },
)
