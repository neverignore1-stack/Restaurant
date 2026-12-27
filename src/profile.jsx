import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { supabase } from './supabase'
import Page from './page'

const fields = { name: 'Name', description: 'Description', address: 'Address', phone: 'Phone', whatsapp: 'WhatsApp (with 91)', maps_url: 'Google Maps link', review_url: 'Google Review link', tax_percent: 'Tax %' }
export default function Profile() {
  const { id } = useParams()
  const [r, setR] = useState(), [msg, setMsg] = useState('')
  useEffect(() => { supabase.from('restaurants').select('*').eq('id', id).single().then(({ data, error }) => error ? setMsg(error.message) : setR(data)) }, [id])
  if (!r) return <p className="ticket">{msg || 'Loading…'}</p>
  const set = (k, v) => setR(o => ({ ...o, [k]: v }))
  const nest = (g, k, v) => setR(o => ({ ...o, [g]: { ...o[g], [k]: v } }))
  async function write(values) {
    const { data, error } = await supabase.from('restaurants').update(values).eq('id', id).select()
    const ok = !error && data.length > 0
    setMsg(ok ? 'Saved' : error?.message || 'Not saved. Check your access or subscription.')
    return ok
  }
  const path = url => url?.split('/media/')[1]
  async function image(key, file) {
    const old = r[key]; let url = null
    if (file) {
      const name = `${id}/${crypto.randomUUID()}`
      const { error } = await supabase.storage.from('media').upload(name, file)
      if (error) return setMsg(error.message)
      url = supabase.storage.from('media').getPublicUrl(name).data.publicUrl
    }
    if (await write({ [key]: url })) { set(key, url); if (old) await supabase.storage.from('media').remove([path(old)]) }
  }
  const save = () => write(Object.fromEntries([...Object.keys(fields), 'hours', 'socials', 'theme'].map(k => [k, r[k]])))
  const input = (label, value, change, type = 'text') => <label key={label} className="block mt-3">{label}
    <input className="field" type={type} value={value || ''} onChange={e => change(e.target.value)} /></label>
  const select = (label, key, options) => <label className="block mt-3">{label}
    <select className="field" value={r.theme?.[key] || options[0][0]} onChange={e => nest('theme', key, e.target.value)}>
      {options.map(([v, n]) => <option key={v} value={v}>{n}</option>)}</select></label>
  return <main className="p-4"><div className="ticket">
    {Object.entries(fields).map(([k, l]) => input(l, r[k], v => set(k, v)))}
    {input('Opens', r.hours?.open, v => nest('hours', 'open', v), 'time')}
    {input('Closes', r.hours?.close, v => nest('hours', 'close', v), 'time')}
    {input('Instagram link', r.socials?.instagram, v => nest('socials', 'instagram', v))}
    {input('Facebook link', r.socials?.facebook, v => nest('socials', 'facebook', v))}
    {input('Brand color', r.theme?.brand || '#16423c', v => nest('theme', 'brand', v), 'color')}
    {input('Background', r.theme?.bg || '#fffdf7', v => nest('theme', 'bg', v), 'color')}
    {input('Text color', r.theme?.text || '#14211f', v => nest('theme', 'text', v), 'color')}
    {select('Font', 'font', [['system-ui', 'Modern'], ['Georgia, serif', 'Classic'], ['cursive', 'Handwritten']])}
    {select('Buttons', 'shape', [['round', 'Round'], ['square', 'Square']])}
    {input('Bill footer message', r.theme?.footer, v => nest('theme', 'footer', v))}
    {[['logo_url', 'Logo / profile picture'], ['cover_url', 'Cover photo']].map(([k, l]) => <div key={k} className="mt-3">
      <label>{l}<input className="field" type="file" accept="image/jpeg,image/png,image/webp" onChange={e => image(k, e.target.files[0])} /></label>
      {r[k] && <button className="underline" onClick={() => image(k, null)}>Delete {l.toLowerCase()}</button>}</div>)}
    <button className="btn" onClick={save}>Save changes</button><p role="status">{msg}</p>
    <h2 className="font-extrabold my-3">Live preview</h2><Page r={r} />
  </div></main>
}
