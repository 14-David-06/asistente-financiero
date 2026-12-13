begin;

alter table public.categories
  drop constraint if exists categories_color_check;

alter table public.categories
  add constraint categories_color_check
  check (color ~ '^#[[:xdigit:]]{6}$');

commit;
