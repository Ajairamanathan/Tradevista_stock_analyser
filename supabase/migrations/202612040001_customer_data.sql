create table if not exists public.profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null default '',
  phone text not null default '',
  country text not null default 'US' check (country ~ '^[A-Z]{2}$'),
  preferred_market text not null default 'global' check (preferred_market in ('india', 'global')),
  preferred_currency text not null default 'USD' check (preferred_currency in ('INR', 'USD', 'GBP', 'JPY', 'EUR')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.customer_data (
  user_id uuid primary key references auth.users (id) on delete cascade,
  watchlists jsonb not null default '[]'::jsonb,
  active_watchlist_id text not null default 'main',
  favorites jsonb not null default '[]'::jsonb,
  saved_filters jsonb not null default '[]'::jsonb,
  recent_stock_symbols jsonb not null default '[]'::jsonb,
  preferences jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
alter table public.customer_data enable row level security;

drop policy if exists "Users read own profile" on public.profiles;
create policy "Users read own profile"
  on public.profiles for select
  using ((select auth.uid()) = user_id);

drop policy if exists "Users insert own profile" on public.profiles;
create policy "Users insert own profile"
  on public.profiles for insert
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users update own profile" on public.profiles;
create policy "Users update own profile"
  on public.profiles for update
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users read own customer data" on public.customer_data;
create policy "Users read own customer data"
  on public.customer_data for select
  using ((select auth.uid()) = user_id);

drop policy if exists "Users insert own customer data" on public.customer_data;
create policy "Users insert own customer data"
  on public.customer_data for insert
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users update own customer data" on public.customer_data;
create policy "Users update own customer data"
  on public.customer_data for update
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create or replace function public.handle_new_nexus_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  user_country text;
begin
  user_country := upper(coalesce(new.raw_user_meta_data ->> 'country', 'US'));
  if user_country !~ '^[A-Z]{2}$' then
    user_country := 'US';
  end if;

  insert into public.profiles (user_id, full_name, phone, country, preferred_market, preferred_currency)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    coalesce(new.raw_user_meta_data ->> 'phone', ''),
    user_country,
    case when user_country = 'IN' then 'india' else 'global' end,
    case user_country when 'IN' then 'INR' when 'GB' then 'GBP' when 'JP' then 'JPY' when 'DE' then 'EUR' else 'USD' end
  )
  on conflict (user_id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created_nexus on auth.users;
create trigger on_auth_user_created_nexus
  after insert on auth.users
  for each row execute procedure public.handle_new_nexus_user();
