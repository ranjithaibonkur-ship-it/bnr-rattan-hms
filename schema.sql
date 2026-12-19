-- BNR RATTAN HMS: production-oriented starter schema for Supabase/PostgreSQL.
-- Run in a NEW Supabase project after reviewing. Never put the service-role key in the app.
create extension if not exists pgcrypto;

create type public.app_role as enum ('owner','staff','resident');
create type public.record_status as enum ('active','inactive');
create type public.payment_status as enum ('pending','partial','paid','reversed');
create type public.complaint_status as enum ('open','in_progress','resolved','closed');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  role public.app_role not null default 'resident',
  resident_id uuid,
  staff_id uuid,
  created_at timestamptz not null default now()
);

create table public.residents (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  phone text not null,
  email text,
  emergency_contact_name text,
  emergency_contact_phone text,
  joining_date date not null default current_date,
  status public.record_status not null default 'active',
  created_at timestamptz not null default now()
);

create table public.rooms (
  id uuid primary key default gen_random_uuid(),
  room_number text not null unique,
  floor text,
  sharing_type text not null check (sharing_type in ('1-sharing','2-sharing','3-sharing','4-sharing')),
  monthly_rent numeric(10,2) not null default 0 check (monthly_rent >= 0),
  active boolean not null default true
);

create table public.beds (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms(id),
  bed_label text not null,
  active boolean not null default true,
  unique(room_id, bed_label)
);

create table public.allocations (
  id uuid primary key default gen_random_uuid(),
  resident_id uuid not null references public.residents(id),
  bed_id uuid not null references public.beds(id),
  start_date date not null default current_date,
  end_date date,
  monthly_rent numeric(10,2) not null check (monthly_rent >= 0),
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  check (end_date is null or end_date >= start_date)
);
create unique index one_active_resident_per_bed
  on public.allocations(bed_id) where end_date is null;
create unique index one_active_bed_per_resident
  on public.allocations(resident_id) where end_date is null;

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  resident_id uuid not null references public.residents(id),
  billing_month date not null,
  due_amount numeric(10,2) not null check (due_amount >= 0),
  paid_amount numeric(10,2) not null default 0 check (paid_amount >= 0),
  paid_at timestamptz,
  method text check (method in ('cash','upi','bank_transfer','other')),
  reference text,
  status public.payment_status not null default 'pending',
  recorded_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);

create table public.expenses (
  id uuid primary key default gen_random_uuid(),
  expense_date date not null default current_date,
  category text not null,
  description text,
  amount numeric(10,2) not null check (amount > 0),
  receipt_url text,
  recorded_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);

create table public.complaints (
  id uuid primary key default gen_random_uuid(),
  resident_id uuid not null references public.residents(id),
  category text not null,
  description text not null,
  priority text not null default 'normal' check (priority in ('low','normal','high','urgent')),
  status public.complaint_status not null default 'open',
  assigned_staff uuid references public.profiles(id),
  resolution_notes text,
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);

create table public.staff (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  phone text not null,
  job_role text not null,
  status public.record_status not null default 'active',
  created_at timestamptz not null default now()
);

create table public.food_menu (
  id uuid primary key default gen_random_uuid(),
  menu_date date not null,
  breakfast text,
  lunch text,
  dinner text,
  published boolean not null default false,
  created_by uuid references auth.users(id),
  unique(menu_date)
);

create table public.announcements (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  message text not null,
  audience text not null default 'all',
  published boolean not null default false,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);

create table public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor uuid references auth.users(id),
  action text not null,
  entity_type text not null,
  entity_id text,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- Role helper. Profiles are created/managed by trusted onboarding, not public self-role selection.
create or replace function public.current_role()
returns public.app_role language sql stable security definer
set search_path = public
as $$
  select role from public.profiles where id = auth.uid()
$$;

create or replace function public.is_owner()
returns boolean language sql stable security definer
set search_path = public
as $$
  select coalesce(public.current_role() = 'owner', false)
$$;

create or replace function public.my_resident_id()
returns uuid language sql stable security definer
set search_path = public
as $$
  select resident_id from public.profiles where id = auth.uid()
$$;

alter table public.profiles enable row level security;
alter table public.residents enable row level security;
alter table public.rooms enable row level security;
alter table public.beds enable row level security;
alter table public.allocations enable row level security;
alter table public.payments enable row level security;
alter table public.expenses enable row level security;
alter table public.complaints enable row level security;
alter table public.staff enable row level security;
alter table public.food_menu enable row level security;
alter table public.announcements enable row level security;
alter table public.audit_logs enable row level security;

-- Profiles: users can read their own profile; owner can manage all profiles.
create policy "profile self read" on public.profiles for select using (id = auth.uid() or public.is_owner());
create policy "owner manage profiles" on public.profiles for all using (public.is_owner()) with check (public.is_owner());

-- Residents: owner full; resident reads own row; staff sees limited records only via future views/RPC.
create policy "owner manages residents" on public.residents for all using (public.is_owner()) with check (public.is_owner());
create policy "resident reads own resident record" on public.residents for select using (id = public.my_resident_id());

-- Rooms and beds: owner manages; signed-in users can see active inventory (vacancy only, not occupant identity).
create policy "owner manages rooms" on public.rooms for all using (public.is_owner()) with check (public.is_owner());
create policy "signed in reads active rooms" on public.rooms for select using (auth.uid() is not null and active);
create policy "owner manages beds" on public.beds for all using (public.is_owner()) with check (public.is_owner());
create policy "signed in reads active beds" on public.beds for select using (auth.uid() is not null and active);

-- Allocations: owner full; resident reads own allocation only.
create policy "owner manages allocations" on public.allocations for all using (public.is_owner()) with check (public.is_owner());
create policy "resident reads own allocations" on public.allocations for select using (resident_id = public.my_resident_id());

-- Payments: owner full; resident reads own only. Residents cannot create/alter payment records.
create policy "owner manages payments" on public.payments for all using (public.is_owner()) with check (public.is_owner());
create policy "resident reads own payments" on public.payments for select using (resident_id = public.my_resident_id());

-- Expenses and audit logs are owner-only.
create policy "owner manages expenses" on public.expenses for all using (public.is_owner()) with check (public.is_owner());
create policy "owner reads audit logs" on public.audit_logs for select using (public.is_owner());
create policy "authenticated audit insert" on public.audit_logs for insert with check (actor = auth.uid());

-- Complaints: residents read/create own; owner full; staff may read assigned complaints and update status fields.
create policy "owner manages complaints" on public.complaints for all using (public.is_owner()) with check (public.is_owner());
create policy "resident reads own complaints" on public.complaints for select using (resident_id = public.my_resident_id());
create policy "resident creates own complaints" on public.complaints for insert with check (resident_id = public.my_resident_id());
create policy "staff reads assigned complaints" on public.complaints for select using (
  public.current_role() = 'staff' and assigned_staff = auth.uid()
);
create policy "staff updates assigned complaints" on public.complaints for update using (
  public.current_role() = 'staff' and assigned_staff = auth.uid()
) with check (
  public.current_role() = 'staff' and assigned_staff = auth.uid()
);

-- Staff directory owner-only; food menu and published announcements visible to authenticated users.
create policy "owner manages staff" on public.staff for all using (public.is_owner()) with check (public.is_owner());
create policy "owner manages food menu" on public.food_menu for all using (public.is_owner()) with check (public.is_owner());
create policy "users read published food menu" on public.food_menu for select using (auth.uid() is not null and published);
create policy "owner manages announcements" on public.announcements for all using (public.is_owner()) with check (public.is_owner());
create policy "users read published announcements" on public.announcements for select using (auth.uid() is not null and published);

-- IMPORTANT SETUP:
-- 1) Create the first owner using Supabase Auth.
-- 2) Insert their profiles row using the SQL editor with role='owner'.
-- 3) Create resident accounts through a trusted admin workflow and link profiles.resident_id.
-- 4) Never allow public sign-up to choose the owner/staff role.
-- 5) Review all RLS policies and test with separate owner, staff and resident accounts before production.
