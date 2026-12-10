/** Use the development fallback only outside production. */
export function jwtSecret() {
  const secret = process.env.JWT_SECRET
  if (process.env.NODE_ENV === 'production' && (!secret || secret.length < 32 || secret === 'change-me' || secret === 'dev-secret')) {
    throw new Error('Set JWT_SECRET to a unique value of at least 32 characters before starting the backend in production.')
  }
  return secret ?? 'dev-secret'
}
