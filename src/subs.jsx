import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { supabase } from './supabase'

import Pay from './pay'
const date = d => new Date(d).toLocaleDateString('en-IN')
export default function Subs() {
  const { id } = useParams()
  const [d, setD] = useState(), [msg, setMsg] = useState('')
  async function load() {
    const q = t => supabase.from(t).select('*').eq('restaurant_id', id)
    const count = t => supabase.from(t).select('id', { count: 'exact', head: true }).eq('restaurant_id', id)
    const admin = (await supabase.rpc('is_super_admin')).data
    const [s, p, o, m] = await Promise.all([q('subscriptions'), q('payments'), count('orders'), count('menu_items')])
    setD({ admin, subs: s.data || [], pays: p.data || [], orders: o.count, items: m.count })
  }
  useEffect(() => { load() }, [id])
  if (!d) return <p className="ticket">Loading…</p>
  const life = d.subs.some(s => s.plan === 'lifetime')
  const until = Math.max(0, ...d.subs.map(s => Date.parse(s.expires_at) || 0))
  const active = life || until > Date.now()
  async function submit(e) {
    e.preventDefault(); const form = e.target, v = Object.fromEntries(new FormData(form))
    const { data, error } = d.admin
      ? await supabase.rpc('generate_code', { p_rid: id, p_plan: v.plan, p_amount: v.amount, p_ref: v.ref })
      : await supabase.rpc('activate', { p_rid: id, p_code: v.code })
    if (error) return setMsg(error.message)
    form.reset(); setMsg(d.admin ? `Code (shown once, valid 7 days): ${data}` : 'Subscription activated'); load()
  }
  return <main className="p-4"><div className="ticket">
    <h1 className="text-2xl font-extrabold">Subscription</h1>
    <p className="font-bold">{life ? 'Lifetime, never expires' : active ? `Active until ${date(until)}` : 'Expired or not active. Please renew. Your data is safe.'}</p>
    {!active && !d.admin && <p>Plan chunein, platform owner ko payment karein aur mila hua activation code yahan daalein. Plans: monthly ₹299, yearly ₹2999, lifetime ₹4999.</p>}
    <form onSubmit={submit}>
      {d.admin ? <><select className="field" name="plan"><option>trial</option><option>monthly</option><option>yearly</option><option>lifetime</option></select>
        <input className="field" name="amount" type="number" min="0" step="0.01" placeholder="Amount received ₹" required />
        <input className="field" name="ref" placeholder="UPI / payment reference" /></>
        : <input className="field" name="code" placeholder="Activation code" required />}
      <button className="btn">{d.admin ? 'Payment verified: generate code' : 'Activate'}</button></form>
    <p role="status" className="mt-3 break-all">{msg}</p>
    <Pay rid={id} admin={d.admin} onChange={load} />
    {d.subs.map(s => <p key={s.id}>{s.plan}: {date(s.starts_at)} to {s.expires_at ? date(s.expires_at) : 'no expiry'}</p>)}
    {d.admin && <><p className="mt-3">Usage: {d.orders} orders, {d.items} menu items</p><b>Payments</b>
      {d.pays.map(p => <p key={p.id}>{date(p.paid_at)}: ₹{p.amount} {p.reference}</p>)}</>}
  </div></main>
}
