import { useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'
import {
  analyticsEnabled,
  getConsent,
  setConsent,
  trackPageView,
  type Consent,
} from '../lib/analytics'

/** Sends a page view on every route change, and asks for consent first. */
export function AnalyticsConsent() {
  const location = useLocation()
  const [consent, setConsentState] = useState<Consent>(getConsent)

  useEffect(() => {
    trackPageView(location.pathname)
  }, [location.pathname, consent])

  if (!analyticsEnabled || consent !== null) return null

  function choose(value: 'granted' | 'denied') {
    setConsent(value)
    setConsentState(value)
  }

  return (
    <div
      role="dialog"
      aria-label="Analytics"
      className="card fixed inset-x-3 bottom-3 z-40 mx-auto max-w-md rounded-2xl p-4 shadow-2xl"
    >
      <p className="text-sm">
        Can we count visits with Google Analytics? It tells us roughly how many people visit and
        which countries they're in. It never sees your profile or messages.
      </p>
      <div className="mt-3 flex justify-end gap-2">
        <button
          type="button"
          onClick={() => choose('denied')}
          className="rounded-lg border border-white/10 px-4 py-2 text-sm text-muted hover:text-fg"
        >
          No thanks
        </button>
        <button
          type="button"
          onClick={() => choose('granted')}
          className="rounded-lg bg-gradient-to-r from-pink-500 to-violet-500 px-4 py-2 text-sm font-semibold text-white hover:opacity-90"
        >
          Allow
        </button>
      </div>
    </div>
  )
}

/** Lets members change their mind later (shown on My profile). */
export function AnalyticsPreference() {
  const [consent, setConsentState] = useState<Consent>(getConsent)
  if (!analyticsEnabled) return null

  const allowed = consent === 'granted'
  return (
    <section className="card mt-8 rounded-2xl p-6">
      <h2 className="text-lg font-semibold">Analytics</h2>
      <p className="mt-1 text-sm text-muted">
        Visit counts via Google Analytics are currently {allowed ? 'on' : 'off'} for this browser.
      </p>
      <button
        type="button"
        onClick={() => {
          const next = allowed ? 'denied' : 'granted'
          setConsent(next)
          setConsentState(next)
        }}
        className="mt-3 rounded-lg border border-white/10 px-4 py-2 text-sm text-muted transition hover:text-fg"
      >
        {allowed ? 'Turn off' : 'Turn on'}
      </button>
    </section>
  )
}
