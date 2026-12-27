create table platform(id int primary key default 1 check(id=1), pay_qr text);
insert into platform default values;
create table payment_requests(id uuid primary key default gen_random_uuid(), restaurant_id uuid not null references restaurants on delete cascade,
  plan text not null check(plan in('trial','monthly','yearly','lifetime')), months int not null default 1 check(months between 1 and 12),
  amount numeric(10,2) not null check(amount>0), txn_id text unique not null check(length(txn_id)>=6), shot text not null,
  status text not null default 'pending' check(status in('pending','confirmed','sent','rejected','used')), pass_key text, created_at timestamptz default now());
alter table platform enable row level security; alter table payment_requests enable row level security;
revoke all on platform, payment_requests from anon, authenticated;
grant select,update on platform to authenticated; grant select,insert,update on payment_requests to authenticated;
create policy r on platform for select to authenticated using(true);
create policy w on platform for update using(is_super_admin());
create policy a on payment_requests for all using(is_super_admin()) with check(is_super_admin());
create policy o_read on payment_requests for select using(has_role(restaurant_id,'{owner}'));
create policy o_add on payment_requests for insert with check(has_role(restaurant_id,'{owner}') and status='pending' and pass_key is null);
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values('proofs','proofs',false,3145728,'{image/jpeg,image/png,image/webp}');
create policy proofs on storage.objects for all to authenticated
  using(bucket_id='proofs' and (is_super_admin() or exists(select 1 from members where user_id=auth.uid() and role='owner' and restaurant_id::text=split_part(name,'/',1))))
  with check(bucket_id='proofs' and (is_super_admin() or exists(select 1 from members where user_id=auth.uid() and role='owner' and restaurant_id::text=split_part(name,'/',1))));
alter table activation_codes add column months int not null default 1;
create function make_pass(p_req uuid, p_plan text, p_months int) returns text language plpgsql security definer set search_path=public as $$
declare q payment_requests; k text;
begin
  if not is_super_admin() then raise exception 'Not allowed'; end if;
  select * into q from payment_requests where id=p_req and status='confirmed' for update;
  if q.id is null then raise exception 'Confirm the payment first'; end if;
  k := generate_code(q.restaurant_id,p_plan,q.amount,q.txn_id);
  update activation_codes set months=case when p_plan='monthly' then least(greatest(p_months,1),12) else 1 end
   where code_hash=encode(sha256(convert_to(k,'UTF8')),'hex');
  return k;
end $$;
create function after_use() returns trigger language plpgsql security definer set search_path=public as $$ begin
  update subscriptions set expires_at=expires_at+(new.months-1)*interval '30 days'
   where id=(select id from subscriptions where restaurant_id=new.restaurant_id order by expires_at desc nulls first limit 1);
  update payment_requests set status='used', pass_key=null where encode(sha256(convert_to(pass_key,'UTF8')),'hex')=new.code_hash;
  return new; end $$;
create trigger used after update of used_at on activation_codes for each row execute function after_use();
