import { createAuthClient } from "better-auth/react"

// No baseURL: the client uses the current origin, which is correct in both
// local dev and production without depending on an env var being set right.
export const authClient = createAuthClient()

export const { signIn, signOut, useSession } = authClient
