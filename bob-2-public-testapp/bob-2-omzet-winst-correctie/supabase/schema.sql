create extension if not exists "pgcrypto";

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  full_name text,
  business_name text,
  legal_form text default 'Eenmanszaak',
  vat_number text,
  kvk_number text,
  iban text,
  payment_term integer default 14,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.receipts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  date date not null default current_date,
  supplier text not null,
  amount numeric(12,2) not null default 0,
  vat numeric(12,2) not null default 0,
  category text not null default 'Overig',
  file_path text,
  file_name text,
  checked boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.invoices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  client text not null,
  email text,
  description text not null default 'Werkzaamheden',
  amount numeric(12,2) not null default 0,
  vat_rate numeric(5,2) not null default 21,
  customer_type text not null default 'Zakelijke entiteit',
  status text not null default 'Concept',
  sent boolean not null default false,
  source text not null default 'Handmatig',
  file_path text,
  file_name text,
  checked boolean not null default true,
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
alter table public.receipts enable row level security;
alter table public.invoices enable row level security;

create policy "Users can read their own profile"
on public.profiles for select
using (auth.uid() = id);

create policy "Users can insert their own profile"
on public.profiles for insert
with check (auth.uid() = id);

create policy "Users can update their own profile"
on public.profiles for update
using (auth.uid() = id)
with check (auth.uid() = id);

create policy "Users can manage their own receipts"
on public.receipts for all
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

create policy "Users can manage their own invoices"
on public.invoices for all
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name)
  values (new.id, new.email, coalesce(new.raw_user_meta_data->>'full_name', ''))
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute procedure public.handle_new_user();

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('receipts', 'receipts', false, 10485760, array['image/png', 'image/jpeg', 'image/webp', 'application/pdf'])
on conflict (id) do update set public = false;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('invoices', 'invoices', false, 10485760, array['image/png', 'image/jpeg', 'image/webp', 'application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'])
on conflict (id) do update set public = false;

create policy "Users can upload own receipt files"
on storage.objects for insert
with check (bucket_id = 'receipts' and auth.uid()::text = (storage.foldername(name))[1]);

create policy "Users can read own receipt files"
on storage.objects for select
using (bucket_id = 'receipts' and auth.uid()::text = (storage.foldername(name))[1]);

create policy "Users can delete own receipt files"
on storage.objects for delete
using (bucket_id = 'receipts' and auth.uid()::text = (storage.foldername(name))[1]);

create policy "Users can upload own invoice files"
on storage.objects for insert
with check (bucket_id = 'invoices' and auth.uid()::text = (storage.foldername(name))[1]);

create policy "Users can read own invoice files"
on storage.objects for select
using (bucket_id = 'invoices' and auth.uid()::text = (storage.foldername(name))[1]);

create policy "Users can delete own invoice files"
on storage.objects for delete
using (bucket_id = 'invoices' and auth.uid()::text = (storage.foldername(name))[1]);
