-- دوای schema.sql لە SQL Editor جێبەجێی بکە
alter table public.cash_shifts
  add column if not exists staff_name text,
  add column if not exists period text check (period in ('ڕۆژ','شەو')),
  add column if not exists note text;
create unique index if not exists one_open_shift on public.cash_shifts ((true)) where closed_at is null;

create table if not exists public.shift_entries (
  id uuid primary key default gen_random_uuid(),
  shift_id uuid not null references public.cash_shifts(id) on delete cascade,
  item text not null,
  brand text,
  profit numeric(14,2) not null,
  created_at timestamptz not null default now()
);
create table if not exists public.cash_moves (
  id uuid primary key default gen_random_uuid(),
  direction text not null check (direction in ('in','out')),
  amount numeric(14,2) not null check (amount > 0),
  staff_name text not null,
  note text,
  created_at timestamptz not null default now()
);

create or replace function public.is_member() returns boolean
language sql stable security definer set search_path = public as
$$ select exists(select 1 from public.profiles where id = auth.uid()) $$;

do $$ declare t text; begin
  foreach t in array array['cash_shifts','shift_entries','cash_moves'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists members on public.%I', t);
    execute format('create policy members on public.%I for all to authenticated using (public.is_member()) with check (public.is_member())', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;

-- پێشتر دوو بەکارهێنەر لە Authentication > Users دروست بکە، ئیمەیڵەکان بگۆڕە
insert into public.profiles (id, full_name, role)
select id, email, 'partner' from auth.users
where email in ('shkow@example.com','karzan@example.com')
on conflict (id) do nothing;
