create table trial_claims(restaurant_id uuid primary key, phone text unique not null, user_id uuid unique not null);
alter table trial_claims enable row level security;
revoke all on trial_claims from anon, authenticated;

create or replace function guard_restaurant() returns trigger language plpgsql as $$ begin
  if current_user in ('anon','authenticated') and not is_super_admin() and
     (new.id,new.slug,new.is_enabled,new.trial_used,new.bill_seq) is distinct from (old.id,old.slug,old.is_enabled,old.trial_used,old.bill_seq)
  then raise exception 'Only super admin can change these fields'; end if;
  return new; end $$;

create function generate_code(p_rid uuid, p_plan text, p_amount numeric, p_ref text) returns text language plpgsql security definer set search_path=public as $$
declare c text := upper(substr(replace(gen_random_uuid()::text,'-',''),1,16));
begin
  if not is_super_admin() then raise exception 'Not allowed'; end if;
  if p_amount is null or p_amount<0 then raise exception 'Enter the amount received'; end if;
  if p_plan='trial' and (p_amount<>19 or (select trial_used from restaurants where id=p_rid)) then raise exception 'Trial needs ₹19 and can be used once'; end if;
  insert into activation_codes(code_hash,restaurant_id,plan,expires_at) values(encode(sha256(convert_to(c,'UTF8')),'hex'),p_rid,p_plan,now()+interval '7 days');
  insert into payments(restaurant_id,amount,reference) values(p_rid,p_amount,p_ref);
  return c;
end $$;

create function activate(p_rid uuid, p_code text) returns void language plpgsql security definer set search_path=public as $$
declare a activation_codes; r restaurants; ph text; base timestamptz;
begin
  if not has_role(p_rid,'{owner}') then raise exception 'Not allowed'; end if;
  select * into r from restaurants where id=p_rid for update;
  select * into a from activation_codes where code_hash=encode(sha256(convert_to(upper(trim(p_code)),'UTF8')),'hex') for update;
  if a.code_hash is null or a.restaurant_id<>p_rid or a.used_at is not null or a.expires_at<now() then raise exception 'Invalid or expired code'; end if;
  if exists(select 1 from subscriptions where restaurant_id=p_rid and plan='lifetime') then raise exception 'Lifetime plan already active'; end if;
  if a.plan='trial' then
    ph := right(regexp_replace(coalesce(r.phone,''),'\D','','g'),10);
    if length(ph)<>10 or r.trial_used or exists(select 1 from subscriptions where restaurant_id=p_rid)
       or exists(select 1 from trial_claims where phone=ph or user_id=auth.uid()) then raise exception 'Trial not available'; end if;
    insert into trial_claims values(p_rid,ph,auth.uid());
    update restaurants set trial_used=true where id=p_rid;
  end if;
  select greatest(now(),coalesce(max(expires_at),now())) into base from subscriptions where restaurant_id=p_rid;
  insert into subscriptions(restaurant_id,plan,expires_at) values(p_rid,a.plan,
    case a.plan when 'trial' then base+interval '3 days' when 'monthly' then base+interval '30 days' when 'yearly' then base+interval '365 days' end);
  update activation_codes set used_at=now() where code_hash=a.code_hash;
end $$;
