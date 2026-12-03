import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'

interface PendingMember {
  id: string
  name: string
  email: string
  city: string | null
  country: string | null
  about: string | null
  photo_url: string | null
  created_at: string
}

export function Admin() {
  const [members, setMembers] = useState<PendingMember[]>([])
  const [loading, setLoading] = useState(true)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  async function load() {
    const { data, error: rpcError } = await supabase.rpc('admin_pending_members')
    if (rpcError) setError(rpcError.message)
    setMembers((data as PendingMember[] | null) ?? [])
    setLoading(false)
  }

  useEffect(() => {
    load()
  }, [])

  async function decide(id: string, status: 'approved' | 'declined') {
    setBusyId(id)
    setError(null)
    const { error: updateError } = await supabase.from('profiles').update({ status }).eq('id', id)
    setBusyId(null)
    if (updateError) {
      setError(updateError.message)
      return
    }
    setMembers((prev) => prev.filter((m) => m.id !== id))
  }

  return (
    <div className="mx-auto max-w-2xl px-6 py-10">
      <h1 className="text-2xl font-bold">Approve new members</h1>
      <p className="text-sm text-muted">
        {loading ? 'Loading…' : `${members.length} waiting for review`}
      </p>

      {error && <p className="mt-4 text-sm text-pink-300">{error}</p>}

      {!loading && members.length === 0 && (
        <p className="mt-10 text-center text-muted">Nobody is waiting. You're all caught up.</p>
      )}

      <div className="mt-6 space-y-4">
        {members.map((m) => {
          const where = [m.city, m.country].filter(Boolean).join(', ')
          return (
            <div key={m.id} className="card flex gap-4 rounded-2xl p-4">
              <img
                src={m.photo_url || 'https://placehold.co/160x160/1e1629/a89ab8?text=No+photo'}
                alt=""
                className="h-24 w-24 shrink-0 rounded-xl object-cover"
              />
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{m.name || '(no name yet)'}</p>
                <p className="truncate text-sm text-muted">{m.email}</p>
                {where && <p className="text-sm text-muted">{where}</p>}
                <p className="text-xs text-muted">
                  Signed up {new Date(m.created_at).toLocaleDateString()}
                </p>
                {m.about && <p className="mt-2 line-clamp-3 text-sm text-fg/90">{m.about}</p>}

                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={busyId === m.id}
                    onClick={() => decide(m.id, 'approved')}
                    className="rounded-lg bg-gradient-to-r from-pink-500 to-violet-500 px-4 py-1.5 text-sm font-semibold text-white transition hover:opacity-90 disabled:opacity-50"
                  >
                    Approve
                  </button>
                  <button
                    type="button"
                    disabled={busyId === m.id}
                    onClick={() => decide(m.id, 'declined')}
                    className="rounded-lg border border-white/10 px-4 py-1.5 text-sm text-muted transition hover:border-white/20 hover:text-fg disabled:opacity-50"
                  >
                    Decline
                  </button>
                  <Link
                    to={`/members/${m.id}`}
                    className="ml-1 text-sm text-muted underline hover:text-fg"
                  >
                    View profile
                  </Link>
                </div>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
