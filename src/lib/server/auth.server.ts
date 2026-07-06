import { getRequest } from '@tanstack/react-start/server'
import { auth } from '@/lib/auth'

// Server-only helpers. Kept in a `.server.ts` module and only referenced from
// inside createServerFn handlers so the `@tanstack/react-start/server` import
// never leaks into the client bundle.

export async function getAuth() {
  const request = getRequest()
  return auth.api.getSession({ headers: request.headers })
}

export async function requireUser() {
  const data = await getAuth()
  if (!data?.user) throw new Error('UNAUTHORIZED')
  return data.user
}
