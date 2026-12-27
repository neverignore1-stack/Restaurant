create or replace function can_media(path text) returns boolean language sql stable security definer set search_path=public as
$$ select is_super_admin() or exists(select 1 from members m where m.user_id=auth.uid() and m.role in('owner','manager')
   and m.restaurant_id::text=split_part(path,'/',1) and is_live(m.restaurant_id)) $$;

create function table_info(p_table uuid) returns json language sql stable security definer set search_path=public as
$$ select json_build_object('number',number,'rid',restaurant_id) from dining_tables where id=p_table and is_live(restaurant_id) $$;

create function place_order(p_table uuid, p_items jsonb, p_note text) returns uuid language plpgsql security definer set search_path=public as $$
declare r uuid; o uuid; x jsonb; m menu_items; s numeric:=0; t numeric;
begin
  select restaurant_id into r from dining_tables where id=p_table for update;
  if r is null or not is_live(r) then raise exception 'Ordering is unavailable'; end if;
  if jsonb_array_length(p_items) not between 1 and 50 then raise exception 'Invalid cart'; end if;
  if (select count(*) from orders where table_id=p_table and created_at>now()-interval '5 minutes')>=10
    then raise exception 'Too many orders, please call staff'; end if;
  insert into orders(restaurant_id,table_id,note) values(r,p_table,left(p_note,300)) returning id into o;
  for x in select * from jsonb_array_elements(p_items) loop
    select * into m from menu_items where id=(x->>'id')::uuid and restaurant_id=r and available;
    if m.id is null then raise exception 'An item is no longer available'; end if;
    insert into order_items(restaurant_id,order_id,name,price,qty,note) values(r,o,m.name,m.price,(x->>'qty')::int,left(x->>'note',200));
    s:=s+m.price*(x->>'qty')::int;
  end loop;
  select round(s*tax_percent/100,2) into t from restaurants where id=r;
  update orders set subtotal=s,tax=t,total=s+t where id=o;
  return o;
end $$;

create function order_status(p_id uuid) returns json language sql stable security definer set search_path=public as
$$ select json_build_object('no',o.order_no,'status',o.status,'total',o.total,'table',d.number)
   from orders o join dining_tables d on d.id=o.table_id where o.id=p_id $$;
grant execute on function table_info, place_order, order_status to anon, authenticated;
