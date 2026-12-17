'use client'

import { useState } from 'react'
import { PERMISSIONS, useStore, currentUser, canManageUsers, hasPermission, isSuperAdmin, changePassword, syncPasswordAfterBackendChange, createUser, setUserStatus, editUserDetails, processWebhook, setRemitaUrlTemplate, resetDemoData, ROLES, fullName, fmtDate, type Role, type User } from '@/lib/engine'
import { apiChangePassword, apiEnabled } from '@/lib/api'
import { Btn, Card, Field, Input, PasswordInput, PageHeader, Select, Table, Td, Badge, resultTone } from '@/components/common'

export default function Settings() {
  const s = useStore()
  const me = currentUser(s)!
  const admin = canManageUsers(me)
  const integ = hasPermission(me, 'integrations')
  const [tab, setTab] = useState<'profile' | 'users' | 'integrations'>('profile')
  const tabs = [['profile', 'Profile & security'], ...(admin ? [['users', 'Users']] : []), ...(integ ? [['integrations', 'Webhooks & queues']] : [])] as [typeof tab, string][]
  return (
    <>
      <PageHeader title="Settings" sub="Account security, user administration and integrations." />
      <div className="mb-4 flex gap-1 border-b border-line">
        {tabs.map(([id, l]) => <button key={id} onClick={() => setTab(id)} className={`-mb-px border-b-2 px-4 py-2 text-sm ${tab === id ? 'border-brand font-medium text-brand' : 'border-transparent text-ink/60'}`}>{l}</button>)}
      </div>
      {tab === 'profile' && <Profile />}
      {tab === 'users' && admin && <Users />}
      {tab === 'integrations' && integ && <Integrations />}
      {me.role === 'SUPER_ADMIN' && tab === 'profile' && (
        <Card className="mt-4 flex items-center justify-between p-5"><div><p className="font-medium">Reset demo data</p><p className="text-sm text-ink/60">Restore seed users, payments and records.</p></div><Btn variant="danger" onClick={() => { if (confirm('Reset all data and sign out?')) resetDemoData() }}>Reset</Btn></Card>
      )}
    </>
  )
}

function Profile() {
  const me = currentUser(useStore())!
  const [o, setO] = useState(''); const [n, setN] = useState(''); const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null)
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card className="p-5">
        <h2 className="mb-3 font-medium">Account</h2>
        <dl className="space-y-2 text-sm"><div className="flex justify-between"><dt className="text-ink/60">Name</dt><dd>{fullName(me)}</dd></div><div className="flex justify-between"><dt className="text-ink/60">Username</dt><dd className="font-mono">{me.username}</dd></div><div className="flex justify-between"><dt className="text-ink/60">Email</dt><dd>{me.email}</dd></div><div className="flex justify-between"><dt className="text-ink/60">Role</dt><dd><Badge tone="blue">{me.role}</Badge></dd></div></dl>
        <div className="mt-4 border-t border-line pt-3">
          <p className="mb-2 text-xs font-medium uppercase tracking-wider text-ink/50">Your access</p>
          <div className="flex flex-wrap gap-1.5">{PERMISSIONS.map((p) => <span key={p.id} title={p.hint} className={`rounded-full px-2.5 py-1 text-xs ${me.permissions.includes(p.id) ? 'bg-emerald-100 text-emerald-800' : 'bg-stone-100 text-stone-400 line-through'}`}>{p.label}</span>)}</div>
        </div>
        {!isSuperAdmin(me) && <p className="mt-3 text-xs text-ink/50">Account details cannot be changed after the account is created. Ask the Super Admin if something is wrong.</p>}
      </Card>
      <Card className="p-5">
        <h2 className="mb-3 font-medium">Change password</h2>
        <form className="space-y-3" onSubmit={async (e) => {
          e.preventDefault()
          if (apiEnabled) {
            const r = await apiChangePassword(o, n)
            if (r.ok) syncPasswordAfterBackendChange(n)
            setMsg({ ok: r.ok, t: r.ok ? 'Password updated.' : r.error! })
            if (r.ok) { setO(''); setN('') }
            return
          }
          const r = changePassword(o, n)
          setMsg({ ok: r.ok, t: r.ok ? 'Password updated.' : r.error! })
          if (r.ok) { setO(''); setN('') }
        }}>
          <Field label="Current password"><PasswordInput required value={o} onChange={(e) => setO(e.target.value)} /></Field>
          <Field label="New password"><PasswordInput required minLength={apiEnabled ? 10 : 8} value={n} onChange={(e) => setN(e.target.value)} /></Field>
          {msg && <p className={`text-sm ${msg.ok ? 'text-emerald-700' : 'text-red-700'}`}>{msg.t}</p>}
          <Btn type="submit">Update password</Btn>
        </form>
      </Card>
    </div>
  )
}

function Users() {
  const s = useStore()
  const me = currentUser(s)!
  const sa = isSuperAdmin(me)
  const [f, setF] = useState({ firstname: '', lastname: '', username: '', email: '', role: 'OPERATOR' as Role, pw: '' })
  const [err, setErr] = useState('')
  const [editing, setEditing] = useState<string | null>(null)
  // Only a super admin may create privileged roles.
  const assignable = ROLES.filter((r) => sa || (r !== 'SUPER_ADMIN' && r !== 'ADMIN'))
  return (
    <div className="grid gap-4 xl:grid-cols-[1fr_340px]">
      <Card>
        <Table head={['Name', 'Username', 'Email', 'Role', 'Status', '']}>
          {s.users.map((u) => {
            const locked = u.id === me.id || (!sa && (u.role === 'SUPER_ADMIN' || u.role === 'ADMIN'))
            return editing === u.id ? (
              <tr key={u.id}><td colSpan={6} className="p-3"><EditDetails u={u} onDone={() => setEditing(null)} /></td></tr>
            ) : (
              <tr key={u.id}><Td>{fullName(u)}{u.id === me.id && <span className="ml-1 text-xs text-ink/40">(you)</span>}</Td><Td mono>{u.username}</Td><Td className="text-ink/70">{u.email}</Td>
                <Td><Badge tone="blue">{u.role}</Badge></Td>
                <Td><Badge tone={resultTone(u.status)}>{u.status}</Badge></Td>
                <Td className="whitespace-nowrap">
                  {sa && <Btn variant="ghost" className="mr-1 !px-2 !py-1 text-xs" onClick={() => setEditing(u.id)}>Edit details</Btn>}
                  <Btn variant="ghost" disabled={locked} className="!px-2 !py-1 text-xs" onClick={() => setUserStatus(u.id, u.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE')}>{u.status === 'ACTIVE' ? 'Suspend' : 'Activate'}</Btn>
                </Td></tr>
            )
          })}
        </Table>
        {!sa && <p className="border-t border-line p-4 text-xs text-ink/50">Only the Super Admin can edit user details, roles and permissions.</p>}
      </Card>
      <Card className="h-fit p-5">
        <h2 className="mb-3 font-medium">Add user</h2>
        <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); if (f.pw.length < 8) return setErr('Password must be at least 8 characters.'); const r = createUser({ firstname: f.firstname, lastname: f.lastname, username: f.username, email: f.email, role: f.role }, f.pw); if (r.ok) { setErr(''); setF({ ...f, firstname: '', lastname: '', username: '', email: '', pw: '' }) } else setErr(r.error!) }}>
          <div className="grid grid-cols-2 gap-2"><Field label="First name"><Input required value={f.firstname} onChange={(e) => setF({ ...f, firstname: e.target.value })} /></Field><Field label="Last name"><Input required value={f.lastname} onChange={(e) => setF({ ...f, lastname: e.target.value })} /></Field></div>
          <Field label="Username (used to sign in)"><Input required autoCapitalize="none" spellCheck={false} value={f.username} onChange={(e) => setF({ ...f, username: e.target.value })} /></Field>
          <Field label="Email"><Input type="email" required value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></Field>
          <Field label="Role"><Select value={f.role} onChange={(e) => setF({ ...f, role: e.target.value as Role })}>{assignable.map((r) => <option key={r}>{r}</option>)}</Select></Field>
          <Field label="Temporary password"><PasswordInput required value={f.pw} onChange={(e) => setF({ ...f, pw: e.target.value })} /></Field>
          {err && <p className="text-sm text-red-700">{err}</p>}
          <Btn type="submit" className="w-full">Create user</Btn>
        </form>
      </Card>
    </div>
  )
}

/** Super Admin only: name, username and email of any account, including their own. */
function EditDetails({ u, onDone }: { u: User; onDone: () => void }) {
  const [d, setD] = useState({ firstname: u.firstname, lastname: u.lastname, username: u.username, email: u.email })
  const [err, setErr] = useState('')
  return (
    <form className="grid gap-2 sm:grid-cols-[1fr_1fr_1fr_1.4fr_auto] sm:items-end" onSubmit={(e) => { e.preventDefault(); const r = editUserDetails(u.id, d); if (r.ok) onDone(); else setErr(r.error!) }}>
      <Field label="First name"><Input required value={d.firstname} onChange={(e) => setD({ ...d, firstname: e.target.value })} /></Field>
      <Field label="Last name"><Input required value={d.lastname} onChange={(e) => setD({ ...d, lastname: e.target.value })} /></Field>
      <Field label="Username (sign-in)"><Input required autoCapitalize="none" spellCheck={false} value={d.username} onChange={(e) => setD({ ...d, username: e.target.value })} /></Field>
      <Field label="Email"><Input type="email" required value={d.email} onChange={(e) => setD({ ...d, email: e.target.value })} /></Field>
      <div className="flex gap-2"><Btn type="submit">Save</Btn><Btn type="button" variant="ghost" onClick={onDone}>Cancel</Btn></div>
      {err && <p className="text-sm text-red-700 sm:col-span-5">{err}</p>}
    </form>
  )
}

function Integrations() {
  const s = useStore()
  const [kind, setKind] = useState<'payment' | 'refund'>('payment')
  const [rrr, setRrr] = useState(''); const [amt, setAmt] = useState('50000'); const [payer, setPayer] = useState('')
  const [res, setRes] = useState<{ ok: boolean; message: string } | null>(null)
  const [tpl, setTpl] = useState(s.remitaUrlTemplate); const [tplMsg, setTplMsg] = useState('')
  return (
    <div className="grid gap-4 lg:grid-cols-[360px_1fr]">
      <Card className="h-fit p-5">
        <h2 className="font-medium">Webhook simulator</h2>
        <p className="mb-3 text-xs text-ink/50">Local demo only. This simulator updates browser demo data; it does not call the backend webhook.</p>
        <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); const n = Number(amt); setRes(processWebhook(kind, rrr.trim(), Number.isFinite(n) ? n : 0, payer)) }}>
          <Field label="Endpoint"><Select value={kind} onChange={(e) => setKind(e.target.value as 'payment' | 'refund')}><option value="payment">POST /webhooks/remita/payment</option><option value="refund">POST /webhooks/remita/refund</option></Select></Field>
          <Field label="RRR"><Input className="font-mono" value={rrr} onChange={(e) => setRrr(e.target.value)} placeholder="12 digits" /></Field>
          <Field label="Amount"><Input value={amt} onChange={(e) => setAmt(e.target.value)} /></Field>
          {kind === 'payment' && <Field label="Payer name"><Input value={payer} onChange={(e) => setPayer(e.target.value)} /></Field>}
          {res && <p className={`text-sm ${res.ok ? 'text-emerald-700' : 'text-red-700'}`}>{res.message}</p>}
          <Btn type="submit" className="w-full">Send event</Btn>
        </form>
      </Card>
      <Card className="h-fit p-5 lg:col-start-1">
        <h2 className="font-medium">Remita page address</h2>
        <p className="mb-3 text-xs text-ink/50">Used for the QR code on each receipt and for the link shown when a receipt is not in local records.</p>
        <form className="space-y-2" onSubmit={(e) => { e.preventDefault(); const r = setRemitaUrlTemplate(tpl); setTplMsg(r.ok ? 'Saved.' : r.error!) }}>
          <Input className="font-mono text-xs" value={tpl} onChange={(e) => setTpl(e.target.value)} />
          {tplMsg && <p className="text-sm text-ink/70">{tplMsg}</p>}
          <Btn type="submit" variant="ghost">Save address</Btn>
        </form>
      </Card>
      <Card className="lg:col-start-2 lg:row-start-1 lg:row-span-2">
        <h2 className="p-5 pb-0 font-medium">Demo queue activity</h2>
        <Table head={['Queue', 'Job', 'State', 'Time']}>
          {s.jobs.slice(0, 12).map((j) => <tr key={j.id}><Td mono>{j.queue}</Td><Td>{j.label}</Td><Td><Badge tone={resultTone(j.state)}>{j.state}</Badge></Td><Td className="text-ink/60">{fmtDate(j.created_at)}</Td></tr>)}
        </Table>
      </Card>
    </div>
  )
}
