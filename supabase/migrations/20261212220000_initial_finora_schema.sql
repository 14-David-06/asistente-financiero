begin;

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text,
  currency_code text not null default 'COP'
    check (currency_code ~ '^[A-Z]{3}$'),
  created_at timestamptz not null default pg_catalog.now(),
  updated_at timestamptz not null default pg_catalog.now()
);

create table public.accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  name text not null check (length(btrim(name)) > 0),
  account_type text not null
    check (account_type in ('cash', 'checking', 'savings', 'credit_card', 'investment', 'other')),
  institution text,
  currency_code text not null default 'COP'
    check (currency_code ~ '^[A-Z]{3}$'),
  opening_balance numeric(14, 2) not null default 0,
  is_archived boolean not null default false,
  created_at timestamptz not null default pg_catalog.now(),
  updated_at timestamptz not null default pg_catalog.now(),
  unique (user_id, id)
);

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  name text not null check (length(btrim(name)) > 0),
  kind text not null check (kind in ('income', 'expense')),
  color text not null default '#64856A'
    check (color ~ '^#[[:xdigit:]]{6}$'),
  icon text,
  created_at timestamptz not null default pg_catalog.now(),
  unique (user_id, id),
  unique (user_id, kind, name)
);

create table public.transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  account_id uuid not null,
  destination_account_id uuid,
  category_id uuid,
  transaction_type text not null
    check (transaction_type in ('income', 'expense', 'transfer')),
  description text not null check (length(btrim(description)) > 0),
  amount numeric(14, 2) not null check (amount > 0),
  currency_code text not null default 'COP'
    check (currency_code ~ '^[A-Z]{3}$'),
  transaction_date date not null default current_date,
  notes text,
  created_at timestamptz not null default pg_catalog.now(),
  updated_at timestamptz not null default pg_catalog.now(),
  foreign key (user_id, account_id)
    references public.accounts (user_id, id) on delete restrict,
  foreign key (user_id, destination_account_id)
    references public.accounts (user_id, id) on delete restrict,
  foreign key (user_id, category_id)
    references public.categories (user_id, id) on delete restrict,
  check (
    (
      transaction_type = 'transfer'
      and destination_account_id is not null
      and destination_account_id <> account_id
      and category_id is null
    )
    or (
      transaction_type in ('income', 'expense')
      and destination_account_id is null
    )
  )
);

create table public.budgets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  category_id uuid not null,
  name text not null check (length(btrim(name)) > 0),
  amount_limit numeric(14, 2) not null check (amount_limit > 0),
  currency_code text not null default 'COP'
    check (currency_code ~ '^[A-Z]{3}$'),
  period_type text not null
    check (period_type in ('weekly', 'monthly', 'quarterly', 'yearly', 'custom')),
  period_start date not null,
  period_end date not null,
  created_at timestamptz not null default pg_catalog.now(),
  updated_at timestamptz not null default pg_catalog.now(),
  foreign key (user_id, category_id)
    references public.categories (user_id, id) on delete cascade,
  check (period_start <= period_end),
  unique (user_id, category_id, period_start)
);

create table public.savings_goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  name text not null check (length(btrim(name)) > 0),
  description text,
  target_amount numeric(14, 2) not null check (target_amount > 0),
  currency_code text not null default 'COP'
    check (currency_code ~ '^[A-Z]{3}$'),
  target_date date,
  status text not null default 'active'
    check (status in ('active', 'paused', 'completed', 'archived')),
  created_at timestamptz not null default pg_catalog.now(),
  updated_at timestamptz not null default pg_catalog.now(),
  unique (user_id, id)
);

create table public.goal_contributions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  goal_id uuid not null,
  amount numeric(14, 2) not null check (amount > 0),
  contribution_date date not null default current_date,
  note text,
  created_at timestamptz not null default pg_catalog.now(),
  foreign key (user_id, goal_id)
    references public.savings_goals (user_id, id) on delete cascade
);

create index transactions_user_date_idx
  on public.transactions (user_id, transaction_date desc);
create index transactions_user_category_date_idx
  on public.transactions (user_id, category_id, transaction_date desc);
create index transactions_user_account_date_idx
  on public.transactions (user_id, account_id, transaction_date desc);
create index budgets_user_period_idx
  on public.budgets (user_id, period_start, period_end);
create index savings_goals_user_status_idx
  on public.savings_goals (user_id, status);
create index goal_contributions_user_goal_date_idx
  on public.goal_contributions (user_id, goal_id, contribution_date desc);

create function public.create_default_cash_account()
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

create trigger profiles_create_default_cash_account
after insert on public.profiles
for each row execute function public.create_default_cash_account();

create function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := pg_catalog.now();
  return new;
end;
$$;

create trigger profiles_set_updated_at
before update on public.profiles
for each row execute function public.set_updated_at();

create trigger accounts_set_updated_at
before update on public.accounts
for each row execute function public.set_updated_at();

create trigger transactions_set_updated_at
before update on public.transactions
for each row execute function public.set_updated_at();

create trigger budgets_set_updated_at
before update on public.budgets
for each row execute function public.set_updated_at();

create trigger savings_goals_set_updated_at
before update on public.savings_goals
for each row execute function public.set_updated_at();

create function public.validate_transaction()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  source_currency text;
  destination_currency text;
  category_kind text;
begin
  select account.currency_code
    into source_currency
    from public.accounts as account
    where account.id = new.account_id and account.user_id = new.user_id;

  if source_currency is distinct from new.currency_code then
    raise exception 'Transaction currency must match the source account currency';
  end if;

  if new.transaction_type = 'transfer' then
    select account.currency_code
      into destination_currency
      from public.accounts as account
      where account.id = new.destination_account_id and account.user_id = new.user_id;

    if source_currency is distinct from destination_currency then
      raise exception 'Transfers between accounts must use the same currency';
    end if;
  elsif new.category_id is not null then
    select category.kind
      into category_kind
      from public.categories as category
      where category.id = new.category_id and category.user_id = new.user_id;

    if category_kind is distinct from new.transaction_type then
      raise exception 'Transaction type must match its category type';
    end if;
  end if;

  return new;
end;
$$;

create trigger transactions_validate
before insert or update on public.transactions
for each row execute function public.validate_transaction();

create function public.validate_budget_category()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  category_kind text;
begin
  select category.kind
    into category_kind
    from public.categories as category
    where category.id = new.category_id and category.user_id = new.user_id;

  if category_kind is distinct from 'expense' then
    raise exception 'Budgets can only use expense categories';
  end if;

  return new;
end;
$$;

create trigger budgets_validate_category
before insert or update on public.budgets
for each row execute function public.validate_budget_category();

create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name)
  values (
    new.id,
    nullif(new.raw_user_meta_data ->> 'full_name', '')
  );

  insert into public.categories (user_id, name, kind, color, icon)
  values
    (new.id, 'Salario', 'income', '#64856A', 'briefcase'),
    (new.id, 'Otros ingresos', 'income', '#8AA77A', 'plus'),
    (new.id, 'Alimentación', 'expense', '#D6A75D', 'shopping-bag'),
    (new.id, 'Transporte', 'expense', '#7192A6', 'car'),
    (new.id, 'Vivienda', 'expense', '#9B7EA8', 'home'),
    (new.id, 'Salud', 'expense', '#C87979', 'heart'),
    (new.id, 'Educación', 'expense', '#6D8DB3', 'book'),
    (new.id, 'Entretenimiento', 'expense', '#D08B5B', 'sparkles'),
    (new.id, 'Otros gastos', 'expense', '#8B958C', 'more-horizontal');

  return new;
end;
$$;

create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

insert into public.profiles (id, full_name)
select auth_user.id, nullif(auth_user.raw_user_meta_data ->> 'full_name', '')
from auth.users as auth_user
on conflict (id) do nothing;

insert into public.categories (user_id, name, kind, color, icon)
select profile.id, defaults.name, defaults.kind, defaults.color, defaults.icon
from public.profiles as profile
cross join (
  values
    ('Salario', 'income', '#64856A', 'briefcase'),
    ('Otros ingresos', 'income', '#8AA77A', 'plus'),
    ('Alimentación', 'expense', '#D6A75D', 'shopping-bag'),
    ('Transporte', 'expense', '#7192A6', 'car'),
    ('Vivienda', 'expense', '#9B7EA8', 'home'),
    ('Salud', 'expense', '#C87979', 'heart'),
    ('Educación', 'expense', '#6D8DB3', 'book'),
    ('Entretenimiento', 'expense', '#D08B5B', 'sparkles'),
    ('Otros gastos', 'expense', '#8B958C', 'more-horizontal')
) as defaults(name, kind, color, icon)
on conflict (user_id, kind, name) do nothing;

alter table public.profiles enable row level security;
alter table public.accounts enable row level security;
alter table public.categories enable row level security;
alter table public.transactions enable row level security;
alter table public.budgets enable row level security;
alter table public.savings_goals enable row level security;
alter table public.goal_contributions enable row level security;

create policy "Users can view their own profile"
  on public.profiles for select to authenticated
  using ((select auth.uid()) = id);

create policy "Users can update their own profile"
  on public.profiles for update to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

create policy "Users can manage their own accounts"
  on public.accounts for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can manage their own categories"
  on public.categories for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can manage their own transactions"
  on public.transactions for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can manage their own budgets"
  on public.budgets for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can manage their own savings goals"
  on public.savings_goals for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can manage their own goal contributions"
  on public.goal_contributions for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

grant usage on schema public to authenticated;
grant select, update on public.profiles to authenticated;
grant select, insert, update, delete
  on public.accounts, public.categories, public.transactions, public.budgets,
     public.savings_goals, public.goal_contributions
  to authenticated;

commit;
