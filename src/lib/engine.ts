import { configureStore, createSlice, type PayloadAction } from '@reduxjs/toolkit'
import { useSelector } from 'react-redux'
import { apiSend, apiLogout } from './api'

export type Role = 'SUPER_ADMIN' | 'ADMIN' | 'SUPERVISOR' | 'AUDITOR' | 'OPERATOR'
export const ROLES: Role[] = ['SUPER_ADMIN', 'ADMIN', 'SUPERVISOR', 'AUDITOR', 'OPERATOR']

export type Permission = 'dashboard' | 'scan' | 'reports' | 'settings' | 'users' | 'integrations'
export const PERMISSIONS: { id: Permission; label: string; hint: string }[] = [
  { id: 'dashboard', label: 'Dashboard', hint: 'View verification activity' },
  { id: 'scan', label: 'Scan & verify', hint: 'Scan, enter RRRs and open receipts' },
  { id: 'reports', label: 'Reports', hint: 'View and export reports' },
  { id: 'settings', label: 'Settings', hint: 'Open Settings and change own password' },
  { id: 'users', label: 'User administration', hint: 'Add, suspend and reactivate users' },
  { id: 'integrations', label: 'Webhooks & queues', hint: 'Webhook simulator, Remita address, queue activity' },
]
export const ROLE_DEFAULTS: Record<Role, Permission[]> = {
  SUPER_ADMIN: ['dashboard', 'scan', 'reports', 'settings', 'users', 'integrations'],
  ADMIN: ['dashboard', 'scan', 'reports', 'settings', 'users', 'integrations'],
  SUPERVISOR: ['dashboard', 'scan', 'reports', 'settings'],
  AUDITOR: ['dashboard', 'reports', 'settings'],
  OPERATOR: ['dashboard', 'scan', 'settings'],
}

export interface User {
  id: string
  firstname: string
  lastname: string
  /** Sign-in name. Unique, case-insensitive. */
  username: string
  email: string
  password: string
  role: Role
  /** What this person may open or do. Starts from the role's defaults and is edited by the Super Admin. */
  permissions: Permission[]
  /** Set when an account is created with a temporary password; cleared when the user chooses their own. */
  must_change_password?: boolean
  status: 'ACTIVE' | 'SUSPENDED'
  created_at: string
  updated_at: string
}
/** Institution-issued receipt handed to the payer instead of the Remita receipt. */
export interface IssuedReceipt {
  id: string
  serial: string
  rrr: string
  payer_name: string
  payer_email: string
  biller: string
  service_type: string
  amount: number
  payment_channel: string
  payment_date: string
  issued_at: string
  issued_by: { user_id: string; name: string; role: Role }
  device_id: string
  reprints: number
  status: 'VALID' | 'REVOKED'
}
export interface Payment {
  id: string
  rrr: string
  amount: number
  payer_name: string
  payment_channel: string
  status: 'SUCCESSFUL' | 'PENDING' | 'REFUNDED' | 'FAILED'
  payment_date: string
  verified: boolean
  // Full document details, laid out as on the Remita payment receipt PDF
  payer_email: string
  payer_phone: string
  biller: string // e.g. "OBAFEMI AWOLOWO UNIVERSITY - 1000111"
  service_type: string // service line, e.g. "... - FEES"
  payment_reference: string
  charge: number
  vat: number // VAT on charges
  card_pan: string // masked, card payments only
  auth_ref: string
  card_scheme: string
  biller_info: [string, string][] // biller-required information
  invoice_date: string
}
export type VerifyResult = 'VALID' | 'NOT_PAID' | 'UNCONFIRMED'
export interface VerificationRequest {
  id: string
  rrr: string
  operator_id: string
  device_id: string
  result: VerifyResult
  verification_time: string
  method: 'MANUAL' | 'QR' | 'BARCODE' | 'UPLOAD' | 'CAMERA'
}
export interface AuditLog {
  id: string
  user_id: string
  user_name: string
  action: string
  module: string
  ip_address: string
  created_at: string
}
export interface QueueJob {
  id: string
  queue: 'verification-queue' | 'notification-queue' | 'webhook-queue'
  label: string
  state: 'WAITING' | 'ACTIVE' | 'COMPLETED' | 'FAILED'
  created_at: string
}
export type DocType = 'RECEIPT' | 'INVOICE' | 'UNKNOWN'
export interface ScanRecord {
  id: string
  raw: string
  rrr: string | null
  source: 'EXTERNAL' | 'UPLOAD' | 'MANUAL' | 'CAMERA'
  file_name?: string
  operator_id: string
  device_id: string
  scanned_at: string
  result: VerifyResult | 'QUEUED' | 'UNREADABLE' | 'UNVERIFIED'
  url?: string | null
  doc_type?: DocType
  scan_count: number // how many times this RRR has been scanned, including this one
}
/** Permanent snapshot ("blueprint") of the account that used up a receipt. */
export interface Redemption {
  id: string
  rrr: string
  payment_id: string | null
  redeemed_at: string
  scan_id: string | null
  method: VerificationRequest['method']
  account: { user_id: string; name: string; username: string; email: string; role: Role; status: User['status']; device_id: string; ip_address: string }
  /** null when the RRR was not in our payment records (unconfirmed receipt) */
  payment: { payer_name: string; amount: number; payment_channel: string; payment_date: string } | null
}
export interface Notification {
  id: string
  text: string
  created_at: string
  read: boolean
}

interface State {
  users: User[]
  payments: Payment[]
  verifications: VerificationRequest[]
  scans: ScanRecord[]
  redemptions: Redemption[]
  slips: IssuedReceipt[]
  remitaUrlTemplate: string
  audit: AuditLog[]
  jobs: QueueJob[]
  notifications: Notification[]
  sessionUserId: string | null
  deviceId: string
}

const KEY = 'remita-verify-v13'
const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4)
const now = () => new Date().toISOString()
const ago = (min: number) => new Date(Date.now() - min * 60000).toISOString()

// Taken from the QR code on a genuine Remita receipt: http://login.remita.net/remita/onepage/invoice.spa?rrr=<RRR>
export const DEFAULT_REMITA_URL = 'https://login.remita.net/remita/rrr/{rrr}/1/viewFileDetails.pdf'
const ipFor = (u: User) => '10.4.' + (1 + (u.id.charCodeAt(0) % 9)) + '.' + (10 + (u.id.charCodeAt(1) % 80))
function seed(): State {
  const mk = (f: string, l: string, username: string, e: string, role: Role, password: string): User => ({
    id: uid(), firstname: f, lastname: l, username, email: e, password, role,
    permissions: ROLE_DEFAULTS[role], status: 'ACTIVE', created_at: ago(60 * 24 * 90), updated_at: ago(60 * 24 * 10),
  })
  const users = [
    mk('Babajide', 'Afolabi', 'babajide.afolabi', 'superadmin@remita-verify.org', 'SUPER_ADMIN', 'Rv@Babajide#2025!'),
    mk('Miracle', 'Ayandiran', 'miracle.ayandiran', 'admin@remita-verify.org', 'ADMIN', 'Rv@Miracle#2025!'),
    mk('Ibrahim', 'Habideen', 'ibrahim.habideen', 'supervisor@remita-verify.org', 'SUPERVISOR', 'Rv@Ibrahim#2025!'),
    mk('Mama', 'Nel', 'mama.nel', 'auditor@remita-verify.org', 'AUDITOR', 'Rv@MamaNel#2025!'),
    mk('Kolade', 'Rotimi', 'kolade.rotimi', 'operator@remita-verify.org', 'OPERATOR', 'Rv@Kolade#2025!'),
    mk('Oba', "O'shea", 'oba.oshea', 'operator2@remita-verify.org', 'OPERATOR', 'Rv@Oba#2025!'),
  ]
  const rows: [string, number, string, string, Payment['status']][] = [
    ['310007781234', 125000, 'Oluwaseun Adebayo', 'Card', 'SUCCESSFUL'],
    ['310007785521', 45500, 'Amina Garba', 'Bank Transfer', 'SUCCESSFUL'],
    ['310007789043', 250000, 'Emeka Nwosu', 'USSD', 'SUCCESSFUL'],
    ['310007792217', 18000, 'Blessing Okafor', 'Bank Branch', 'SUCCESSFUL'],
    ['310007796680', 75000, 'Yakubu Danjuma', 'Card', 'SUCCESSFUL'],
    ['310007801154', 310000, 'Hauwa Bello', 'Bank Transfer', 'SUCCESSFUL'],
    ['310007805398', 9500, 'Segun Alade', 'POS', 'SUCCESSFUL'],
    ['310007809762', 60000, 'Ifeoma Chukwu', 'Card', 'PENDING'],
    ['310007813405', 150000, 'Musa Lawal', 'USSD', 'REFUNDED'],
    ['310007817821', 22500, 'Grace Effiong', 'Bank Branch', 'SUCCESSFUL'],
    ['310007821096', 87000, 'Kelechi Obi', 'Card', 'SUCCESSFUL'],
    ['310007825543', 5000, 'Zainab Sani', 'POS', 'FAILED'],
    ['280280277080', 63450, 'ADEMIJU-ADEROJU FAIZ ADEBOBOLA', 'Card', 'SUCCESSFUL'],
  ]
  // [biller, service, biller-required info]
  const docs: [string, string, [string, string][]][] = [
    ['UNIVERSITY OF LAGOS - 1000221', 'UNIVERSITY OF LAGOS - 1000221 - TUITION FEES', [['Matric No', '190805012'], ['Session', '2024/2025']]],
    ['FEDERAL INLAND REVENUE SERVICE - 1000330', 'FIRS - WITHHOLDING TAX', [['TIN', '12345678-0001'], ['Period', 'Q3']]],
    ['WEST AFRICAN EXAMINATIONS COUNCIL - 1000412', 'WAEC - WASSCE REGISTRATION', [['Exam', 'WASSCE 2025']]],
    ['LAGOS STATE GOVERNMENT - 1000518', 'LASG - VEHICLE LICENCE RENEWAL', [['Plate No', 'LND-482-KJA']]],
    ['AHMADU BELLO UNIVERSITY - 1000604', 'ABU - ACCEPTANCE FEE', [['JAMB Reg No', '202412345AB']]],
    ['UNIVERSITY OF NIGERIA NSUKKA - 1000719', 'UNN - HOSTEL ACCOMMODATION FEES', [['Reg No', '2020/242111']]],
    ['JAMB - 1000805', 'JAMB - RESULT CHECKING', [['Reg No', '202412345AB']]],
    ['FEDERAL MEDICAL CENTRE ABEOKUTA - 1000912', 'FMC ABEOKUTA - HOSPITAL FEES', [['Hospital No', 'FMC/204/118']]],
    ['NIGERIAN PORTS AUTHORITY - 1001008', 'NPA - PORT DUES', [['Vessel', 'MV ATLANTIC']]],
    ['AKWA IBOM STATE IRS - 1001117', 'AKS IRS - BUSINESS PREMISES LEVY', [['Business ID', 'AKS-BP-2231']]],
    ['UNIVERSITY OF PORT HARCOURT - 1001225', 'UNIPORT - SCHOOL FEES', [['Matric No', 'U2021/5570093']]],
    ['KANO STATE REVENUE - 1001330', 'KANO IRS - MARKET LEVY', [['Stall No', 'KM-091']]],
    ['OBAFEMI AWOLOWO UNIVERSITY - 1000111', 'OBAFEMI AWOLOWO UNIVERSITY - 1000111 - FEES', []],
  ]
  const schemes = ['VERVE', 'MASTERCARD', 'VISA']
  const payments: Payment[] = rows.map((r, i) => {
    const d = docs[i]
    const date = i === 12 ? '2019-02-18T10:24:00.000Z' : ago(60 * 24 * (i + 1) * 0.4)
    const [fn, ln] = r[2].split(' ')
    const card = r[3] === 'Card'
    const charge = i === 12 ? 625.88 : Math.round((card ? Math.min(r[1] * 0.00986, 2000) : r[3] === 'POS' ? r[1] * 0.0075 : 53.75) * 100) / 100
    return {
      id: 'pay_' + (i + 1), rrr: r[0], amount: r[1], payer_name: r[2], payment_channel: r[3],
      status: r[4], payment_date: date, verified: i < 4,
      payer_email: i === 12 ? 'ademijuaderojufaiz@gmail.com' : `${fn.toLowerCase()}.${(ln ?? 'x').toLowerCase()}@mail.com`,
      payer_phone: i === 12 ? '' : '080' + (31000000 + i * 1379421).toString().slice(0, 8),
      biller: d[0], service_type: d[1], payment_reference: r[0], charge, vat: Math.round(charge * 5) / 100,
      // the last row is a real Remita receipt: its card number and scheme are blank on the portal
      card_pan: card && i !== 12 ? '5061 **** **** ' + (1000 + i * 137) : '', auth_ref: card ? String(3815487801 + (i % 12) * 2444) + ' - ' + String(3815490245 + (i % 12) * 2444) : '',
      card_scheme: card && i !== 12 ? schemes[i % 3] : '', biller_info: d[2],
      invoice_date: new Date(+new Date(date) - 864e5).toISOString(),
    }
  })
  const op = users[4]
  const results: VerifyResult[] = ['VALID', 'VALID', 'VALID', 'VALID', 'VALID', 'VALID', 'VALID', 'NOT_PAID', 'NOT_PAID', 'VALID', 'VALID', 'NOT_PAID']
  const verifications: VerificationRequest[] = results.map((r, i) => ({
    id: uid(), rrr: payments[i % payments.length].rrr, operator_id: i % 3 === 0 ? users[5].id : op.id,
    device_id: i % 3 === 0 ? 'DEV-2F91' : 'DEV-77A0', result: r, verification_time: ago(i * 47 + 5),
    method: (['MANUAL', 'QR', 'BARCODE', 'UPLOAD'] as const)[i % 4],
  }))
  const redemptions: Redemption[] = payments.slice(0, 4).map((p, i) => {
    const u = i % 3 === 0 ? users[5] : op
    return { id: uid(), rrr: p.rrr, payment_id: p.id, redeemed_at: ago(i * 47 + 5), scan_id: null, method: 'QR' as const, account: { user_id: u.id, name: `${u.firstname} ${u.lastname}`, username: u.username, email: u.email, role: u.role, status: u.status, device_id: i % 3 === 0 ? 'DEV-2F91' : 'DEV-77A0', ip_address: ipFor(u) }, payment: { payer_name: p.payer_name, amount: p.amount, payment_channel: p.payment_channel, payment_date: p.payment_date } }
  })
  const audit: AuditLog[] = [
    { id: uid(), user_id: users[1].id, user_name: 'Miracle Ayandiran', action: 'Created user operator2', module: 'USERS', ip_address: '10.4.1.22', created_at: ago(60 * 30) },
    { id: uid(), user_id: op.id, user_name: 'Kolade Rotimi', action: 'Verified RRR 310007781234', module: 'VERIFICATION', ip_address: '10.4.7.91', created_at: ago(120) },
  ]
  const jobs: QueueJob[] = [
    { id: uid(), queue: 'verification-queue', label: 'Verify RRR 310007781234', state: 'COMPLETED', created_at: ago(120) },
    { id: uid(), queue: 'notification-queue', label: 'Notify supervisors', state: 'COMPLETED', created_at: ago(189) },
  ]
  const notifications: Notification[] = [
  ]
  return { users, payments, verifications, scans: [], redemptions, slips: [], remitaUrlTemplate: DEFAULT_REMITA_URL, audit, jobs, notifications, sessionUserId: null, deviceId: 'DEV-' + uid().slice(0, 4).toUpperCase() }
}

const loadState = (): State => {
  if (typeof window === 'undefined') return seed()
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) {
      const parsed = JSON.parse(raw)
      if (parsed && typeof parsed === 'object') return { ...seed(), ...parsed } as State
    }
  } catch {}
  return seed()
}
/** Redux Toolkit holds the whole application state; engine functions dispatch patches to it. */
const appSlice = createSlice({
  name: 'app',
  initialState: loadState(),
  reducers: { patch: (s, a: PayloadAction<Partial<State>>) => ({ ...s, ...a.payload }) },
})
export const store = configureStore({ reducer: { app: appSlice.reducer }, middleware: (d) => d({ serializableCheck: false, immutableCheck: false }) })
let state: State = store.getState().app
function commit(next: Partial<State>) {
  store.dispatch(appSlice.actions.patch(next))
  state = store.getState().app
  if (typeof window !== 'undefined') try { localStorage.setItem(KEY, JSON.stringify(state)) } catch {}
}
export function useStore(): State {
  return useSelector((r: ReturnType<typeof store.getState>) => r.app)
}
export function resetDemoData() {
  apiLogout()
  commit({ ...seed() })
}

export const currentUser = (s: State = state) => s.users.find((u) => u.id === s.sessionUserId) ?? null
export const fullName = (u?: { firstname: string; lastname: string } | null) => (u ? `${u.firstname} ${u.lastname}` : 'Unknown')

// ---- RBAC ----
export type Page = 'dashboard' | 'scan' | 'reports' | 'access' | 'settings'
/** A page opens when the user holds its permission. The Access page is reserved for the Super Admin. */
export const can = (u: User | null, page: Page) => !!u && (page === 'access' ? u.role === 'SUPER_ADMIN' : u.permissions.includes(page))
export const hasPermission = (u: User | null, p: Permission) => !!u && u.permissions.includes(p)
export const canManageUsers = (u: User | null) => hasPermission(u, 'users')
export const isSuperAdmin = (u: User | null) => u?.role === 'SUPER_ADMIN'

// ---- audit / queue helpers ----
function log(action: string, module: string, user = currentUser()) {
  const entry: AuditLog = { id: uid(), user_id: user?.id ?? 'system', user_name: user ? fullName(user) : 'System', action, module, ip_address: user ? ipFor(user) : '10.4.0.1', created_at: now() }
  commit({ audit: [entry, ...state.audit].slice(0, 500) })
}
function enqueue(queue: QueueJob['queue'], label: string, state_: QueueJob['state'] = 'COMPLETED') {
  commit({ jobs: [{ id: uid(), queue, label, state: state_, created_at: now() }, ...state.jobs].slice(0, 100) })
}
export function markNotificationsRead() {
  commit({ notifications: state.notifications.map((n) => ({ ...n, read: true })) })
}

// ---- auth ----
const sameName = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase()
export const USERNAME_RULE = /^[a-z0-9][a-z0-9._-]{2,29}$/i
export function login(username: string, password: string): { ok: boolean; error?: string } {
  const u = state.users.find((x) => sameName(x.username, username))
  if (!u || u.password !== password) return { ok: false, error: 'Invalid username or password.' }
  if (u.status !== 'ACTIVE') return { ok: false, error: 'This account is suspended. Contact an administrator.' }
  commit({ sessionUserId: u.id })
  log('Signed in', 'AUTH', u)
  return { ok: true }
}
/** Used after the backend has already checked the password. */
export function loginTrusted(username: string): { ok: boolean; error?: string } {
  const u = state.users.find((x) => sameName(x.username, username))
  if (!u) return { ok: false, error: 'Signed in on the backend, but this account does not exist in the app.' }
  if (u.status !== 'ACTIVE') return { ok: false, error: 'This account is suspended. Contact an administrator.' }
  commit({ sessionUserId: u.id })
  log('Signed in', 'AUTH', u)
  return { ok: true }
}
export function logout() {
  apiLogout()
  log('Signed out', 'AUTH')
  commit({ sessionUserId: null })
}
export function changePassword(oldPw: string, newPw: string): { ok: boolean; error?: string } {
  const u = currentUser()
  if (!u) return { ok: false, error: 'Not signed in.' }
  if (u.password !== oldPw) return { ok: false, error: 'Current password is incorrect.' }
  if (newPw.length < 8) return { ok: false, error: 'New password must be at least 8 characters.' }
  if (newPw === oldPw) return { ok: false, error: 'Choose a password that is different from the current one.' }
  commit({ users: state.users.map((x) => (x.id === u.id ? { ...x, password: newPw, must_change_password: false, updated_at: now() } : x)) })
  log('Changed password', 'AUTH')
  return { ok: true }
}
/** Updates the browser's cached profile after the linked backend accepted the password change. */
export function syncPasswordAfterBackendChange(newPw: string) {
  const u = currentUser()
  if (!u) return
  commit({ users: state.users.map((x) => (x.id === u.id ? { ...x, password: newPw, must_change_password: false, updated_at: now() } : x)) })
  log('Changed password', 'AUTH')
}
export function requestPasswordReset(username: string) {
  const u = state.users.find((x) => sameName(x.username, username))
  log('Password reset requested for ' + username.trim(), 'AUTH', null)
  enqueue('notification-queue', 'Password reset email to ' + (u?.email ?? username.trim()))
}

// ---- users ----
export function createUser(d: Pick<User, 'firstname' | 'lastname' | 'username' | 'email' | 'role'>, password: string): { ok: boolean; error?: string } {
  const me = currentUser()
  if (!hasPermission(me, 'users')) return { ok: false, error: 'You do not have permission to add users.' }
  if (me!.role !== 'SUPER_ADMIN' && (d.role === 'SUPER_ADMIN' || d.role === 'ADMIN')) return { ok: false, error: 'Only the Super Admin can create privileged roles.' }
  if (!d.firstname.trim() || !d.lastname.trim() || !d.email.trim() || !d.username.trim()) return { ok: false, error: 'Name, username and email are required.' }
  if (!USERNAME_RULE.test(d.username.trim())) return { ok: false, error: 'Username must be 3 to 30 letters, numbers, dots, dashes or underscores.' }
  if (state.users.some((u) => sameName(u.username, d.username))) return { ok: false, error: 'This username is already taken.' }
  if (state.users.some((u) => sameName(u.email, d.email))) return { ok: false, error: 'A user with this email already exists.' }
  const u: User = {
    id: uid(),
    firstname: d.firstname.trim(),
    lastname: d.lastname.trim(),
    username: d.username.trim(),
    email: d.email.trim(),
    role: d.role,
    password,
    permissions: ROLE_DEFAULTS[d.role],
    must_change_password: true,
    status: 'ACTIVE',
    created_at: now(),
    updated_at: now(),
  }
  commit({ users: [...state.users, u] })
  log(`Created user ${u.username} (${d.role})`, 'USERS')
  return { ok: true }
}
/** Suspend or reactivate. Nobody can suspend their own account. */
export function setUserStatus(id: string, status: User['status']) {
  const me = currentUser(); const t = state.users.find((u) => u.id === id)
  if (!t || !me || !hasPermission(me, 'users') || id === me.id) return
  if (me.role !== 'SUPER_ADMIN' && (t.role === 'SUPER_ADMIN' || t.role === 'ADMIN')) return
  commit({ users: state.users.map((u) => (u.id === id ? { ...u, status, updated_at: now() } : u)) })
  log(`Set ${t.username} to ${status}`, 'USERS')
}
/**
 * Only the Super Admin may edit account details (name, username and email), for any user including themselves.
 * Every other user is read-only once their account exists.
 */
export function editUserDetails(id: string, d: Pick<User, 'firstname' | 'lastname' | 'username' | 'email'>): { ok: boolean; error?: string } {
  const me = currentUser()
  if (me?.role !== 'SUPER_ADMIN') return { ok: false, error: 'Only the Super Admin can edit user details.' }
  const t = state.users.find((u) => u.id === id)
  if (!t) return { ok: false, error: 'User not found.' }
  if (!d.firstname.trim() || !d.lastname.trim() || !d.email.trim() || !d.username.trim()) return { ok: false, error: 'Name, username and email are required.' }
  if (!USERNAME_RULE.test(d.username.trim())) return { ok: false, error: 'Username must be 3 to 30 letters, numbers, dots, dashes or underscores.' }
  if (state.users.some((u) => u.id !== id && sameName(u.username, d.username))) return { ok: false, error: 'Another user already has this username.' }
  if (state.users.some((u) => u.id !== id && sameName(u.email, d.email))) return { ok: false, error: 'Another user already has this email.' }
  commit({ users: state.users.map((u) => (u.id === id ? { ...u, firstname: d.firstname.trim(), lastname: d.lastname.trim(), username: d.username.trim(), email: d.email.trim(), updated_at: now() } : u)) })
  log(`Edited details of ${t.username}`, 'USERS')
  return { ok: true }
}
/** Super Admin only: set a user's role (resets permissions to that role's defaults) and/or custom permissions. */
export function setRoleAndPermissions(id: string, role: Role, permissions: Permission[]): { ok: boolean; error?: string } {
  const me = currentUser()
  if (me?.role !== 'SUPER_ADMIN') return { ok: false, error: 'Only the Super Admin can change roles and permissions.' }
  const t = state.users.find((u) => u.id === id)
  if (!t) return { ok: false, error: 'User not found.' }
  if (id === me.id && (role !== 'SUPER_ADMIN' || !['settings', 'users'].every((p) => permissions.includes(p as Permission)))) return { ok: false, error: 'You cannot reduce your own access.' }
  commit({ users: state.users.map((u) => (u.id === id ? { ...u, role, permissions, updated_at: now() } : u)) })
  log(`Set ${t.username} to ${role} with permissions: ${permissions.join(', ') || 'none'}`, 'USERS')
  return { ok: true }
}

// ---- issued receipts ----
const serialChars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const newSerial = () => 'RV-' + new Date().getFullYear() + '-' + Array.from({ length: 6 }, () => serialChars[Math.floor(Math.random() * serialChars.length)]).join('')
/** Address encoded in the QR code on an issued receipt. Opens the public check page. */
export const slipUrl = (serial: string) => `${typeof window !== 'undefined' ? window.location.origin : ''}${process.env.NEXT_PUBLIC_BASE_PATH ?? ''}/check?s=${encodeURIComponent(serial)}`
export const findSlip = (serial: string) => state.slips.find((x) => x.serial.toUpperCase() === serial.trim().toUpperCase()) ?? null
/** After a successful verification, the operator issues the payer an institution receipt. One per RRR; asking again reprints it. */
export function issueReceipt(rrr: string): { ok: true; slip: IssuedReceipt; reissued: boolean } | { ok: false; error: string } {
  const me = currentUser()
  if (!hasPermission(me, 'scan')) return { ok: false, error: 'You do not have permission to issue receipts.' }
  const p = lookupRemita(rrr)
  if (!p) return { ok: false, error: 'This RRR is not in the payment records, so a receipt cannot be issued.' }
  if (p.status !== 'SUCCESSFUL') return { ok: false, error: 'Payment is not completed, so no receipt can be issued.' }
  const existing = state.slips.find((x) => x.rrr === rrr && x.status === 'VALID')
  if (existing) {
    const slip = { ...existing, reprints: existing.reprints + 1 }
    commit({ slips: state.slips.map((x) => (x.id === existing.id ? slip : x)) })
    apiSend('/receipts', { rrr, deviceId: state.deviceId })
    log(`Reprinted receipt ${slip.serial} for RRR ${rrr}`, 'RECEIPTS')
    return { ok: true, slip, reissued: true }
  }
  const slip: IssuedReceipt = {
    id: uid(), serial: newSerial(), rrr, payer_name: p.payer_name, payer_email: p.payer_email, biller: p.biller, service_type: p.service_type,
    amount: p.amount, payment_channel: p.payment_channel, payment_date: p.payment_date, issued_at: now(),
    issued_by: { user_id: me!.id, name: fullName(me), role: me!.role }, device_id: state.deviceId, reprints: 0, status: 'VALID',
  }
  commit({ slips: [slip, ...state.slips] })
  apiSend('/receipts', { rrr, deviceId: state.deviceId })
  log(`Issued receipt ${slip.serial} for RRR ${rrr}`, 'RECEIPTS')
  return { ok: true, slip, reissued: false }
}

// ---- Remita client (simulated) ----
export const isValidRRRFormat = (rrr: string) => /^\d{12}$/.test(rrr)
export const lookupRemita = (rrr: string) => state.payments.find((p) => p.rrr === rrr) ?? null

export interface VerifyOutcome {
  request: VerificationRequest
  payment: Payment | null
  reasons: string[]
  /** Account that used up this receipt (the current account if this scan consumed it). */
  redemption: Redemption | null
  firstUse: boolean
  docType: DocType
}

/** Looks the RRR up and returns the Remita record. */
export function verifyRRR(rrr: string, method: VerificationRequest['method'], remote?: { result: VerifyResult; payment: Payment | null }): VerifyOutcome | { error: string } {
  const u = currentUser()
  if (!u) return { error: 'Not signed in.' }
  rrr = rrr.replace(/\D/g, '')
  if (!isValidRRRFormat(rrr)) return { error: 'An RRR must be exactly 12 digits.' }
  enqueue('verification-queue', 'Verify RRR ' + rrr)
  const localPayment = lookupRemita(rrr)
  const incoming = remote ? remote.payment : localPayment
  const payment = incoming && localPayment ? { ...localPayment, ...incoming } : incoming
  const used = state.redemptions.find((r) => r.rrr === rrr) ?? null
  const reasons: string[] = []
  let result: VerifyResult = remote?.result ?? 'VALID'
  if (!remote && !payment) {
    // Live Remita lookup is not connected here, so an unknown RRR is simply not in local records.
    result = 'UNCONFIRMED'
    reasons.push('This RRR is not in this system\'s payment records. Check the receipt on Remita.')
  } else if (!remote && payment && payment.status !== 'SUCCESSFUL') {
    result = 'NOT_PAID'
    reasons.push(`Remita reports payment status ${payment.status}.`)
  } else if (remote) {
    if (result === 'UNCONFIRMED' && !payment) {
      reasons.push('This RRR is not in this system\'s payment records. Check the receipt on Remita.')
    } else if (result === 'UNCONFIRMED' && payment) {
      reasons.push('Live Remita status check was unavailable; showing the cached payment record.')
    } else if (result === 'NOT_PAID' && payment) {
      reasons.push(`Remita reports payment status ${payment.status}.`)
    }
  }
  const request: VerificationRequest = { id: uid(), rrr, operator_id: u.id, device_id: state.deviceId, result, verification_time: now(), method }
  const patch: Partial<State> = { verifications: [request, ...state.verifications] }
  if (!remote) apiSend('/verify', { rrr, deviceId: state.deviceId })
  let redemption: Redemption | null = used
  if (result === 'VALID' || result === 'UNCONFIRMED') {
    if (payment) {
      const exists = state.payments.some((p) => p.rrr === rrr)
      patch.payments = exists
        ? state.payments.map((p) => (p.rrr === rrr ? { ...p, ...payment, verified: true } : p))
        : [{ ...payment, verified: true }, ...state.payments]
    }
    // Keep the first-use account snapshot; later checks must not create extra redemptions.
    if (!used) {
      redemption = { id: uid(), rrr, payment_id: payment?.id ?? null, redeemed_at: request.verification_time, scan_id: null, method,
        account: { user_id: u.id, name: fullName(u), username: u.username, email: u.email, role: u.role, status: u.status, device_id: state.deviceId, ip_address: ipFor(u) },
        payment: payment ? { payer_name: payment.payer_name, amount: payment.amount, payment_channel: payment.payment_channel, payment_date: payment.payment_date } : null }
      patch.redemptions = [redemption, ...state.redemptions]
    }
  }
  commit(patch)
  log(`Verified RRR ${rrr} → ${result}`, 'VERIFICATION')
  if (redemption && !used) log(`Receipt ${rrr} used up by ${redemption.account.username}`, 'USAGE')
  return { request, payment, reasons, redemption, firstUse: !used && !!redemption, docType: payment ? (payment.status === 'SUCCESSFUL' || payment.status === 'REFUNDED' ? 'RECEIPT' : 'INVOICE') : 'UNKNOWN' }
}

export interface ScanInput { raw: string; rrr: string; amount?: number; url?: string; docType?: DocType; source: ScanRecord['source']; fileName?: string; queued?: boolean }

/** Every scan (external scanner or uploaded receipt) is stored permanently, readable or not. */
export function recordScan(i: ScanInput): ScanRecord | null {
  const u = currentUser()
  if (!u) return null
  const rrr = i.rrr || null
  const scan_count = rrr ? state.scans.filter((x) => x.rrr === rrr).length + 1 : 1
  const rec: ScanRecord = { id: uid(), raw: i.raw, rrr, source: i.source, file_name: i.fileName, operator_id: u.id, device_id: state.deviceId, scanned_at: now(), result: rrr ? (i.queued ? 'QUEUED' : 'UNVERIFIED') : i.url ? 'UNVERIFIED' : 'UNREADABLE', scan_count, url: i.url ?? null, doc_type: i.docType ?? 'UNKNOWN' }
  commit({ scans: [rec, ...state.scans].slice(0, 5000) })
  apiSend('/scans', { raw: i.raw, rrr: rrr ?? undefined, url: i.url || undefined, source: i.source, deviceId: state.deviceId })
  log(`Scanned ${i.docType && i.docType !== 'UNKNOWN' ? i.docType.toLowerCase() + ' ' : ''}${rrr ? 'RRR ' + rrr : i.url ? 'link ' + i.url.slice(0, 60) : 'unreadable code'} via ${i.source.toLowerCase()}${scan_count > 1 ? ` (scan #${scan_count})` : ''}`, 'SCAN')
  return rec
}
export function setScanResult(id: string, result: ScanRecord['result'], docType?: DocType, rrr?: string) {
  const existing = state.scans.find((x) => x.id === id)
  const resolvedRrr = rrr ?? existing?.rrr ?? null
  const updatedCount = resolvedRrr && existing && existing.rrr !== resolvedRrr
    ? state.scans.filter((x) => x.rrr === resolvedRrr && x.id !== id).length + 1
    : existing?.scan_count
  commit({
    scans: state.scans.map((x) => (x.id === id ? { ...x, result, rrr: resolvedRrr, doc_type: docType ?? x.doc_type, scan_count: updatedCount ?? x.scan_count } : x)),
  })
  // link the redemption that this scan caused back to the scan record
  if (resolvedRrr) commit({ redemptions: state.redemptions.map((r) => (r.rrr === resolvedRrr && !r.scan_id && (result === 'VALID' || result === 'UNCONFIRMED') ? { ...r, scan_id: id } : r)) })
}

// ---- webhooks ----
export function processWebhook(kind: 'payment' | 'refund', rrr: string, amount: number, payer: string): { ok: boolean; message: string } {
  const path = `POST /webhooks/remita/${kind}`
  if (!isValidRRRFormat(rrr) || !(amount > 0)) {
    enqueue('webhook-queue', `${path} rejected: invalid payload`, 'FAILED')
    return { ok: false, message: 'Validation failed: RRR must be 12 digits and amount positive.' }
  }
  enqueue('webhook-queue', `${path} ${rrr}`)
  const existing = lookupRemita(rrr)
  if (kind === 'payment') {
    if (existing) commit({ payments: state.payments.map((p) => (p.id === existing.id ? { ...p, status: 'SUCCESSFUL', amount, payment_date: now() } : p)) })
    else commit({ payments: [{ id: uid(), rrr, amount, payer_name: payer || 'Unknown payer', payment_channel: 'Webhook', status: 'SUCCESSFUL', payment_date: now(), verified: false, payer_email: '', payer_phone: '', biller: 'REMITA BILLER', service_type: 'PAYMENT RECEIVED VIA WEBHOOK', payment_reference: rrr, charge: 0, vat: 0, card_pan: '', auth_ref: '', card_scheme: '', biller_info: [], invoice_date: now() }, ...state.payments] })
  } else {
    if (!existing) return { ok: false, message: 'Refund event ignored: RRR not found.' }
    commit({ payments: state.payments.map((p) => (p.id === existing.id ? { ...p, status: 'REFUNDED' } : p)) })
  }
  log(`Webhook ${kind} processed for RRR ${rrr}`, 'WEBHOOK')
  return { ok: true, message: `Event received, queued, processed. Payment record ${kind === 'payment' ? 'updated' : 'marked refunded'}.` }
}

// ---- OCR field extraction ----
export function extractReceiptFields(text: string) {
  // Most reliable first: rrr=<digits> in a link, then 2802-8027-7080 as printed, then 12 plain digits.
  const m =
    text.match(/rrr[=:\s#]*(\d{4})[-\s–]?(\d{4})[-\s–]?(\d{4})(?!\d)/i) ??
    text.match(/(?<!\d)(\d{4})([-– ])(\d{4})\2(\d{4})(?!\d)/) ??
    text.match(/(?<!\d)(\d{4})(\d{4})(\d{4})(?!\d)/)
  const rrr = m ? (m.length >= 5 ? m[1] + m[3] + m[4] : m[1] + m[2] + m[3]) : undefined
  const amt = text.match(/(?:NGN|₦)\s?([\d,]+(?:\.\d{2})?)/i) ?? text.match(/amount[^\d]{0,12}([\d,]+(?:\.\d{2})?)/i)
  return { rrr, amount: amt ? parseFloat(amt[1].replace(/,/g, '')) : undefined }
}

export const naira = (n: number) => '₦' + n.toLocaleString('en-NG', { minimumFractionDigits: 0, maximumFractionDigits: 2 })
export const fmtDate = (iso: string) => new Date(iso).toLocaleString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })

// ---- QR payload parsing / Remita links ----
const REMITA_HOSTS = ['remita.net', 'remita.com', 'remitademo.net']
export function isRemitaUrl(url: string) {
  try {
    const u = new URL(url)
    return (u.protocol === 'https:' || u.protocol === 'http:') && REMITA_HOSTS.some((h) => u.hostname === h || u.hostname.endsWith('.' + h))
  } catch { return false }
}
/** Genuine receipts print http:// links; open them over https. */
export const secureUrl = (url: string) => url.replace(/^http:\/\//i, 'https://')
/** Address of the official Remita receipt PDF (opens in its own tab; Remita blocks framing it). */
export const remitaPdfUrl = (rrr: string) => `https://login.remita.net/remita/rrr/${encodeURIComponent(rrr)}/1/viewFileDetails.pdf`
export const remitaUrlFor = (rrr: string) => state.remitaUrlTemplate.replace('{rrr}', rrr)
export function setRemitaUrlTemplate(t: string): { ok: boolean; error?: string } {
  if (!t.includes('{rrr}') || !/^https:/i.test(t) || !isRemitaUrl(t.replace('{rrr}', '000000000000'))) return { ok: false, error: 'Use an https Remita address (remita.net / remita.com) containing {rrr}.' }
  commit({ remitaUrlTemplate: t })
  log('Updated Remita page URL template', 'SETTINGS')
  return { ok: true }
}
/** Understands any Remita QR content: receipt or invoice links, plain RRRs, free text. */
export function parseScanPayload(text: string) {
  const url = (text.match(/https?:\/\/[^\s"'<>]+/i)?.[0] ?? '').replace(/[.,);]+$/, '')
  const f = extractReceiptFields(text)
  let urlRrr = ''
  if (url) {
    try {
      const parsed = new URL(url)
      for (const key of ['rrr', 'RRR', 'retrievalReference']) {
        const value = parsed.searchParams.get(key)
        if (value && /^\d{12}$/.test(value.replace(/\D/g, ''))) { urlRrr = value.replace(/\D/g, ''); break }
      }
    } catch {}
  }
  // Receipt vs invoice is decided from the payment status after lookup: a paid receipt's QR still links to invoice.spa.
  return { rrr: urlRrr || f.rrr || '', amount: f.amount, url, docType: 'UNKNOWN' as DocType }
}
