begin;

create or replace function public.create_default_cash_account()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.accounts (user_id, name, account_type, currency_code)
  values (new.id, 'Efectivo', 'cash', new.currency_code);

  return new;
end;
$$;

drop trigger if exists profiles_create_default_cash_account on public.profiles;
create trigger profiles_create_default_cash_account
after insert on public.profiles
for each row execute function public.create_default_cash_account();

insert into public.accounts (user_id, name, account_type, currency_code)
select profile.id, 'Efectivo', 'cash', profile.currency_code
from public.profiles as profile
where not exists (
  select 1
  from public.accounts as account
  where account.user_id = profile.id
    and account.is_archived = false
);

commit;
