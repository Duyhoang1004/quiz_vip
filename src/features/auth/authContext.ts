import type { Session } from '@supabase/supabase-js'
import { createContext } from 'react'
import type { Tables } from '../../lib/database.types'

export type Profile = Tables<'profiles'>

export type AuthValue = {
  session: Session | null
  profile: Profile | null
  /** True until the session (and, when signed in, the profile) is known */
  loading: boolean
  isMember: boolean
  isAdmin: boolean
  /** The user opened a password-reset link: send them to /reset-password */
  recovering: boolean
  refreshProfile: () => Promise<unknown>
  signOut: () => Promise<void>
}

export const AuthContext = createContext<AuthValue | null>(null)
