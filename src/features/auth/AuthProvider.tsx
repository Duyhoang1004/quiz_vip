import type { Session } from '@supabase/supabase-js'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { isSupabaseConfigured, supabase } from '../../lib/supabase'
import { AuthContext, type AuthValue } from './authContext'

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient()
  const [session, setSession] = useState<Session | null>(null)
  const [sessionLoaded, setSessionLoaded] = useState(!isSupabaseConfigured)
  const [recovering, setRecovering] = useState(false)

  useEffect(() => {
    if (!isSupabaseConfigured) return
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session)
      setSessionLoaded(true)
    })
    // Only set state here: calling Supabase inside this callback can deadlock the client
    const { data } = supabase.auth.onAuthStateChange((event, next) => {
      setSession(next)
      setSessionLoaded(true)
      if (event === 'PASSWORD_RECOVERY') setRecovering(true)
      if (event === 'SIGNED_OUT') {
        setRecovering(false)
        queryClient.clear()
      }
    })
    return () => data.subscription.unsubscribe()
  }, [queryClient])

  const userId = session?.user.id
  const profileQuery = useQuery({
    queryKey: ['profile', userId],
    enabled: !!userId,
    queryFn: async () => {
      const { data, error } = await supabase.from('profiles').select('*').eq('id', userId!).single()
      if (error) throw error
      return data
    },
  })

  const signOut = useCallback(async () => {
    await supabase.auth.signOut()
  }, [])

  const value = useMemo<AuthValue>(() => {
    const profile = profileQuery.data ?? null
    const isMember = profile?.status === 'approved'
    return {
      session,
      profile,
      loading: !sessionLoaded || (!!userId && profileQuery.isPending),
      isMember,
      isAdmin: isMember && profile?.role === 'admin',
      recovering,
      refreshProfile: profileQuery.refetch,
      signOut,
    }
  }, [session, sessionLoaded, userId, profileQuery.data, profileQuery.isPending, profileQuery.refetch, recovering, signOut])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
