alter table orders add column eta_minutes int check(eta_minutes between 1 and 240);
create function set_eta(p_id uuid, p_min int) returns void language plpgsql security definer set search_path=public as $$
begin
  update orders set eta_minutes=p_min where id=p_id and is_live(restaurant_id) and has_role(restaurant_id,'{owner,manager,counter}');
  if not found then raise exception 'Not allowed'; end if;
end $$;
create or replace function order_status(p_id uuid) returns json language sql stable security definer set search_path=public as
$$ select json_build_object('id',o.id,'no',o.order_no,'status',o.status,'total',o.total,'table',d.number,'eta',o.eta_minutes)
   from orders o join dining_tables d on d.id=o.table_id where o.id=p_id $$;
