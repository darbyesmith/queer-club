import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'

export function PendingApproval() {
  const { status, profileComplete, refreshAccess } = useAuth()
  const [checking, setChecking] = useState(false)
  const declined = status === 'declined'
  const incomplete = !declined && !profileComplete

  async function checkAgain() {
    setChecking(true)
    await refreshAccess()
    setChecking(false)
  }

  const title = declined
    ? "We couldn't approve your request"
    : incomplete
      ? 'Finish your profile to request membership'
      : "You're on the list"

  return (
    <div className="mx-auto flex min-h-[60vh] max-w-md flex-col items-center justify-center px-6 py-16 text-center">
      <h1 className="text-2xl font-extrabold">{title}</h1>
      <p className="mt-3 text-muted">
        {declined
          ? "Your membership request wasn't approved. If you think that's a mistake, reach out to the person who invited you."
          : incomplete
            ? 'Every new member is reviewed by hand. To send your request, add at least one photo and your Instagram so we can see you’re a real person.'
            : 'Thanks, your request is in. Every new member is reviewed by hand before they can see the directory or send messages. You can keep improving your profile while you wait.'}
      </p>

      {!declined && (
        <div className="mt-8 flex w-full max-w-xs flex-col gap-3">
          <Link
            to="/profile"
            className="glow block rounded-xl bg-gradient-to-r from-pink-500 to-violet-500 px-6 py-3 font-semibold text-white transition hover:opacity-90"
          >
            {incomplete ? 'Complete my profile' : 'Edit my profile'}
          </Link>
          {!incomplete && (
            <button
              type="button"
              onClick={checkAgain}
              disabled={checking}
              className="card rounded-xl px-6 py-3 font-medium text-fg transition hover:border-white/20 disabled:opacity-50"
            >
              {checking ? 'Checking…' : 'Check again'}
            </button>
          )}
        </div>
      )}
    </div>
  )
}
