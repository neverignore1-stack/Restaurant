import { useEffect, useState } from 'react'
import { supabase } from './supabase'

const plans = ['trial', 'monthly', 'yearly', 'lifetime']
const price = { trial: 29, monthly: 299, yearly: 2999, lifetime: 4999 }
export default function Pay({ rid, admin, onChange }) {
  const [list, setList] = useState([]), [qr, setQr] = useState(), [open, setOpen] = useState(false), [keys, setKeys] = useState({}), [pick, setPick] = useState({}), [msg, setMsg] = useState(''), [used, setUsed] = useState(true), [plan, setPlan] = useState('monthly'), [months, setMonths] = useState(1)
  async function load() {
    let q = supabase.from('payment_requests').select('*,restaurants(name)').order('created_at', { ascending: false })
    q = rid ? q.eq('restaurant_id', rid) : q.in('status', ['pending', 'confirmed'])
    setList((await q).data || []); setQr((await supabase.from('platform').select('pay_qr').single()).data?.pay_qr)
  }
  useEffect(() => { load() }, [rid])
  useEffect(() => { if (!rid) return
    Promise.all([supabase.from('restaurants').select('trial_used').eq('id', rid).single(), supabase.from('subscriptions').select('id').eq('restaurant_id', rid).limit(1)])
      .then(([r, s]) => setUsed(r.data?.trial_used !== false || s.data?.length !== 0)) }, [rid, list])
  const done = (error, text) => { setMsg(error ? error.message : text); load(); onChange?.() }
  const update = async (r, v, text) => done((await supabase.from('payment_requests').update(v).eq('id', r.id)).error, text)
  async function send(e) {
    e.preventDefault(); const v = Object.fromEntries(new FormData(e.target)), path = `${rid}/${crypto.randomUUID()}`
    const up = await supabase.storage.from('proofs').upload(path, v.shot)
    if (up.error) return setMsg(up.error.message)
    const { error } = await supabase.from('payment_requests').insert({ restaurant_id: rid, plan: v.plan, months: v.months || 1, amount: price[v.plan], txn_id: v.txn.trim(), shot: path })
    if (!error) setOpen(false)
    done(error, 'Sent. Admin will verify your payment.')
  }
  async function upload(file) {
    const name = `platform/${crypto.randomUUID()}`, up = await supabase.storage.from('media').upload(name, file)
    if (up.error) return setMsg(up.error.message)
    done((await supabase.from('platform').update({ pay_qr: supabase.storage.from('media').getPublicUrl(name).data.publicUrl }).eq('id', 1)).error, 'Payment QR saved')
  }
  const view = async r => window.location.assign((await supabase.storage.from('proofs').createSignedUrl(r.shot, 120)).data.signedUrl)
  return <div>
    <p role="status" className="font-bold">{msg}</p>
    {admin && !rid && <label className="block">My payment QR<input className="field" type="file" accept="image/*" onChange={e => e.target.files[0] && upload(e.target.files[0])} /></label>}
    {!admin && <button className="btn" onClick={() => setOpen(!open)}>Subscribe</button>}
    {open && <form onSubmit={send}>
      {qr ? <img src={qr} alt="Payment QR" className="w-56 mx-auto my-3" /> : <p>Payment QR not added yet. Contact admin.</p>}
      <select className="field" name="plan" value={plan} onChange={e => setPlan(e.target.value)}>
        {plans.filter(p => p !== 'trial' || !used).map(p => <option key={p} value={p}>{p === 'trial' ? '3 day trial' : p}: ₹{price[p]}</option>)}</select>
      {plan === 'monthly' && <input className="field" name="months" type="number" min="1" max="12" value={months} onChange={e => setMonths(e.target.value)} aria-label="Months" />}
      <p className="font-bold mt-3">Pay ₹{price[plan] * (plan === 'monthly' ? months : 1)}</p>
      <input className="field" name="txn" minLength="6" placeholder="Transaction ID / UTR" required />
      <label className="block mt-3">Payment screenshot<input className="field" name="shot" type="file" accept="image/*" required /></label>
      <button className="btn">Submit for verification</button></form>}
    {list.map(r => <section key={r.id} className="mt-3"><b>{r.restaurants?.name}: {r.plan} {r.plan === 'monthly' && `× ${r.months}`}</b><p>₹{r.amount} · {r.txn_id} · {r.status}</p>
      {!admin && r.status === 'sent' && <p>Your pass key: <b className="break-all">{r.pass_key}</b><br />Enter it in the box above and press Activate.</p>}
      {admin && <><button className="underline" onClick={() => view(r)}>View screenshot</button>
        {r.status === 'pending' && <><button className="underline" onClick={() => update(r, { status: 'confirmed' }, 'Confirmed')}>Confirm payment</button>
          <button className="underline" onClick={() => update(r, { status: 'rejected' }, 'Rejected')}>Reject</button></>}
        {r.status === 'confirmed' && (keys[r.id] ? <><p>{keys[r.id]}</p><button className="btn" onClick={() => update(r, { status: 'sent', pass_key: keys[r.id] }, 'Key sent to manager')}>Send to manager</button></> : <>
          <select className="field" value={pick[r.id] || r.plan} onChange={e => setPick({ ...pick, [r.id]: e.target.value })}>{plans.map(p => <option key={p}>{p}</option>)}</select>
          <button className="btn" onClick={async () => { const { data, error } = await supabase.rpc('make_pass', { p_req: r.id, p_plan: pick[r.id] || r.plan, p_months: r.months }); error ? setMsg(error.message) : setKeys({ ...keys, [r.id]: data }) }}>Generate pass key</button></>)}</>}
    </section>)}
  </div>
}
