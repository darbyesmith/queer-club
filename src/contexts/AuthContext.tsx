import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import type { Session, User } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'
import type { MemberStatus } from '../types'

interface SignUpResult {
  error: string | null
  needsConfirmation: boolean
}

interface AuthContextValue {
  session: Session | null
  user: User | null
  loading: boolean
  status: MemberStatus | null
  isAdmin: boolean
  profileComplete: boolean
  accessLoading: boolean
  refreshAccess: () => Promise<void>
  signUpWithEmail: (email: string, password: string, name: string) => Promise<SignUpResult>
  signInWithEmail: (email: string, password: string) => Promise<string | null>
  signInWithGoogle: (redirectPath?: string) => Promise<string | null>
  signOut: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined)

async function ensureProfile(user: User) {
  const { data: existing } = await supabase
    .from('profiles')
    .select('id')
    .eq('id', user.id)
    .maybeSingle()

  if (existing) return

  const name =
    (user.user_metadata?.name as string | undefined) ||
    (user.user_metadata?.full_name as string | undefined) ||
    user.email?.split('@')[0] ||
    'New member'

  await supabase.from('profiles').insert({ id: user.id, name })
}

interface Access {
  status: MemberStatus | null
  isAdmin: boolean
  // A membership request needs at least one photo and an Instagram handle.
  profileComplete: boolean
}

async function fetchAccess(userId: string): Promise<Access> {
  const { data } = await supabase
    .from('profiles')
    .select('status,is_admin,photos,photo_url,social_handle')
    .eq('id', userId)
    .maybeSingle()
  const row = data as {
    status: MemberStatus
    is_admin: boolean
    photos: string[] | null
    photo_url: string | null
    social_handle: string | null
  } | null
  const hasPhoto = (row?.photos?.length ?? 0) > 0 || Boolean(row?.photo_url)
  return {
    status: row?.status ?? null,
    isAdmin: row?.is_admin ?? false,
    profileComplete: hasPhoto && Boolean(row?.social_handle?.trim()),
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [loading, setLoading] = useState(true)
  const [loaded, setLoaded] = useState<(Access & { forUser: string }) | null>(null)
  const userId = session?.user?.id ?? null

  // Access only counts once it has been loaded for the current user, so
  // "not loaded yet" is never mistaken for "not approved".
  const accessLoading = userId !== null && loaded?.forUser !== userId
  const access: Access =
    userId !== null && loaded?.forUser === userId
      ? { status: loaded.status, isAdmin: loaded.isAdmin, profileComplete: loaded.profileComplete }
      : { status: null, isAdmin: false, profileComplete: false }

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session)
      setLoading(false)
    })

    const { data: listener } = supabase.auth.onAuthStateChange((_event, newSession) => {
      setSession(newSession)
    })

    return () => listener.subscription.unsubscribe()
  }, [])

  useEffect(() => {
    const user = session?.user
    if (!user) return
    let cancelled = false
    ensureProfile(user)
      .then(() => fetchAccess(user.id))
      .then((next) => {
        if (!cancelled) setLoaded({ ...next, forUser: user.id })
      })
    return () => {
      cancelled = true
    }
  }, [userId])

  async function refreshAccess() {
    if (!userId) return
    setLoaded({ ...(await fetchAccess(userId)), forUser: userId })
  }

  async function signUpWithEmail(
    email: string,
    password: string,
    name: string
  ): Promise<SignUpResult> {
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { name, age_confirmed: true, terms_accepted_at: new Date().toISOString() },
      },
    })
    if (error) return { error: error.message, needsConfirmation: false }

    return { error: null, needsConfirmation: !data.session }
  }

  async function signInWithEmail(email: string, password: string) {
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    return error ? error.message : null
  }

  async function signInWithGoogle(redirectPath = '/directory') {
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: `${window.location.origin}${redirectPath}` },
    })
    return error ? error.message : null
  }

  async function signOut() {
    await supabase.auth.signOut()
  }

  const value: AuthContextValue = {
    session,
    user: session?.user ?? null,
    loading,
    status: access.status,
    isAdmin: access.isAdmin,
    profileComplete: access.profileComplete,
    accessLoading,
    refreshAccess,
    signUpWithEmail,
    signInWithEmail,
    signInWithGoogle,
    signOut,
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
