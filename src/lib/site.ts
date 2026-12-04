// Shared site details used by the legal pages.

/** Bump this whenever the privacy policy or terms change in a meaningful way. */
export const LEGAL_UPDATED = 'December 3, 2026'

/**
 * Contact address shown on the legal pages. Set VITE_SUPPORT_EMAIL (a
 * dedicated address, not a personal one). When unset the pages point people to
 * the in-app Report button instead.
 */
export const SUPPORT_EMAIL = (import.meta.env.VITE_SUPPORT_EMAIL as string | undefined) || null
