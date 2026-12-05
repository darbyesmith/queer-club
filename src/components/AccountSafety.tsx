import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import { supabase } from '../lib/supabase'

interface BlockedMember {
  id: string
  name: string
}

export function BlockedMembers() {
  const { user } = useAuth()
  const [blocked, setBlocked] = useState<BlockedMember[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!user) return
    supabase.rpc('my_blocked_members').then(({ data, error: rpcError }) => {
      if (rpcError) setError('Could not load your blocked members.')
      setBlocked(Array.isArray(data) ? (data as BlockedMember[]) : [])
    })
  }, [user])

  async function unblock(id: string) {
    if (!user) return
    setError(null)
    const { error: deleteError } = await supabase
      .from('blocks')
      .delete()
      .eq('blocker_id', user.id)
      .eq('blocked_id', id)
    if (deleteError) {
      setError('Could not unblock. Please try again.')
      return
    }
    setBlocked((prev) => (prev ?? []).filter((b) => b.id !== id))
  }

  return (
    <section className="card mt-8 rounded-2xl p-6">
      <h2 className="text-lg font-semibold">Blocked members</h2>
      {error && <p className="mt-2 text-sm text-pink-300">{error}</p>}
      {blocked && blocked.length === 0 && (
        <p className="mt-2 text-sm text-muted">You haven't blocked anyone.</p>
      )}
      <ul className="mt-3 divide-y divide-white/5">
        {(blocked ?? []).map((b) => (
          <li key={b.id} className="flex items-center justify-between py-2">
            <span className="text-sm">{b.name}</span>
            <button
              type="button"
              onClick={() => unblock(b.id)}
              className="text-sm text-muted underline hover:text-fg"
            >
              Unblock
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}

export function DeleteAccount() {
  const { user, signOut } = useAuth()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const [confirmText, setConfirmText] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleDelete() {
    if (!user) return
    setBusy(true)
    setError(null)

    // Remove uploaded photos/videos first: storage files can't be deleted
    // from SQL, and once the account is gone we no longer have permission.
    const folder = supabase.storage.from('avatars')
    const { data: files } = await folder.list(user.id, { limit: 1000 })
    if (files && files.length > 0) {
      await folder.remove(files.map((f) => `${user.id}/${f.name}`))
    }

    const { error: rpcError } = await supabase.rpc('delete_my_account')
    if (rpcError) {
      setBusy(false)
      setError('We could not delete your account. Please try again or contact us.')
      return
    }

    // Leave the protected page first so signing out doesn't bounce to /join.
    navigate('/')
    await signOut()
  }

  return (
    <section className="card mt-8 rounded-2xl border border-pink-500/20 p-6">
      <h2 className="text-lg font-semibold">Delete account</h2>
      <p className="mt-1 text-sm text-muted">
        Permanently deletes your profile, photos, messages and favorites. This can't be undone.
      </p>

      {!open ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="mt-4 rounded-lg border border-pink-500/40 px-4 py-2 text-sm text-pink-300 transition hover:bg-pink-500/10"
        >
          Delete my account…
        </button>
      ) : (
        <div className="mt-4">
          <p className="text-sm">
            Type <span className="font-semibold">DELETE</span> to confirm.
          </p>
          <input
            className="input mt-2"
            value={confirmText}
            onChange={(e) => setConfirmText(e.target.value)}
            autoCapitalize="characters"
            autoComplete="off"
            aria-label="Type DELETE to confirm"
          />
          {error && <p className="mt-2 text-sm text-pink-300">{error}</p>}
          <div className="mt-3 flex gap-2">
            <button
              type="button"
              disabled={busy || confirmText.trim() !== 'DELETE'}
              onClick={handleDelete}
              className="rounded-lg bg-pink-600 px-4 py-2 text-sm font-semibold text-white transition hover:opacity-90 disabled:opacity-40"
            >
              {busy ? 'Deleting…' : 'Permanently delete'}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                setOpen(false)
                setConfirmText('')
                setError(null)
              }}
              className="rounded-lg border border-white/10 px-4 py-2 text-sm text-muted hover:text-fg"
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </section>
  )
}
