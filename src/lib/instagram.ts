// Instagram usernames: 1-30 characters of letters, numbers, periods and underscores.
const USERNAME = /^[A-Za-z0-9._]{1,30}$/

/**
 * Accepts "@name", "name", or an instagram.com link and returns the bare
 * username, or null if it doesn't look like one.
 */
export function parseInstagram(input: string): string | null {
  let value = input.trim()
  if (!value) return null

  const fromUrl = value.match(/^(?:https?:\/\/)?(?:www\.)?instagram\.com\/([^/?#\s]+)/i)
  if (fromUrl) value = fromUrl[1]

  value = value.replace(/^@/, '')
  return USERNAME.test(value) ? value : null
}

/** The form we store: "@username". */
export function formatInstagram(input: string): string | null {
  const username = parseInstagram(input)
  return username ? `@${username}` : null
}

/** A link to the profile for a stored handle, or null if it isn't an Instagram username. */
export function instagramUrl(handle: string | null | undefined): string | null {
  const username = handle ? parseInstagram(handle) : null
  return username ? `https://instagram.com/${username}` : null
}
