-- =========================================================
-- ENUMS
-- =========================================================
create type public.app_role as enum ('admin', 'customer');
create type public.account_type as enum ('savings', 'current');
create type public.account_status as enum ('pending', 'active', 'locked', 'closed');
create type public.tx_kind as enum ('deposit','withdraw','transfer_in','transfer_out','interest','fee','loan_credit','adjustment');
create type public.request_kind as enum ('loan','card','support','close_account');
create type public.request_status as enum ('pending','approved','rejected');

-- =========================================================
-- PROFILES
-- =========================================================
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  phone text,
  address text,
  email text,
  last_login_at timestamptz,
  failed_login_count int not null default 0,
  locked_until timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.profiles enable row level security;

-- =========================================================
-- ROLES (separate table — never on profiles)
-- =========================================================
create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  role app_role not null,
  created_at timestamptz not null default now(),
  unique (user_id, role)
);
alter table public.user_roles enable row level security;

create or replace function public.has_role(_user_id uuid, _role app_role)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.user_roles
    where user_id = _user_id and role = _role
  )
$$;

-- =========================================================
-- BANK ACCOUNTS
-- =========================================================
create table public.bank_accounts (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  account_number text not null unique,
  holder_name text not null,
  type account_type not null,
  balance numeric(14,2) not null default 0,
  status account_status not null default 'pending',
  min_balance numeric(14,2) not null default 0,
  interest_rate numeric(6,4) not null default 0,
  overdraft_limit numeric(14,2) not null default 0,
  opened_at timestamptz not null default now(),
  closed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.bank_accounts enable row level security;
create index idx_bank_accounts_owner on public.bank_accounts(owner_id);
create index idx_bank_accounts_status on public.bank_accounts(status);

-- =========================================================
-- TRANSACTIONS
-- =========================================================
create table public.transactions (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references public.bank_accounts(id) on delete cascade,
  kind tx_kind not null,
  amount numeric(14,2) not null,                 -- signed: + inflow, - outflow
  balance_after numeric(14,2) not null,
  counterparty_account_id uuid references public.bank_accounts(id) on delete set null,
  note text,
  created_at timestamptz not null default now()
);
alter table public.transactions enable row level security;
create index idx_tx_account on public.transactions(account_id, created_at desc);

-- =========================================================
-- SERVICE REQUESTS (FIFO loan/card/support/close)
-- =========================================================
create table public.service_requests (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references public.bank_accounts(id) on delete cascade,
  requested_by uuid not null references auth.users(id) on delete cascade,
  kind request_kind not null,
  amount numeric(14,2),
  note text,
  status request_status not null default 'pending',
  decided_by uuid references auth.users(id),
  decided_at timestamptz,
  created_at timestamptz not null default now()
);
alter table public.service_requests enable row level security;
create index idx_requests_status_created on public.service_requests(status, created_at);

-- =========================================================
-- SYSTEM SETTINGS
-- =========================================================
create table public.system_settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id)
);
alter table public.system_settings enable row level security;

-- =========================================================
-- AUDIT LOG
-- =========================================================
create table public.audit_log (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references auth.users(id),
  action text not null,
  target text,
  details jsonb,
  created_at timestamptz not null default now()
);
alter table public.audit_log enable row level security;

-- =========================================================
-- RLS POLICIES
-- =========================================================
-- profiles
create policy "profiles self read" on public.profiles
  for select using (auth.uid() = id or public.has_role(auth.uid(),'admin'));
create policy "profiles self update" on public.profiles
  for update using (auth.uid() = id or public.has_role(auth.uid(),'admin'));
create policy "profiles self insert" on public.profiles
  for insert with check (auth.uid() = id);
create policy "profiles admin delete" on public.profiles
  for delete using (public.has_role(auth.uid(),'admin'));

-- user_roles
create policy "roles self read" on public.user_roles
  for select using (auth.uid() = user_id or public.has_role(auth.uid(),'admin'));
create policy "roles admin write" on public.user_roles
  for all using (public.has_role(auth.uid(),'admin'))
  with check (public.has_role(auth.uid(),'admin'));

-- bank_accounts
create policy "accounts owner read" on public.bank_accounts
  for select using (auth.uid() = owner_id or public.has_role(auth.uid(),'admin'));
create policy "accounts owner insert" on public.bank_accounts
  for insert with check (auth.uid() = owner_id);
create policy "accounts admin update" on public.bank_accounts
  for update using (public.has_role(auth.uid(),'admin'));
create policy "accounts admin delete" on public.bank_accounts
  for delete using (public.has_role(auth.uid(),'admin'));

-- transactions
create policy "tx owner read" on public.transactions
  for select using (
    exists (select 1 from public.bank_accounts a
            where a.id = transactions.account_id
              and (a.owner_id = auth.uid() or public.has_role(auth.uid(),'admin')))
  );
-- no direct insert/update/delete — RPCs only (security definer bypasses RLS)

-- service_requests
create policy "req owner read" on public.service_requests
  for select using (auth.uid() = requested_by or public.has_role(auth.uid(),'admin'));
create policy "req owner insert" on public.service_requests
  for insert with check (
    auth.uid() = requested_by and exists (
      select 1 from public.bank_accounts a where a.id = account_id and a.owner_id = auth.uid()
    )
  );
create policy "req admin update" on public.service_requests
  for update using (public.has_role(auth.uid(),'admin'));

-- system_settings
create policy "settings read auth" on public.system_settings
  for select using (auth.uid() is not null);
create policy "settings admin write" on public.system_settings
  for all using (public.has_role(auth.uid(),'admin'))
  with check (public.has_role(auth.uid(),'admin'));

-- audit_log
create policy "audit admin read" on public.audit_log
  for select using (public.has_role(auth.uid(),'admin'));

-- =========================================================
-- TRIGGERS
-- =========================================================
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, email, phone, address)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name',''),
    new.email,
    new.raw_user_meta_data->>'phone',
    new.raw_user_meta_data->>'address'
  )
  on conflict (id) do nothing;

  -- everyone is a customer by default
  insert into public.user_roles (user_id, role)
  values (new.id, 'customer')
  on conflict do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;

create trigger profiles_touch before update on public.profiles
for each row execute function public.touch_updated_at();
create trigger accounts_touch before update on public.bank_accounts
for each row execute function public.touch_updated_at();

-- =========================================================
-- BANKING RPCs (atomic, security definer)
-- =========================================================
create or replace function public.bank_deposit(_account_id uuid, _amount numeric, _note text default null)
returns public.transactions
language plpgsql
security definer
set search_path = public
as $$
declare
  acc public.bank_accounts;
  new_balance numeric;
  tx public.transactions;
begin
  if _amount is null or _amount <= 0 then raise exception 'Amount must be positive'; end if;
  select * into acc from public.bank_accounts where id = _account_id for update;
  if not found then raise exception 'Account not found'; end if;
  if acc.status <> 'active' then raise exception 'Account is %', acc.status; end if;
  if acc.owner_id <> auth.uid() and not public.has_role(auth.uid(),'admin') then
    raise exception 'Not authorized';
  end if;

  new_balance := acc.balance + _amount;
  update public.bank_accounts set balance = new_balance where id = acc.id;
  insert into public.transactions(account_id, kind, amount, balance_after, note)
  values (acc.id, 'deposit', _amount, new_balance, _note)
  returning * into tx;
  return tx;
end $$;

create or replace function public.bank_withdraw(_account_id uuid, _amount numeric, _note text default null)
returns public.transactions
language plpgsql
security definer
set search_path = public
as $$
declare
  acc public.bank_accounts;
  available numeric;
  new_balance numeric;
  tx public.transactions;
begin
  if _amount is null or _amount <= 0 then raise exception 'Amount must be positive'; end if;
  select * into acc from public.bank_accounts where id = _account_id for update;
  if not found then raise exception 'Account not found'; end if;
  if acc.status <> 'active' then raise exception 'Account is %', acc.status; end if;
  if acc.owner_id <> auth.uid() and not public.has_role(auth.uid(),'admin') then
    raise exception 'Not authorized';
  end if;

  -- savings respects min_balance, current allows overdraft
  if acc.type = 'current' then
    available := acc.balance + acc.overdraft_limit;
  else
    available := acc.balance - acc.min_balance;
  end if;
  if _amount > available then
    raise exception 'Insufficient funds. Available: %', available;
  end if;

  new_balance := acc.balance - _amount;
  update public.bank_accounts set balance = new_balance where id = acc.id;
  insert into public.transactions(account_id, kind, amount, balance_after, note)
  values (acc.id, 'withdraw', -_amount, new_balance, _note)
  returning * into tx;
  return tx;
end $$;

create or replace function public.bank_transfer(_from uuid, _to_number text, _amount numeric, _note text default null)
returns public.transactions
language plpgsql
security definer
set search_path = public
as $$
declare
  from_acc public.bank_accounts;
  to_acc public.bank_accounts;
  available numeric;
  tx_out public.transactions;
begin
  if _amount is null or _amount <= 0 then raise exception 'Amount must be positive'; end if;

  -- lock both rows in stable order to avoid deadlock
  select * into from_acc from public.bank_accounts where id = _from for update;
  if not found then raise exception 'Source account not found'; end if;
  select * into to_acc from public.bank_accounts where account_number = _to_number for update;
  if not found then raise exception 'Destination account not found'; end if;
  if from_acc.id = to_acc.id then raise exception 'Cannot transfer to the same account'; end if;
  if from_acc.status <> 'active' or to_acc.status <> 'active' then
    raise exception 'Both accounts must be active';
  end if;
  if from_acc.owner_id <> auth.uid() and not public.has_role(auth.uid(),'admin') then
    raise exception 'Not authorized';
  end if;

  if from_acc.type = 'current' then
    available := from_acc.balance + from_acc.overdraft_limit;
  else
    available := from_acc.balance - from_acc.min_balance;
  end if;
  if _amount > available then
    raise exception 'Insufficient funds. Available: %', available;
  end if;

  update public.bank_accounts set balance = balance - _amount where id = from_acc.id;
  update public.bank_accounts set balance = balance + _amount where id = to_acc.id;

  insert into public.transactions(account_id, kind, amount, balance_after, counterparty_account_id, note)
  values (from_acc.id, 'transfer_out', -_amount, from_acc.balance - _amount, to_acc.id,
          coalesce(_note, 'Transfer to ' || to_acc.account_number))
  returning * into tx_out;

  insert into public.transactions(account_id, kind, amount, balance_after, counterparty_account_id, note)
  values (to_acc.id, 'transfer_in', _amount, to_acc.balance + _amount, from_acc.id,
          coalesce(_note, 'Transfer from ' || from_acc.account_number));

  return tx_out;
end $$;

create or replace function public.admin_decide_request(_request_id uuid, _approve boolean)
returns public.service_requests
language plpgsql
security definer
set search_path = public
as $$
declare
  req public.service_requests;
  acc public.bank_accounts;
begin
  if not public.has_role(auth.uid(),'admin') then raise exception 'Admins only'; end if;
  select * into req from public.service_requests where id = _request_id for update;
  if not found then raise exception 'Request not found'; end if;
  if req.status <> 'pending' then raise exception 'Already decided'; end if;

  update public.service_requests
    set status = case when _approve then 'approved' else 'rejected' end,
        decided_by = auth.uid(),
        decided_at = now()
    where id = req.id
    returning * into req;

  if _approve then
    if req.kind = 'loan' and req.amount is not null and req.amount > 0 then
      select * into acc from public.bank_accounts where id = req.account_id for update;
      update public.bank_accounts set balance = balance + req.amount where id = acc.id;
      insert into public.transactions(account_id, kind, amount, balance_after, note)
      values (acc.id, 'loan_credit', req.amount, acc.balance + req.amount,
              'Loan disbursement #' || substr(req.id::text,1,8));
    elsif req.kind = 'close_account' then
      update public.bank_accounts set status = 'closed', closed_at = now() where id = req.account_id;
    end if;
  end if;

  insert into public.audit_log(actor_id, action, target, details)
  values (auth.uid(), 'request_' || (case when _approve then 'approved' else 'rejected' end),
          req.id::text, jsonb_build_object('kind', req.kind, 'amount', req.amount));

  return req;
end $$;

create or replace function public.admin_set_account_status(_account_id uuid, _status account_status)
returns public.bank_accounts
language plpgsql
security definer
set search_path = public
as $$
declare acc public.bank_accounts;
begin
  if not public.has_role(auth.uid(),'admin') then raise exception 'Admins only'; end if;
  update public.bank_accounts set status = _status,
    closed_at = case when _status = 'closed' then now() else closed_at end
    where id = _account_id returning * into acc;
  if not found then raise exception 'Account not found'; end if;
  insert into public.audit_log(actor_id, action, target, details)
  values (auth.uid(), 'account_status_' || _status::text, _account_id::text, null);
  return acc;
end $$;

create or replace function public.bootstrap_first_admin()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if exists (select 1 from public.user_roles where role = 'admin') then
    raise exception 'An admin already exists';
  end if;
  if auth.uid() is null then raise exception 'Must be signed in'; end if;
  insert into public.user_roles(user_id, role) values (auth.uid(), 'admin')
    on conflict do nothing;
end $$;

-- =========================================================
-- DEFAULT SYSTEM SETTINGS
-- =========================================================
insert into public.system_settings(key, value) values
  ('currency', '"INR"'::jsonb),
  ('savings_min_balance', '500'::jsonb),
  ('current_min_balance', '1000'::jsonb),
  ('savings_interest_rate', '0.045'::jsonb),
  ('current_overdraft_limit', '1000'::jsonb),
  ('transfer_fee', '0'::jsonb),
  ('failed_login_lock_threshold', '5'::jsonb),
  ('failed_login_lock_minutes', '15'::jsonb)
on conflict (key) do nothing;