import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { supabase } from './supabase'

export default function Bill() {
  const { orderId } = useParams()
  const [b, setB] = useState()
  useEffect(() => { supabase.rpc('get_bill', { p_id: orderId }).then(({ data }) => setB(data)) }, [orderId])
  if (b === undefined) return <p className="ticket">Loading…</p>
  if (!b) return <p className="ticket">Bill is not available yet.</p>
  const money = n => `₹${Number(n).toFixed(2)}`
  const text = `${b.r.name} bill #${b.no}: ${money(b.total)}\n${location.href}`
  const row = (a, v) => <div className="flex justify-between gap-3"><span>{a}</span><span>{v}</span></div>
  return <main className="p-4"><div className="ticket" style={{ borderTopColor: b.r.color }}>
    <div className="text-center">{b.r.logo && <img src={b.r.logo} alt="Logo" className="w-16 h-16 mx-auto rounded-full object-cover" />}
      <h1 className="text-2xl font-extrabold">{b.r.name}</h1><p>{b.r.address}</p><p>{b.r.phone}</p></div>
    <p className="my-3">Bill #{b.no} · Table {b.table}<br />{new Date(b.date).toLocaleString('en-IN')}</p>
    {b.status === 'rejected' ? <b>Order cancelled</b> : <>
      {b.items.map((i, n) => <div key={n}>{row(`${i.qty} × ${i.name} @ ${money(i.price)}`, money(i.qty * i.price))}</div>)}
      <div className="border-t mt-3 pt-3">{row('Subtotal', money(b.subtotal))}{row('Discount', `− ${money(b.discount)}`)}{row(`Tax (${b.rate}%)`, money(b.tax))}
        <b>{row('Total', money(b.total))}</b></div></>}
    <p className="text-center mt-4">{b.r.footer}</p>
    <div className="print:hidden">
      <button className="btn" onClick={() => window.print()}>Print / Save as PDF</button>
      <a className="block underline mt-3 text-center" href={`https://wa.me/?text=${encodeURIComponent(text)}`} target="_blank" rel="noreferrer">Share on WhatsApp</a>
      {b.status === 'completed' && /^https:\/\//i.test(b.r.review || '') && <a className="btn block text-center" href={b.r.review} target="_blank" rel="noreferrer">Rate us on Google</a>}
    </div></div></main>
}
