create table super_admins(user_id uuid primary key references auth.users on delete cascade);
create table restaurants(id uuid primary key default gen_random_uuid(),
  slug text unique not null check(slug ~ '^[a-z0-9-]+$'), name text not null,
  description text, address text, phone text, whatsapp text, maps_url text, review_url text,
  logo_url text, cover_url text, hours jsonb default '{}', socials jsonb default '{}',
  theme jsonb default '{}', tax_percent numeric(5,2) default 0 check(tax_percent>=0),
  is_enabled boolean default true, trial_used boolean default false, created_at timestamptz default now());
create table members(restaurant_id uuid references restaurants on delete cascade,
  user_id uuid references auth.users on delete cascade,
  role text not null check(role in('owner','manager','counter','waiter')),
  primary key(restaurant_id,user_id));
create table dining_tables(id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references restaurants on delete cascade,
  number int not null, unique(restaurant_id,number), unique(id,restaurant_id));
create table categories(id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references restaurants on delete cascade,
  name text not null, position int default 0, unique(id,restaurant_id));
create table menu_items(id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references restaurants on delete cascade,
  category_id uuid not null, name text not null, description text,
  price numeric(10,2) not null check(price>=0), image_url text, available boolean default true,
  foreign key(category_id,restaurant_id) references categories(id,restaurant_id) on delete cascade);
create table orders(id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references restaurants on delete cascade,
  table_id uuid not null, order_no bigint generated always as identity,
  status text default 'new' check(status in('new','accepted','rejected','preparing','ready','served','completed')),
  waiter_id uuid, note text, subtotal numeric(10,2), tax numeric(10,2), discount numeric(10,2) default 0,
  total numeric(10,2), created_at timestamptz default now(), unique(id,restaurant_id),
  foreign key(table_id,restaurant_id) references dining_tables(id,restaurant_id),
  foreign key(restaurant_id,waiter_id) references members(restaurant_id,user_id));
create table order_items(id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null, order_id uuid not null, name text not null,
  price numeric(10,2) not null, qty int not null check(qty between 1 and 99), note text,
  foreign key(order_id,restaurant_id) references orders(id,restaurant_id) on delete cascade);
create table subscriptions(id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references restaurants on delete cascade,
  plan text not null check(plan in('trial','monthly','yearly','lifetime')),
  starts_at timestamptz default now(), expires_at timestamptz,
  check((plan='lifetime') = (expires_at is null)));
create table activation_codes(code_hash text primary key,
  restaurant_id uuid not null references restaurants on delete cascade,
  plan text not null check(plan in('trial','monthly','yearly','lifetime')),
  expires_at timestamptz not null, used_at timestamptz);
create table payments(id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references restaurants on delete cascade,
  amount numeric(10,2) not null, reference text, paid_at timestamptz default now());

create function is_super_admin() returns boolean language sql stable security definer set search_path=public as
$$ select exists(select 1 from super_admins where user_id=auth.uid()) $$;
create function has_role(r uuid, roles text[]) returns boolean language sql stable security definer set search_path=public as
$$ select exists(select 1 from members where restaurant_id=r and user_id=auth.uid() and role=any(roles)) $$;
create function is_live(r uuid) returns boolean language sql stable security definer set search_path=public as
$$ select exists(select 1 from restaurants x join subscriptions s on s.restaurant_id=x.id
   where x.id=r and x.is_enabled and (s.expires_at is null or s.expires_at>now())) $$;

create function guard_restaurant() returns trigger language plpgsql as $$ begin
  if auth.uid() is not null and not is_super_admin() and
     (new.id,new.slug,new.is_enabled,new.trial_used) is distinct from (old.id,old.slug,old.is_enabled,old.trial_used)
  then raise exception 'Only super admin can change these fields'; end if;
  return new; end $$;
create trigger guard before update on restaurants for each row execute function guard_restaurant();

do $$ declare t text; begin
  foreach t in array array['super_admins','restaurants','members','dining_tables','categories','menu_items','orders','order_items','subscriptions','activation_codes','payments'] loop
    execute format('alter table %I enable row level security',t);
    execute format('revoke all on %I from anon, authenticated',t);
    if t<>'super_admins' then
      execute format('grant select,insert,update,delete on %I to authenticated',t);
      execute format('create policy admin_all on %I for all to authenticated using(is_super_admin()) with check(is_super_admin())',t);
    end if;
  end loop; end $$;
grant select on restaurants,categories,menu_items to anon;

create policy read_r on restaurants for select using(is_live(id) or has_role(id,'{owner,manager,counter,waiter}'));
create policy edit_r on restaurants for update using(has_role(id,'{owner}') and is_live(id));
create policy read_own on members for select using(user_id=auth.uid() or has_role(restaurant_id,'{owner,manager}'));
create policy staff on members for all using(has_role(restaurant_id,'{owner}') and role<>'owner' and is_live(restaurant_id))
  with check(has_role(restaurant_id,'{owner}') and role<>'owner' and is_live(restaurant_id));
do $$ declare t text; begin
  foreach t in array array['categories','menu_items','dining_tables'] loop
    execute format('create policy edit on %I for all using(has_role(restaurant_id,''{owner,manager}'') and is_live(restaurant_id)) with check(has_role(restaurant_id,''{owner,manager}'') and is_live(restaurant_id))',t);
    execute format('create policy staff_read on %I for select using(has_role(restaurant_id,''{owner,manager,counter,waiter}''))',t);
  end loop; end $$;
create policy public_menu on categories for select using(is_live(restaurant_id));
create policy public_menu on menu_items for select using(is_live(restaurant_id));
create policy read_orders on orders for select using(is_live(restaurant_id) and
  (has_role(restaurant_id,'{owner,manager,counter}') or (waiter_id=auth.uid() and has_role(restaurant_id,'{waiter}'))));
create policy read_items on order_items for select using(exists(select 1 from orders o where o.id=order_id));
create policy read_sub on subscriptions for select using(has_role(restaurant_id,'{owner}'));
