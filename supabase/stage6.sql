alter table restaurants add column bill_seq int not null default 0;
alter table orders add column bill_no int;
create function set_bill_no() returns trigger language plpgsql security definer set search_path=public as $$
begin
  if new.status='accepted' and new.bill_no is null then
    update restaurants set bill_seq=bill_seq+1 where id=new.restaurant_id returning bill_seq into new.bill_no;
  end if;
  return new;
end $$;
create trigger bill before update on orders for each row execute function set_bill_no();

create function get_bill(p_id uuid) returns json language sql stable security definer set search_path=public as $$
  select json_build_object('no',o.bill_no,'date',o.created_at,'table',d.number,'subtotal',o.subtotal,'tax',o.tax,'rate',o.tax_rate,
    'discount',o.discount,'total',o.total,'status',o.status,
    'items',(select json_agg(json_build_object('name',name,'qty',qty,'price',price)) from order_items where order_id=o.id),
    'r',json_build_object('name',r.name,'logo',r.logo_url,'address',r.address,'phone',r.phone,'review',r.review_url,'footer',r.theme->>'footer','color',r.theme->>'brand'))
  from orders o join restaurants r on r.id=o.restaurant_id join dining_tables d on d.id=o.table_id
  where o.id=p_id and o.bill_no is not null $$;
create or replace function order_status(p_id uuid) returns json language sql stable security definer set search_path=public as
$$ select json_build_object('id',o.id,'no',o.order_no,'status',o.status,'total',o.total,'table',d.number)
   from orders o join dining_tables d on d.id=o.table_id where o.id=p_id $$;
grant execute on function get_bill to anon, authenticated;
