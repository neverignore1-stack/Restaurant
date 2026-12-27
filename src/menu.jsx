import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import AddItem from './additem'
import QRCode from 'qrcode'
import { supabase } from './supabase'

export default function Menu() {
  const { id } = useParams()
  const [cats, setCats] = useState([]), [items, setItems] = useState([]), [tables, setTables] = useState([]), [msg, setMsg] = useState(''), [live, setLive] = useState(true)
  async function load() {
    const get = (t, order) => supabase.from(t).select('*').eq('restaurant_id', id).order(order)
    const [c, i, d] = await Promise.all([get('categories', 'position'), get('menu_items', 'name'), get('dining_tables', 'number')])
    setLive((await supabase.rpc('is_live', { r: id })).data !== false)
    setCats(c.data || []); setItems(i.data || [])
    setTables(await Promise.all((d.data || []).map(async t => ({ ...t, qr: await QRCode.toDataURL(`${location.origin}/t/${t.id}`, { width: 600 }) }))))
  }
  useEffect(() => { load() }, [id])
  const run = async q => { const { error } = await q; setMsg(error ? error.message : 'Saved'); load() }
  const db = t => supabase.from(t)
  const add = (e, table, extra) => { e.preventDefault(); run(db(table).insert({ ...Object.fromEntries(new FormData(e.target)), ...extra, restaurant_id: id })); e.target.reset() }
  const edit = (i, k) => e => e.target.value !== String(i[k] ?? '') && run(db('menu_items').update({ [k]: e.target.value }).eq('id', i.id))
  async function move(n, step) {
    const list = [...cats]; if (!list[n + step]) return
    ;[list[n], list[n + step]] = [list[n + step], list[n]]
    await Promise.all(list.map((c, position) => db('categories').update({ position }).eq('id', c.id))); load()
  }
  async function photo(i, file) {
    const name = `${id}/${crypto.randomUUID()}`
    const { error } = await supabase.storage.from('media').upload(name, file)
    if (error) return setMsg(error.message)
    await run(db('menu_items').update({ image_url: supabase.storage.from('media').getPublicUrl(name).data.publicUrl }).eq('id', i.id))
    if (i.image_url) await supabase.storage.from('media').remove([i.image_url.split('/media/')[1]])
  }
  if (!live) return <main className="p-4"><div className="ticket"><h1>Locked</h1><a className="btn block text-center" href={`/subs/${id}`}>Subscribe to unlock</a></div></main>
  return <main className="p-4"><div className="ticket">
    <h1 className="text-2xl font-extrabold">Menu</h1><p role="status">{msg}</p>
    <form onSubmit={e => add(e, 'categories', { position: cats.length })}><input className="field" name="name" placeholder="New category" required /><button className="btn">Add category</button></form>
    {cats.map((c, n) => <section key={c.id} className="border-t mt-4 pt-3">
      <input className="field font-bold" defaultValue={c.name} onBlur={e => e.target.value !== c.name && run(db('categories').update({ name: e.target.value }).eq('id', c.id))} />
      <button onClick={() => move(n, -1)}>↑ Up</button> <button className="mx-3" onClick={() => move(n, 1)}>↓ Down</button>
      <button onClick={() => confirm('Delete category and its items?') && run(db('categories').delete().eq('id', c.id))}>Delete</button>
      {items.filter(i => i.category_id === c.id).map(i => <div key={i.id} className="mt-4">
        {i.image_url && <img src={i.image_url} alt={i.name} className="h-24 rounded" />}
        <input className="field" defaultValue={i.name} onBlur={edit(i, 'name')} />
        <input className="field" defaultValue={i.description || ''} placeholder="Description" onBlur={edit(i, 'description')} />
        <input className="field" type="number" min="0" step="0.01" defaultValue={i.price} onBlur={edit(i, 'price')} />
        <input className="field" type="file" accept="image/*" onChange={e => e.target.files[0] && photo(i, e.target.files[0])} />
        <button onClick={() => run(db('menu_items').update({ available: !i.available }).eq('id', i.id))}>{i.available ? 'Mark unavailable' : 'Mark available'}</button>
        <button className="ml-3" onClick={() => confirm('Delete item?') && run(db('menu_items').delete().eq('id', i.id))}>Delete</button></div>)}
      <AddItem rid={id} category={c.id} done={load} />
    </section>)}
    <h2 className="text-xl font-extrabold mt-6">Tables and QR codes</h2>
    <button className="btn" onClick={() => { const number = Number(prompt('Table number?')); if (Number.isInteger(number) && number > 0) run(db('dining_tables').insert({ restaurant_id: id, number })) }}>Generate QR</button>
    {tables.map(t => <div key={t.id} className="mt-3 text-center"><b>Table {t.number}</b><img src={t.qr} alt={`QR for table ${t.number}`} className="w-40 mx-auto" />
      <a className="underline" href={t.qr} download={`table-${t.number}.png`}>Download QR</a></div>)}
  </div></main>
}
