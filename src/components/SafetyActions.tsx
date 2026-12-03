import { useState } from 'react'
import { useAuth } from '../contexts/AuthContext'
import { supabase } from '../lib/supabase'

const REASONS = [
  'Harassment or hateful behavior',
  'Fake profile or impersonation',
  'Inappropriate photos or content',
  'Spam or scam',
  'Seems underage',
  'Something else',
]

interface Props {
  memberId: string
  memberName: string
  /** Recent messages from this member, attached to the report if provided. */
  context?: string
  onBlocked?: () => void
  className?: string
}

type Panel = null | 'report' | 'block'

export function SafetyActions({ memberId, memberName, context, onBlocked, className = '' }: Props) {
  const { user } = useAuth()
  const [panel, setPanel] = useState<Panel>(null)
  const [reason, setReason] = useState(REASONS[0])
  const [details, setDetails] = useState('')
  const [shareContext, setShareContext] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [reported, setReported] = useState(false)

  if (!user || user.id === memberId) return null

  function close() {
    setPanel(null)
    setError(null)
  }

  async function submitReport(e: React.FormEvent) {
    e.preventDefault()
    if (!user) return
    setBusy(true)
    setError(null)
    const { error: insertError } = await supabase.from('reports').insert({
      reporter_id: user.id,
      reported_id: memberId,
      reason,
      details: details.trim() || null,
      context: shareContext && context ? context : null,
    })
    setBusy(false)
    if (insertError) {
      setError('Something went wrong. Please try again.')
      return
    }
    setReported(true)
    setDetails('')
    setPanel(null)
  }

  async function confirmBlock() {
    if (!user) return
    setBusy(true)
    setError(null)
    const { error: insertError } = await supabase
      .from('blocks')
      .insert({ blocker_id: user.id, blocked_id: memberId })
    setBusy(false)
    // 23505 = already blocked, which is the outcome they wanted anyway.
    if (insertError && insertError.code !== '23505') {
      setError('Something went wrong. Please try again.')
      return
    }
    setPanel(null)
    onBlocked?.()
  }

  return (
    <div className={className}>
      <div className="flex items-center gap-4 text-xs text-muted">
        <button
          type="button"
          onClick={() => setPanel('report')}
          className="underline hover:text-fg"
        >
          {reported ? 'Reported — thank you' : 'Report'}
        </button>
        <button type="button" onClick={() => setPanel('block')} className="underline hover:text-fg">
          Block
        </button>
      </div>

      {panel && (
        <div
          className="fixed inset-0 z-30 flex items-end justify-center bg-black/70 p-4 sm:items-center"
          onClick={close}
          role="presentation"
        >
          <div
            role="dialog"
            aria-modal="true"
            className="card w-full max-w-md rounded-2xl p-5"
            onClick={(e) => e.stopPropagation()}
          >
            {panel === 'block' ? (
              <>
                <h2 className="text-lg font-semibold">Block {memberName}?</h2>
                <p className="mt-2 text-sm text-muted">
                  You won't see each other in the directory, and neither of you can message the
                  other. They aren't told. You can unblock them any time from My profile.
                </p>
                {error && <p className="mt-3 text-sm text-pink-300">{error}</p>}
                <div className="mt-5 flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={close}
                    className="rounded-lg border border-white/10 px-4 py-2 text-sm text-muted hover:text-fg"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={confirmBlock}
                    className="rounded-lg bg-gradient-to-r from-pink-500 to-violet-500 px-4 py-2 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-50"
                  >
                    {busy ? 'Blocking…' : 'Block'}
                  </button>
                </div>
              </>
            ) : (
              <form onSubmit={submitReport}>
                <h2 className="text-lg font-semibold">Report {memberName}</h2>
                <p className="mt-1 text-sm text-muted">
                  Reports are private. The club's admins review every one.
                </p>

                <fieldset className="mt-4 space-y-2">
                  {REASONS.map((r) => (
                    <div key={r} className="flex items-center gap-2 text-sm">
                      <input
                        type="radio"
                        id={`reason-${r}`}
                        name="reason"
                        checked={reason === r}
                        onChange={() => setReason(r)}
                      />
                      <label htmlFor={`reason-${r}`}>{r}</label>
                    </div>
                  ))}
                </fieldset>

                <textarea
                  className="input mt-4 min-h-20"
                  placeholder="Anything else we should know? (optional)"
                  value={details}
                  onChange={(e) => setDetails(e.target.value)}
                />

                {context && (
                  <div className="mt-3 flex items-center gap-2 text-sm text-muted">
                    <input
                      type="checkbox"
                      id="share-context"
                      checked={shareContext}
                      onChange={(e) => setShareContext(e.target.checked)}
                    />
                    <label htmlFor="share-context">Include their recent messages to you</label>
                  </div>
                )}

                {error && <p className="mt-3 text-sm text-pink-300">{error}</p>}
                <div className="mt-5 flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={close}
                    className="rounded-lg border border-white/10 px-4 py-2 text-sm text-muted hover:text-fg"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={busy}
                    className="rounded-lg bg-gradient-to-r from-pink-500 to-violet-500 px-4 py-2 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-50"
                  >
                    {busy ? 'Sending…' : 'Send report'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
