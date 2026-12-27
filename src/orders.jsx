import { useEffect, useRef, useState } from 'react'
import { useParams } from 'react-router-dom'
import { supabase } from './supabase'

const next = { new: 'accepted', accepted: 'preparing', preparing: 'ready', ready: 'served', served: 'completed' }
export default function Orders() {
  const { id } = useParams()
  const [me, setMe] = useState(), [orders, setOrders] = useState([]), [team, setTeam] = useState([]), [sales, setSales] = useState(), [rest, setRest] = useState()
  const [expired, setExpired] = useState(false)
  const [history, setHistory] = useState(false), [q, setQ] = useState(''), [msg, setMsg] = useState('')
  const audio = useRef()
  const boss = ['owner', 'manager', 'counter'].includes(me?.role), lead = ['owner', 'manager'].includes(me?.role)
  async function load() {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return location.assign('/login')
    const [m, o, s, r] = await Promise.all([supabase.from('members').select('*').eq('restaurant_id', id),
      supabase.from('orders').select('*,order_items(*),dining_tables(number)').eq('restaurant_id', id).order('created_at', { ascending: false }).limit(300),
      supabase.rpc('sales', { p_rid: id }), supabase.from('restaurants').select('*').eq('id', id).single()])
    setExpired((await supabase.rpc('is_live', { r: id })).data === false)
    if (o.error) return setMsg(o.error.message)
    setMe(m.data.find(x => x.user_id === user.id)); setTeam(m.data); setOrders(o.data); setSales(s.data); setRest(r.data)
  }
  function beep() {
    const a = audio.current; if (!a) return
    const o = a.createOscillator(); o.connect(a.destination); o.start(); o.stop(a.currentTime + .4)
  }
  useEffect(() => {
    load()
    const ch = supabase.channel(`o-${id}`).on('postgres_changes', { event: '*', schema: 'public', table: 'orders', filter: `restaurant_id=eq.${id}` },
      p => { if (p.eventType === 'INSERT') { setMsg('New order!'); beep() } load() }).subscribe()
    const timer = setInterval(load, 30000)
    return () => { supabase.removeChannel(ch); clearInterval(timer) }
  }, [id])
  async function act(o, args) {
    const { error } = await supabase.rpc('update_order', { p_id: o.id, ...args })
    setMsg(error ? error.message : 'Saved'); load()
  }
  async function staff(e) {
    e.preventDefault(); const form = e.target, body = { ...Object.fromEntries(new FormData(form)), restaurant_id: id }
    const { data, error } = await supabase.functions.invoke('create-owner', { body })
    if (error) return setMsg('Could not create staff login')
    form.reset(); setMsg(`Login: ${body.email}  Password: ${data.password} (shown once)`); load()
  }
  async function ops(e) {
    e.preventDefault(); const v = Object.fromEntries(new FormData(e.target))
    const { error } = await supabase.rpc('set_ops', { p_rid: id, p_open: v.open, p_close: v.close, p_tax: v.tax })
    setMsg(error ? error.message : 'Saved')
  }
  const done = o => ['completed', 'rejected'].includes(o.status)
  const shown = orders.filter(o => done(o) === history && `#${o.order_no} table ${o.dining_tables?.number} ${o.status} ${o.order_items.map(i => i.name).join(' ')}`.toLowerCase().includes(q.toLowerCase()))
  const active = [...new Set(orders.filter(o => !done(o)).map(o => o.dining_tables?.number))]
  if (expired) return <main className="p-4"><div className="ticket"><h1>Locked</h1><a className="btn block text-center" href={`/subs/${id}`}>Subscribe to unlock</a></div></main>
  return <main className="p-4"><div className="ticket">
    <h1 className="text-2xl font-extrabold">Orders</h1>{expired && <a className="block underline text-red-700" href={`/subs/${id}`}>Subscription expired or restaurant inactive. Renew here.</a>}<p role="status" className="font-bold break-all">{msg}</p>
    <button className="underline" onClick={() => { audio.current = new AudioContext(); beep() }}>Turn on sound</button>
    {lead && sales && <p>Today ₹{sales.today} · This month ₹{sales.month}</p>}
    <p>Active tables: {active.join(', ') || 'none'}</p>
    <button className="btn" onClick={() => setHistory(!history)}>{history ? 'Show live orders' : 'Show history'}</button>
    <input className="field" placeholder="Search order, table or food" value={q} onChange={e => setQ(e.target.value)} />
    {shown.map(o => <section key={o.id} className="border-t-2 mt-4 pt-3">
      <b>Table {String(o.dining_tables?.number).padStart(2, '0')} · #{o.order_no} · {o.status}</b><p>{new Date(o.created_at).toLocaleString('en-IN')}</p>
      {o.order_items.map(i => <p key={i.id}>{i.qty} × {i.name}{i.note && <em> ({i.note})</em>}</p>)}
      {o.note && <p>Note: {o.note}</p>}<p>Total ₹{o.total}</p>{boss && !done(o) && <select className="field" value={o.eta_minutes || ''} onChange={async e => {
        const { error } = await supabase.rpc('set_eta', { p_id: o.id, p_min: Number(e.target.value) }); setMsg(error ? error.message : 'Time sent'); load() }}>
        <option value="" disabled>Kitna time lagega?</option>{[5, 10, 15, 20, 30, 45, 60].map(m => <option key={m} value={m}>{m} minutes</option>)}</select>}{o.bill_no && <a className="underline" href={`/bill/${o.id}`} target="_blank">Bill #{o.bill_no}</a>}
      {next[o.status] && (boss || o.status === 'ready') && <button className="btn" onClick={() => act(o, { p_status: next[o.status] })}>Mark {next[o.status]}</button>}
      {boss && o.status === 'new' && <button className="underline" onClick={() => act(o, { p_status: 'rejected' })}>Reject</button>}
      {boss && !done(o) && <><select className="field" value={o.waiter_id || ''} onChange={e => e.target.value && act(o, { p_waiter: e.target.value })}>
        <option value="">Assign waiter</option>{team.filter(t => t.role === 'waiter').map(t => <option key={t.user_id} value={t.user_id}>{t.label || 'Waiter'}</option>)}</select>
        <input className="field" type="number" min="0" placeholder={`Discount ₹${o.discount}`} onBlur={e => e.target.value && act(o, { p_discount: e.target.value })} /></>}
    </section>)}
    {lead && rest && <form onSubmit={ops} className="border-t-4 mt-6 pt-3"><b>Hours and tax %</b>
      <input className="field" name="open" type="time" defaultValue={rest.hours?.open} /><input className="field" name="close" type="time" defaultValue={rest.hours?.close} />
      <input className="field" name="tax" type="number" min="0" max="100" step="0.01" defaultValue={rest.tax_percent} required /><button className="btn">Save</button></form>}
    {me?.role === 'owner' && <div className="border-t-4 mt-6 pt-3"><b>Staff</b>
      {team.filter(t => t.role !== 'owner').map(t => <p key={t.user_id}>{t.label} ({t.role}) <button className="underline" onClick={async () => {
        if (confirm('Remove this staff member?')) { await supabase.from('members').delete().eq('restaurant_id', id).eq('user_id', t.user_id); load() } }}>Remove</button></p>)}
      <form onSubmit={staff}><input className="field" name="label" placeholder="Staff name" required /><input className="field" name="email" type="email" placeholder="Email" required />
        <select className="field" name="role"><option>waiter</option><option>counter</option><option>manager</option></select><button className="btn">Add staff</button></form></div>}
  </div></main>
}
