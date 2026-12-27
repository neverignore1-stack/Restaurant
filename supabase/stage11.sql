do $$ begin execute replace(pg_get_functiondef('generate_code(uuid,text,numeric,text)'::regprocedure),'19','29'); end $$;
create function set_price() returns trigger language plpgsql as $$ begin
  if new.plan<>'monthly' then new.months:=1; end if;
  new.amount := case new.plan when 'trial' then 29 when 'monthly' then 299*new.months when 'yearly' then 2999 else 4999 end;
  return new; end $$;
create trigger price before insert on payment_requests for each row execute function set_price();
