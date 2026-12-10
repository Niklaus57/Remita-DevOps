import { useSyncExternalStore } from 'react'

/**
 * Link to the standalone backend (see start.md). Set NEXT_PUBLIC_API_URL in `.env.local`, for example
 * NEXT_PUBLIC_API_URL=http://localhost:3001. When it is empty the app runs on its built-in demo data only.
 */
const BASE = (process.env.NEXT_PUBLIC_API_URL ?? '').trim().replace(/\/$/, '')
export const apiEnabled = BASE.length > 0
export const apiBase = BASE

const TOKEN_KEY = 'remita-api-token'
export type ApiStatus = 'off' | 'ok' | 'error'
let status: ApiStatus = apiEnabled ? 'ok' : 'off'
let lastError = ''
const listeners = new Set<() => void>()
const setStatus = (s: ApiStatus, err = '') => { status = s; lastError = err; listeners.forEach((l) => l()) }
const subscribe = (cb: () => void) => { listeners.add(cb); return () => listeners.delete(cb) }
const snapshot = () => `${status}\0${lastError}`
export const useApiStatus = () => {
  const value = useSyncExternalStore(subscribe, snapshot, () => `${apiEnabled ? 'ok' : 'off'}\0`)
  const [currentStatus, error = ''] = value.split('\0')
  return { status: currentStatus as ApiStatus, error }
}

/** Signs in against the backend (JWT). */
export async function apiLogin(username: string, password: string): Promise<{ ok: boolean; error?: string }> {
  try {
    const res = await fetch(`${BASE}/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username, password }) })
    if (res.status === 401 || res.status === 400) return { ok: false, error: 'Invalid username or password.' }
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    const d = await res.json()
    localStorage.setItem(TOKEN_KEY, d.accessToken)
    setStatus('ok')
    return { ok: true }
  } catch {
    setStatus('error', `Cannot reach the backend at ${BASE}`)
    return { ok: false, error: `Cannot reach the backend at ${BASE}. Is it running? See start.md.` }
  }
}
export const apiLogout = () => localStorage.removeItem(TOKEN_KEY)

export interface BackendVerification {
  result: 'VALID' | 'NOT_PAID' | 'UNCONFIRMED'
  payment: {
    id: string
    rrr: string
    amount: number | string
    payerName: string
    paymentChannel: string
    status: 'SUCCESSFUL' | 'PENDING' | 'FAILED' | 'REFUNDED'
    paymentDate: string | null
  } | null
}

/** Runs verification against the linked backend and Remita service. */
export async function apiVerify(rrr: string, deviceId: string): Promise<BackendVerification> {
  const res = await fetch(`${BASE}/verify`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${localStorage.getItem(TOKEN_KEY) ?? ''}` },
    body: JSON.stringify({ rrr, deviceId }),
  })
  if (!res.ok) throw new Error(res.status === 401 ? 'Your session has expired. Sign in again.' : `Verification failed (HTTP ${res.status}).`)
  return res.json()
}

/** Changes the signed-in account's backend password. */
export async function apiChangePassword(oldPassword: string, newPassword: string): Promise<{ ok: boolean; error?: string }> {
  try {
    const res = await fetch(`${BASE}/auth/change-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${localStorage.getItem(TOKEN_KEY) ?? ''}` },
      body: JSON.stringify({ oldPassword, newPassword }),
    })
    if (res.status === 401) return { ok: false, error: 'Current password is incorrect or your session has expired.' }
    if (res.status === 400) return { ok: false, error: 'New password must be at least 10 characters.' }
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    return { ok: true }
  } catch {
    setStatus('error', `Cannot reach the backend at ${BASE}`)
    return { ok: false, error: `Cannot reach the backend at ${BASE}. Is it running?` }
  }
}

/** Sends a record (scan, verification, issued receipt) to the backend database. Failures never block the operator. */
export function apiSend(path: string, body: unknown) {
  if (!apiEnabled) return
  fetch(`${BASE}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${localStorage.getItem(TOKEN_KEY) ?? ''}` },
    body: JSON.stringify(body),
  })
    .then((r) => { if (r.ok) setStatus('ok'); else setStatus('error', `Backend rejected ${path} (HTTP ${r.status}). Sign out and in again.`) })
    .catch(() => setStatus('error', `Cannot reach the backend at ${BASE}`))
}

/**
 * The receipt exactly as the Remita portal prints it (the PDF behind "Print receipt").
 * Remita does not allow other sites to frame or read it, so the backend fetches it for us.
 */
export async function apiReceiptPdf(rrr: string): Promise<Blob> {
  const res = await fetch(`${BASE}/remita/receipt/${rrr}`, { headers: { Authorization: `Bearer ${localStorage.getItem(TOKEN_KEY) ?? ''}` } })
  if (res.status === 404) throw new Error('Remita has no receipt for this RRR.')
  if (!res.ok) throw new Error(`The backend could not fetch the receipt (HTTP ${res.status}).`)
  return res.blob()
}

/** Resolves and archives the current opaque Remita QR URL in the backend database. */
export async function apiCaptureReceiptUrl(url: string): Promise<{ id: string; rrr: string | null; contentType: string }> {
  const res = await fetch(`${BASE}/remita/capture`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${localStorage.getItem(TOKEN_KEY) ?? ''}` },
    body: JSON.stringify({ url }),
  })
  if (!res.ok) throw new Error(`Could not archive the Remita receipt (HTTP ${res.status}).`)
  return res.json()
}

export async function apiArchivedReceiptUrl(id: string): Promise<string> {
  const res = await fetch(`${BASE}/remita/copy/${encodeURIComponent(id)}`, {
    headers: { Authorization: `Bearer ${localStorage.getItem(TOKEN_KEY) ?? ''}` },
  })
  if (!res.ok) throw new Error(`Could not load the archived receipt (HTTP ${res.status}).`)
  return URL.createObjectURL(await res.blob())
}

export interface ArchivedReceiptSummary { id: string; rrr: string | null; contentType: string; sourceUrl: string; capturedAt: string }
export async function apiReceiptCopies(): Promise<ArchivedReceiptSummary[]> {
  const res = await fetch(`${BASE}/remita/copies`, {
    headers: { Authorization: `Bearer ${localStorage.getItem(TOKEN_KEY) ?? ''}` },
  })
  if (!res.ok) throw new Error(`Could not load archived Remita receipts (HTTP ${res.status}).`)
  return res.json()
}
