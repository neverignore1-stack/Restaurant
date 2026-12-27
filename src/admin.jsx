import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from './supabase'

import Pay from './pay'
export default function Admin() {
  const go = useNavigate()
  const [rows, setRows] = useState([]), [q, setQ] = useState(''), [msg, setMsg] = useState(''), [busy, setBusy] = useState(false)
  const load = async () => {
    const { data, error } = await supabase.from('restaurants').select('*').order('created_at', { ascending: false })
    error ? setMsg(error.message) : setRows(data)
  }
  useEffect(() => { supabase.rpc('is_super_admin').then(({ data }) => data ? load() : go('/login')) }, [])
  async function create(e) {
    e.preventDefault(); const form = e.target
    const v = Object.fromEntries(new FormData(form))
    v.slug = v.slug.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
    const { error } = await supabase.from('restaurants').insert(v)
    if (error) return setMsg(error.message)
    form.reset(); setMsg('Restaurant created'); load()
  }
  async function toggle(r) {
    const { error } = await supabase.from('restaurants').update({ is_enabled: !r.is_enabled }).eq('id', r.id)
    error ? setMsg(error.message) : load()
  }
  async function owner(e, r) {
    e.preventDefault(); setBusy(true)
    const email = new FormData(e.target).get('email')
    const { data, error } = await supabase.functions.invoke('create-owner', { body: { email, restaurant_id: r.id } })
    setBusy(false)
    setMsg(error ? 'Could not create login. Check the email and that create-owner is deployed.' : `Login: ${email}  Password: ${data.password} (shown once)`)
  }
  async function reset(r) {
    if (!confirm(`Reset owner password for ${r.name}?`)) return
    const { data, error } = await supabase.functions.invoke('create-owner', { body: { restaurant_id: r.id, reset: true } })
    setMsg(error ? 'Reset failed' : `Login: ${data.email}  New password: ${data.password} (shown once)`)
  }
  return <main className="p-4"><div className="ticket">
    <h1 className="text-2xl font-extrabold">Super admin</h1>
    <p role="status" className="mt-2 break-all">{msg}</p>
    <h2 className="font-extrabold mt-3">Payment requests</h2><Pay admin />
    <form onSubmit={create}>
      <input className="field" name="name" placeholder="Restaurant name" required />
      <input className="field" name="slug" placeholder="URL name, e.g. royal-cafe" required />
      <input className="field" name="phone" placeholder="Phone" />
      <input className="field" name="address" placeholder="Address" />
      <button className="btn">Create restaurant</button>
    </form>
    <input className="field" placeholder="Search restaurants" value={q} onChange={e => setQ(e.target.value)} />
    {rows.filter(r => (r.name + r.slug).toLowerCase().includes(q.toLowerCase())).map(r => <section key={r.id} className="border-t mt-4 pt-3">
      <a className="underline font-semibold" href={`/r/${r.slug}`}>{r.name}</a>
      <a className="ml-3 underline" href={`/edit/${r.id}`}>Edit</a>
      <a className="ml-3 underline" href={`/subs/${r.id}`}>Subscription</a>
      <button className="ml-3 underline" onClick={() => reset(r)}>Reset password</button>
      <a className="ml-3 underline" href={`/menu/${r.id}`}>Menu & QR</a>
      <button className="ml-3 underline" onClick={() => toggle(r)}>{r.is_enabled ? 'Deactivate' : 'Activate'}</button>
      <form onSubmit={e => owner(e, r)}><input className="field" name="email" type="email" placeholder="Owner email" required />
        <button className="btn" disabled={busy}>Create owner login</button></form>
    </section>)}
    <button className="btn" onClick={async () => { await supabase.auth.signOut(); go('/login') }}>Sign out</button>
  </div></main>
}
