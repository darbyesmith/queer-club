// Google Analytics 4, loaded only after a visitor accepts. Nothing is sent
// (and no script is fetched) until then, and only the page path is reported,
// never IDs, emails, or query strings.

const MEASUREMENT_ID = import.meta.env.VITE_GA_MEASUREMENT_ID as string | undefined
const CONSENT_KEY = 'qc-analytics-consent'

export type Consent = 'granted' | 'denied' | null

declare global {
  interface Window {
    dataLayer: unknown[]
    gtag: (...args: unknown[]) => void
  }
}

export const analyticsEnabled = Boolean(MEASUREMENT_ID)

export function getConsent(): Consent {
  const value = localStorage.getItem(CONSENT_KEY)
  return value === 'granted' || value === 'denied' ? value : null
}

let loaded = false

function load() {
  if (loaded || !MEASUREMENT_ID) return
  loaded = true
  window.dataLayer = window.dataLayer || []
  window.gtag = function gtag() {
    // gtag.js requires the real `arguments` object, not a rest array.
    // eslint-disable-next-line prefer-rest-params
    window.dataLayer.push(arguments)
  }
  window.gtag('js', new Date())
  window.gtag('config', MEASUREMENT_ID, { send_page_view: false, anonymize_ip: true })

  const script = document.createElement('script')
  script.async = true
  script.src = `https://www.googletagmanager.com/gtag/js?id=${MEASUREMENT_ID}`
  document.head.appendChild(script)
}

export function setConsent(value: 'granted' | 'denied') {
  localStorage.setItem(CONSENT_KEY, value)
  if (value === 'granted') {
    if (MEASUREMENT_ID) (window as unknown as Record<string, unknown>)[`ga-disable-${MEASUREMENT_ID}`] = false
    load()
  } else if (loaded && MEASUREMENT_ID) {
    // Stops further hits for this page load; the script isn't fetched again
    // on later visits because consent is now denied.
    ;(window as unknown as Record<string, unknown>)[`ga-disable-${MEASUREMENT_ID}`] = true
  }
}

/** Call once at startup: loads GA right away for returning visitors who accepted. */
export function initAnalytics() {
  if (analyticsEnabled && getConsent() === 'granted') load()
}

// Member pages carry user IDs in the URL; report them as one page.
function sanitizePath(pathname: string) {
  return pathname.replace(/^\/members\/[^/]+/, '/members/:id')
}

export function trackPageView(pathname: string) {
  if (!MEASUREMENT_ID || getConsent() !== 'granted') return
  load()
  const path = sanitizePath(pathname)
  window.gtag('event', 'page_view', {
    page_path: path,
    page_location: `${window.location.origin}${path}`,
    page_title: document.title,
  })
}
