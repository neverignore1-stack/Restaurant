import { StrictMode, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Routes, Route, Navigate, useNavigate, useParams } from 'react-router-dom'
import { supabase } from './supabase'
import Admin from './admin'
import Profile from './profile'
import Page from './page'
import Menu from './menu'
import Order from './order'
import Orders from './orders'
import Bill from './bill'
import Subs from './subs'
import './index.css'

const Card = ({ title, children }) => <main className="p-4"><div className="ticket"><h1 className="text-2xl font-extrabold mb-3">{title}</h1>{children}</div></main>

function Login() {
  const go = useNavigate()
  const [error, setError] = useState(''), [busy, setBusy] = useState(false)
  async function submit(e) {
    e.preventDefault(); setBusy(true); setError('')
    const { email, password } = Object.fromEntries(new FormData(e.target))
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) { setError(error.message); setBusy(false); return }
    const { data: admin } = await supabase.rpc('is_super_admin')
    go(admin ? '/admin' : '/dashboard')
  }
  return <Card title="Sign in"><form onSubmit={submit}>
    <input className="field" name="email" type="email" placeholder="Email" required />
    <input className="field" name="password" type="password" placeholder="Password" required />
    <button className="btn" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
    {error && <p role="alert" className="text-red-700 mt-3">{error}</p>}
  </form></Card>
}

// UI guard only; real protection is Row Level Security in the database.
function Private({ admin }) {
  const go = useNavigate()
  const [rows, setRows] = useState(null), [error, setError] = useState('')
  useEffect(() => { (async () => {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return go('/login')
    if (admin && !(await supabase.rpc('is_super_admin')).data) return go('/dashboard')
    const q = admin ? supabase.from('restaurants').select('id,name,slug')
      : supabase.from('members').select('role,restaurants(id,name,slug)').eq('user_id', user.id)
    const { data, error } = await q
    if (error) setError(error.message)
    else setRows(admin ? data : data.map(m => ({ ...m.restaurants, role: m.role })))
  })() }, [admin])
  return <Card title={admin ? 'Super admin' : 'Your restaurant'}>
    {error && <p role="alert">{error}</p>}
    {!rows && !error && <p>Loading…</p>}
    {rows?.length === 0 && <p>No restaurants yet.</p>}
    {rows?.map(r => <p key={r.id} className="py-1"><a className="underline" href={`/r/${r.slug}`}>{r.name}</a> {r.role} {r.role === 'owner' && <a className="underline mr-2" href={`/subs/${r.id}`}>Subscription</a>}{r.role && <a className="underline mr-2" href={`/orders/${r.id}`}>Orders</a>}{['owner','manager'].includes(r.role) && <a className="underline mr-2" href={`/menu/${r.id}`}>Menu & QR</a>}{r.role === 'owner' && <a className="underline" href={`/edit/${r.id}`}>Edit website</a>}</p>)}
    <button className="btn" onClick={async () => { await supabase.auth.signOut(); go('/login') }}>Sign out</button>
  </Card>
}

function Site() {
  const { slug } = useParams()
  const [r, setR] = useState()
  useEffect(() => { supabase.from('restaurants').select('*').eq('slug', slug).maybeSingle().then(({ data }) => setR(data)) }, [slug])
  if (r === undefined) return <Card title="Loading…" />
  return r ? <Page r={r} /> : <Card title="Restaurant not available" />
}

createRoot(document.getElementById('root')).render(<StrictMode><BrowserRouter><Routes>
  <Route path="/login" element={<Login />} />
  <Route path="/admin" element={<Admin />} />
  <Route path="/dashboard" element={<Private key="d" />} />
  <Route path="/edit/:id" element={<Profile />} />
  <Route path="/menu/:id" element={<Menu />} />
  <Route path="/t/:tableId" element={<Order />} />
  <Route path="/orders/:id" element={<Orders />} />
  <Route path="/bill/:orderId" element={<Bill />} />
  <Route path="/subs/:id" element={<Subs />} />
  <Route path="/r/:slug" element={<Site />} />
  <Route path="*" element={<Navigate to="/login" />} />
</Routes></BrowserRouter></StrictMode>)
