begin;

create table public.recurring_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  account_id uuid not null,
  category_id uuid not null,
  transaction_type text not null check (transaction_type in ('income', 'expense')),
  description text not null check (length(btrim(description)) > 0),
  amount numeric(14, 2) not null check (amount > 0),
  currency_code text not null check (currency_code ~ '^[A-Z]{3}$'),
  frequency text not null check (frequency in ('weekly', 'monthly', 'yearly')),
  start_date date not null,
  next_due_date date not null,
  notes text,
  is_active boolean not null default true,
  created_at timestamptz not null default pg_catalog.now(),
  updated_at timestamptz not null default pg_catalog.now(),
  foreign key (user_id, account_id)
    references public.accounts (user_id, id) on delete restrict,
  foreign key (user_id, category_id)
    references public.categories (user_id, id) on delete restrict,
  check (next_due_date >= start_date),
  unique (user_id, id)
);

alter table public.transactions
  add column recurring_rule_id uuid
    references public.recurring_transactions (id) on delete set null,
  add column recurrence_due_date date,
  add constraint transactions_recurring_occurrence_unique
    unique (recurring_rule_id, recurrence_due_date),
  add constraint transactions_recurring_date_required
    check (recurring_rule_id is null or recurrence_due_date is not null);

create index recurring_transactions_user_due_idx
  on public.recurring_transactions (user_id, is_active, next_due_date);

create trigger recurring_transactions_set_updated_at
before update on public.recurring_transactions
for each row execute function public.set_updated_at();

alter table public.recurring_transactions enable row level security;

create policy "Users can manage their own recurring transactions"
  on public.recurring_transactions for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

grant select, insert, update, delete
  on public.recurring_transactions to authenticated;

create function public.validate_transaction_recurring_rule()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  rule_user_id uuid;
begin
  if new.recurring_rule_id is null then
    return new;
  end if;

  select recurring.user_id
    into rule_user_id
    from public.recurring_transactions as recurring
    where recurring.id = new.recurring_rule_id;

  if rule_user_id is distinct from new.user_id then
    raise exception 'Recurring transaction rule must belong to the transaction owner';
  end if;
  if new.recurrence_due_date is null then
    raise exception 'Recurring transaction occurrence date is required';
  end if;

  return new;
end;
$$;

create trigger transactions_validate_recurring_rule
before insert or update of recurring_rule_id, recurrence_due_date
on public.transactions
for each row execute function public.validate_transaction_recurring_rule();

create function public.register_due_recurring_transactions()
returns integer
language plpgsql
set search_path = ''
as $$
declare
  rule public.recurring_transactions%rowtype;
  due_date date;
  next_date date;
  next_month date;
  last_day date;
  inserted_rows integer;
  total_rows integer := 0;
begin
  for rule in
    select recurring.*
      from public.recurring_transactions as recurring
      where recurring.user_id = (select auth.uid())
        and recurring.is_active
        and recurring.next_due_date <= current_date
      for update
  loop
    due_date := rule.next_due_date;

    while due_date <= current_date loop
      insert into public.transactions (
        user_id,
        account_id,
        category_id,
        transaction_type,
        description,
        amount,
        currency_code,
        transaction_date,
        notes,
        recurring_rule_id,
        recurrence_due_date
      )
      values (
        rule.user_id,
        rule.account_id,
        rule.category_id,
        rule.transaction_type,
        rule.description,
        rule.amount,
        rule.currency_code,
        due_date,
        rule.notes,
        rule.id,
        due_date
      )
      on conflict (recurring_rule_id, recurrence_due_date) do nothing;

      get diagnostics inserted_rows = row_count;
      total_rows := total_rows + inserted_rows;

      if rule.frequency = 'weekly' then
        next_date := due_date + 7;
      elsif rule.frequency = 'monthly' then
        next_month := (
          pg_catalog.date_trunc('month', due_date::timestamp) + interval '1 month'
        )::date;
        last_day := (
          pg_catalog.date_trunc('month', next_month::timestamp) + interval '1 month - 1 day'
        )::date;
        next_date := next_month + least(
          extract(day from rule.start_date)::integer,
          extract(day from last_day)::integer
        ) - 1;
      else
        next_month := pg_catalog.make_date(
          extract(year from due_date)::integer + 1,
          extract(month from due_date)::integer,
          1
        );
        last_day := (
          pg_catalog.date_trunc('month', next_month::timestamp) + interval '1 month - 1 day'
        )::date;
        next_date := next_month + least(
          extract(day from rule.start_date)::integer,
          extract(day from last_day)::integer
        ) - 1;
      end if;

      update public.recurring_transactions
        set next_due_date = next_date
        where id = rule.id;
      due_date := next_date;
    end loop;
  end loop;

  return total_rows;
end;
$$;

revoke all on function public.register_due_recurring_transactions() from public;
grant execute on function public.register_due_recurring_transactions() to authenticated;

commit;
