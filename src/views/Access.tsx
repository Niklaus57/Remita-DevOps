'use client'

import { useState } from 'react'
import { useStore, currentUser, setRoleAndPermissions, ROLES, ROLE_DEFAULTS, PERMISSIONS, fullName, type Role, type Permission, type User } from '@/lib/engine'
import { Btn, Card, PageHeader, Select, Badge } from '@/components/common'

/** Super Admin only: pick one account, then define that person's role and exactly which permissions they hold. */
export default function Access() {
  const s = useStore()
  const me = currentUser(s)!
  const [selected, setSelected] = useState(me.id)
  const chosen = s.users.find((u) => u.id === selected) ?? me
  return (
    <>
      <PageHeader title="Roles & permissions" sub="Select an account, then set that person's role and tick or untick their individual permissions. Changes apply the next time the user opens a page." />
      <div className="space-y-4">
        <Card className="p-4">
          <label className="block text-sm">
            <span className="mb-1 block font-medium text-ink/70">Account</span>
            <Select aria-label="Account" value={chosen.id} onChange={(e) => setSelected(e.target.value)} className="max-w-md">
              {s.users.map((u) => <option key={u.id} value={u.id}>{fullName(u)} (@{u.username})</option>)}
            </Select>
          </label>
        </Card>
        <UserAccess key={chosen.id} u={chosen} />
      </div>
    </>
  )
}

function UserAccess({ u }: { u: User }) {
  const me = currentUser(useStore())!
  const self = u.id === me.id
  const [role, setRole] = useState<Role>(u.role)
  const [perms, setPerms] = useState<Permission[]>(u.permissions)
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null)
  const dirty = role !== u.role || perms.length !== u.permissions.length || perms.some((p) => !u.permissions.includes(p))
  const toggle = (p: Permission) => { setMsg(null); setPerms(perms.includes(p) ? perms.filter((x) => x !== p) : [...perms, p]) }
  const save = () => { const r = setRoleAndPermissions(u.id, role, perms); setMsg({ ok: r.ok, t: r.ok ? 'Saved.' : r.error! }) }
  return (
    <Card className="p-5">
      <div className="flex flex-wrap items-center gap-3">
        <div className="min-w-0 flex-1">
          <p className="font-medium">{fullName(u)}{self && <span className="ml-1 text-xs text-ink/40">(you)</span>}</p>
          <p className="truncate text-sm text-ink/60">@{u.username} · {u.email}</p>
        </div>
        <Badge tone={u.status === 'ACTIVE' ? 'green' : 'red'}>{u.status}</Badge>
        <label className="text-sm"><span className="sr-only">Role</span>
          <Select aria-label={`Role for ${fullName(u)}`} disabled={self} value={role} onChange={(e) => { const r = e.target.value as Role; setRole(r); setPerms(ROLE_DEFAULTS[r]); setMsg(null) }} className="!w-44">
            {ROLES.map((r) => <option key={r}>{r}</option>)}
          </Select>
        </label>
      </div>
      <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {PERMISSIONS.map((p) => (
          <label key={p.id} className="flex cursor-pointer items-start gap-2 rounded-lg border border-line p-3 text-sm hover:bg-paper">
            <input type="checkbox" className="mt-0.5 size-4 accent-[#0b4aa8]" checked={perms.includes(p.id)} disabled={self && (p.id === 'settings' || p.id === 'users')} onChange={() => toggle(p.id)} />
            <span><span className="block font-medium">{p.label}</span><span className="text-xs text-ink/50">{p.hint}</span></span>
          </label>
        ))}
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <Btn disabled={!dirty} onClick={save}>Save changes</Btn>
        {dirty && <Btn variant="ghost" onClick={() => { setRole(u.role); setPerms(u.permissions); setMsg(null) }}>Discard</Btn>}
        {!dirty && !msg && <Btn variant="ghost" onClick={() => { setPerms(ROLE_DEFAULTS[role]); setMsg(null) }}>Reset to {role} defaults</Btn>}
        {msg && <p className={`text-sm ${msg.ok ? 'text-emerald-700' : 'text-red-700'}`}>{msg.t}</p>}
        {self && <p className="text-xs text-ink/50">Your own role and core access are locked so you cannot lock yourself out.</p>}
      </div>
    </Card>
  )
}
