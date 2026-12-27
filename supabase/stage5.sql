alter table members add column label text;
alter table orders add column tax_rate numeric(5,2);
update orders o set tax_rate=r.tax_percent from restaurants r where r.id=o.restaurant_id;
create function set_rate() returns trigger language plpgsql security definer set search_path=public as
$$ begin select tax_percent into new.tax_rate from restaurants where id=new.restaurant_id; return new; end $$;
create trigger rate before insert on orders for each row execute function set_rate();
alter table orders drop constraint orders_restaurant_id_waiter_id_fkey,
  add foreign key(restaurant_id,waiter_id) references members(restaurant_id,user_id) on delete set null (waiter_id);
create policy team_read on members for select using(has_role(restaurant_id,'{counter}'));

create function update_order(p_id uuid, p_status text default null, p_waiter uuid default null, p_discount numeric default null)
returns void language plpgsql security definer set search_path=public as $$
declare o orders; boss boolean; d numeric; t numeric;
begin
  select * into o from orders where id=p_id for update;
  if o.id is null or not is_live(o.restaurant_id) then raise exception 'Not allowed'; end if;
  boss := has_role(o.restaurant_id,'{owner,manager,counter}');
  if not boss and not coalesce(o.waiter_id=auth.uid() and has_role(o.restaurant_id,'{waiter}') and p_status='served'
     and p_waiter is null and p_discount is null,false) then raise exception 'Not allowed'; end if;
  if p_status is not null and (o.status,p_status) not in (('new','accepted'),('new','rejected'),('accepted','preparing'),
     ('preparing','ready'),('ready','served'),('served','completed')) then raise exception 'Order already changed'; end if;
  if p_waiter is not null and not exists(select 1 from members where restaurant_id=o.restaurant_id and user_id=p_waiter and role='waiter')
     then raise exception 'Not a waiter'; end if;
  d := coalesce(p_discount,o.discount);
  if d<0 or d>o.subtotal then raise exception 'Invalid discount'; end if;
  t := round((o.subtotal-d)*o.tax_rate/100,2);
  update orders set status=coalesce(p_status,status), waiter_id=coalesce(p_waiter,waiter_id), discount=d, tax=t, total=o.subtotal-d+t where id=p_id;
end $$;

create function sales(p_rid uuid) returns json language sql stable security definer set search_path=public as $$
  select json_build_object(
   'today',coalesce(sum(total) filter(where (created_at at time zone 'Asia/Kolkata')::date=(now() at time zone 'Asia/Kolkata')::date),0),
   'month',coalesce(sum(total),0))
  from orders where restaurant_id=p_rid and status='completed' and has_role(p_rid,'{owner,manager}')
   and date_trunc('month',created_at at time zone 'Asia/Kolkata')=date_trunc('month',now() at time zone 'Asia/Kolkata') $$;

create function set_ops(p_rid uuid, p_open text, p_close text, p_tax numeric) returns void language plpgsql security definer set search_path=public as $$
begin
  if not (has_role(p_rid,'{owner,manager}') and is_live(p_rid)) then raise exception 'Not allowed'; end if;
  update restaurants set hours=jsonb_build_object('open',p_open,'close',p_close), tax_percent=p_tax where id=p_rid;
end $$;
alter publication supabase_realtime add table orders;
