import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { supabase } from './supabase'
import Page from './page'

export default function Order() {
  const { tableId } = useParams(), key = `orders-${tableId}`
  const [d, setD] = useState(), [cart, setCart] = useState({}), [q, setQ] = useState(''), [note, setNote] = useState(''), [msg, setMsg] = useState(''), [busy, setBusy] = useState(false)
  const [ids, setIds] = useState(() => { try { return JSON.parse(sessionStorage.getItem(key)) || [] } catch { return [] } })
  const [orders, setOrders] = useState([]), [closed, setClosed] = useState([])
  useEffect(() => { (async () => {
    const { data: t } = await supabase.rpc('table_info', { p_table: tableId })
    if (!t) return setD(null)
    const [r, c, i] = await Promise.all([supabase.from('restaurants').select('*').eq('id', t.rid).single(),
      supabase.from('categories').select('*').eq('restaurant_id', t.rid).order('position'),
      supabase.from('menu_items').select('*').eq('restaurant_id', t.rid).eq('available', true).order('name')])
    setD({ n: t.number, r: r.data, cats: c.data || [], items: i.data || [] })
  })() }, [tableId])
  useEffect(() => {
    const poll = async () => setOrders((await Promise.all(ids.map(p_id => supabase.rpc('order_status', { p_id })))).map(x => x.data).filter(Boolean))
    poll(); const timer = setInterval(poll, 10000); return () => clearInterval(timer)
  }, [ids])
  const rate = orders.find(o => o.status === 'completed' && !closed.includes(o.id))
  if (d === undefined) return <p className="ticket">Loading…</p>
  if (!d?.r) return <p className="ticket">Ordering is unavailable. Please call staff.</p>
  const lines = d.items.filter(i => cart[i.id]?.qty)
  const sub = lines.reduce((s, i) => s + i.price * cart[i.id].qty, 0), tax = Math.round(sub * d.r.tax_percent) / 100
  const change = (id, v) => setCart(c => ({ ...c, [id]: { ...c[id], ...v } }))
  async function submit() {
    setBusy(true); setMsg('')
    const { data, error } = await supabase.rpc('place_order', { p_table: tableId, p_note: note,
      p_items: lines.map(i => ({ id: i.id, qty: cart[i.id].qty, note: cart[i.id].note })) })
    setBusy(false)
    if (error) return setMsg(error.message)
    const next = [...ids, data]; setIds(next); setCart({}); setNote('')
    try { sessionStorage.setItem(key, JSON.stringify(next)) } catch {}
  }
  return <main className="max-w-md mx-auto bg-white text-black"><Page r={d.r} /><div className="p-4">
    <h2 className="text-xl font-extrabold">Table {d.n}</h2>
    {orders.map(o => <p key={o.no} className="border rounded p-2 mt-2">Order #{o.no}, table {o.table}: <b>{o.status}</b> (₹{o.total}) {o.eta && !['served', 'completed', 'rejected'].includes(o.status) && <b className="block">Ready in about {o.eta} minutes</b>}{!['new', 'rejected'].includes(o.status) && <a className="underline" href={`/bill/${o.id}`} target="_blank">View bill</a>}
      {o.status === 'completed' && /^https:\/\//i.test(d.r.review_url || '') && <a className="block underline font-bold" href={d.r.review_url} target="_blank" rel="noreferrer">Enjoyed your meal? Review us on Google</a>}</p>)}
    <input className="field" placeholder="Search food" value={q} onChange={e => setQ(e.target.value)} />
    {d.cats.map(c => <section key={c.id}><h3 className="font-extrabold mt-4">{c.name}</h3>
      {d.items.filter(i => i.category_id === c.id && i.name.toLowerCase().includes(q.toLowerCase())).map(i => { const n = cart[i.id]?.qty || 0; return <div key={i.id} className="py-3 border-b">
        {i.image_url && <img src={i.image_url} alt={i.name} className="w-full h-40 object-cover rounded-lg" />}
        <p><b>{i.name}</b> ₹{i.price}</p><p>{i.description}</p>
        <button className="border rounded px-4 py-1" disabled={!n} onClick={() => change(i.id, { qty: n - 1 })}>−</button><span className="mx-3">{n}</span>
        <button className="border rounded px-4 py-1" disabled={n >= 99} onClick={() => change(i.id, { qty: n + 1 })}>+</button>
        {n > 0 && <><input className="field" placeholder="Less spicy, extra cheese…" value={cart[i.id].note || ''} onChange={e => change(i.id, { note: e.target.value })} />
          <button className="underline" onClick={() => change(i.id, { qty: 0 })}>Remove</button></>}</div> })}</section>)}
    <textarea className="field" placeholder="Note for the whole order" value={note} onChange={e => setNote(e.target.value)} />
    <p className="mt-3">Subtotal ₹{sub.toFixed(2)}<br />Tax ₹{tax.toFixed(2)}<br /><b>Total ₹{(sub + tax).toFixed(2)}</b></p>
    <p role="alert">{msg}</p><button className="btn" disabled={busy || !lines.length} onClick={submit}>{ids.length ? 'Order more items' : 'Place order'}</button>
  </div>{rate && /^https:\/\//i.test(d.r.review_url || '') && <div className="fixed inset-0 z-10 bg-black/60 grid place-items-center p-6"><div className="bg-white rounded-3xl p-6 text-center">
    <h2 className="text-xl font-extrabold">How was your food?</h2>{[1, 2, 3, 4, 5].map(n => <a key={n} aria-label="Review on Google" className="text-4xl text-amber-500" href={d.r.review_url} target="_blank" rel="noreferrer">★</a>)}
    <p>Tap a star to write your review on Google.</p><button className="underline mt-3" onClick={() => setClosed([...closed, rate.id])}>Close</button></div></div>}</main>
}
