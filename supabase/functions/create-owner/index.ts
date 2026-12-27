import { createClient } from 'npm:@supabase/supabase-js@2'
const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type' }
const reply = (body: unknown, status = 200) => Response.json(body, { status, headers: cors })
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  const url = Deno.env.get('SUPABASE_URL')!
  const caller = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!,
    { global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } } })
  const { email, restaurant_id, role = 'owner', label, reset } = await req.json()
  let allowed = (await caller.rpc('is_super_admin')).data === true
  if (!allowed && ['manager', 'counter', 'waiter'].includes(role))
    allowed = (await caller.rpc('has_role', { r: restaurant_id, roles: ['owner'] })).data === true
      && (await caller.rpc('is_live', { r: restaurant_id })).data === true
  if (!allowed) return reply({ error: 'Forbidden' }, 403)
  const db = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
  const password = crypto.randomUUID().slice(0, 18)
  if (reset) {
    if ((await caller.rpc('is_super_admin')).data !== true) return reply({ error: 'Forbidden' }, 403)
    const owner = (await db.from('members').select('user_id').eq('restaurant_id', restaurant_id).eq('role', 'owner').limit(1).single()).data
    if (!owner) return reply({ error: 'No owner' }, 404)
    const changed = await db.auth.admin.updateUserById(owner.user_id, { password })
    if (changed.error) return reply({ error: changed.error.message }, 400)
    return reply({ password, email: changed.data.user.email })
  }
  const { data, error } = await db.auth.admin.createUser({ email, password, email_confirm: true })
  if (error) return reply({ error: error.message }, 400)
  const link = await db.from('members').insert({ restaurant_id, user_id: data.user.id, role, label })
  if (link.error) { await db.auth.admin.deleteUser(data.user.id); return reply({ error: link.error.message }, 400) }
  return reply({ password })
})
