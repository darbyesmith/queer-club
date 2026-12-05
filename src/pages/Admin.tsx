import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { instagramUrl } from '../lib/instagram'

interface PendingMember {
  id: string
  name: string
  email: string
  city: string | null
  country: string | null
  about: string | null
  photo_url: string | null
  social_handle: string | null
  created_at: string
}

interface OpenReport {
  id: string
  reported_id: string
  reported_name: string
  reported_status: string | null
  reporter_name: string
  reason: string
  details: string | null
  context: string | null
  created_at: string
}

export function Admin() {
  const [reports, setReports] = useState<OpenReport[]>([])
  const [members, setMembers] = useState<PendingMember[]>([])
  const [loading, setLoading] = useState(true)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  async function load() {
    const [pending, open] = await Promise.all([
      supabase.rpc('admin_pending_members'),
      supabase.rpc('admin_open_reports'),
    ])
    const rpcError = pending.error ?? open.error
    if (rpcError) setError(rpcError.message)
    setMembers((pending.data as PendingMember[] | null) ?? [])
    setReports((open.data as OpenReport[] | null) ?? [])
    setLoading(false)
  }

  async function resolveReport(report: OpenReport, removeMember: boolean) {
    setBusyId(report.id)
    setError(null)
    if (removeMember) {
      // Declined members vanish from the directory and can't message anyone.
      const { error: removeError } = await supabase
        .from('profiles')
        .update({ status: 'declined' })
        .eq('id', report.reported_id)
      if (removeError) {
        setBusyId(null)
        setError(removeError.message)
        return
      }
    }
    const { error: resolveError } = await supabase
      .from('reports')
      .update({ status: 'resolved' })
      .eq('id', report.id)
    setBusyId(null)
    if (resolveError) {
      setError(resolveError.message)
      return
    }
    // Removing someone resolves the report; other open reports about them stay
    // visible but show "Already removed".
    setReports((prev) =>
      prev
        .filter((r) => r.id !== report.id)
        .map((r) =>
          removeMember && r.reported_id === report.reported_id
            ? { ...r, reported_status: 'declined' }
            : r
        )
    )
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
      <h1 className="text-2xl font-bold">Reports</h1>
      <p className="text-sm text-muted">{loading ? 'Loading…' : `${reports.length} open`}</p>

      {!loading && reports.length === 0 && (
        <p className="mt-4 text-sm text-muted">No open reports.</p>
      )}

      <div className="mt-4 space-y-4">
        {reports.map((r) => (
          <div key={r.id} className="card rounded-2xl p-4">
            <p className="font-semibold">
              {r.reported_name}
              <span className="ml-2 text-sm font-normal text-muted">
                reported by {r.reporter_name} · {new Date(r.created_at).toLocaleDateString()}
              </span>
            </p>
            <p className="mt-1 text-sm text-pink-300">{r.reason}</p>
            {r.details && <p className="mt-2 text-sm text-fg/90">{r.details}</p>}
            {r.context && (
              <pre className="mt-2 max-h-40 overflow-y-auto whitespace-pre-wrap rounded-lg bg-white/5 p-3 text-xs text-muted">
                {r.context}
              </pre>
            )}
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={busyId === r.id || r.reported_status === 'declined'}
                onClick={() => resolveReport(r, true)}
                className="rounded-lg bg-gradient-to-r from-pink-500 to-violet-500 px-4 py-1.5 text-sm font-semibold text-white transition hover:opacity-90 disabled:opacity-50"
              >
                {r.reported_status === 'declined' ? 'Already removed' : 'Remove member'}
              </button>
              <button
                type="button"
                disabled={busyId === r.id}
                onClick={() => resolveReport(r, false)}
                className="rounded-lg border border-white/10 px-4 py-1.5 text-sm text-muted transition hover:border-white/20 hover:text-fg disabled:opacity-50"
              >
                Dismiss
              </button>
              <Link
                to={`/members/${r.reported_id}`}
                className="ml-1 text-sm text-muted underline hover:text-fg"
              >
                View profile
              </Link>
            </div>
          </div>
        ))}
      </div>

      <h2 className="mt-12 text-2xl font-bold">Approve new members</h2>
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
                {m.social_handle && (
                  <p className="text-sm">
                    <a
                      href={instagramUrl(m.social_handle) ?? undefined}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-pink-300 underline"
                    >
                      {m.social_handle}
                    </a>
                  </p>
                )}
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
