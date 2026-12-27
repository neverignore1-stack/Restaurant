const safe = u => /^https:\/\//i.test(u || '') ? u : null
export default function Page({ r }) {
  const t = r.theme || {}, brand = t.brand || '#16423c', radius = t.shape === 'square' ? 4 : 24
  const links = [['Map', r.maps_url], ['Instagram', r.socials?.instagram], ['Facebook', r.socials?.facebook], ['Review us', r.review_url],
    ['WhatsApp', r.whatsapp && `https://wa.me/${r.whatsapp.replace(/\D/g, '')}`]].filter(l => safe(l[1]))
  return <div style={{ background: t.bg || '#fffdf7', color: t.text || '#14211f', fontFamily: t.font || 'system-ui' }} className="pb-4">
    <header style={{ background: brand }} className="text-white">
      {r.cover_url && <img src={r.cover_url} alt="" className="w-full h-44 object-cover" />}
      <div className="p-4 flex gap-3 items-center">
        {r.logo_url && <img src={r.logo_url} alt="Logo" className="w-16 h-16 rounded-full object-cover" />}
        <h1 className="text-2xl font-extrabold">{r.name}</h1></div></header>
    <div className="p-4"><p>{r.description}</p><p>{r.address}</p>
      {r.phone && <p><a href={`tel:${r.phone}`}>{r.phone}</a></p>}
      {r.hours?.open && <p>Open {r.hours.open} to {r.hours.close}</p>}
      <div className="flex flex-wrap gap-2 mt-3">{links.map(([n, u]) => <a key={n} href={u} target="_blank" rel="noreferrer"
        style={{ background: brand, borderRadius: radius }} className="text-white px-4 py-2">{n}</a>)}</div></div></div>
}
