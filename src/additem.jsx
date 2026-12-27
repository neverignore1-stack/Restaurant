import { useState } from 'react'
import { supabase } from './supabase'
export default function AddItem({ rid, category, done }) {
  const [open, setOpen] = useState(false), [busy, setBusy] = useState(false), [msg, setMsg] = useState('')
  async function save(e) {
    e.preventDefault(); setBusy(true); setMsg('')
    const f = new FormData(e.target), file = f.get('photo'), name = `${rid}/${crypto.randomUUID()}`
    const up = await supabase.storage.from('media').upload(name, file)
    const res = up.error ? up : await supabase.from('menu_items').insert({ restaurant_id: rid, category_id: category, name: f.get('name'), price: f.get('price'),
      image_url: supabase.storage.from('media').getPublicUrl(name).data.publicUrl })
    setBusy(false)
    if (res.error) return setMsg(res.error.message)
    setOpen(false); done()
  }
  if (!open) return <button className="btn" onClick={() => setOpen(true)}>+ Add item</button>
  return <form onSubmit={save}>
    <label className="block mt-3">Photo (max 2 MB)<input className="field" name="photo" type="file" accept="image/jpeg,image/png,image/webp" required /></label>
    <input className="field" name="name" placeholder="Item name" required />
    <input className="field" name="price" type="number" min="0" step="0.01" placeholder="Price ₹" required />
    <button className="btn" disabled={busy}>{busy ? 'Adding…' : 'Add to menu'}</button><p role="alert">{msg}</p></form>
}
