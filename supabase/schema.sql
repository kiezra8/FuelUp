-- =====================================================================
-- FUEL UP — complete database schema
-- Run this whole file once in Supabase Dashboard → SQL Editor → New query → Run.
-- It is safe to run again (idempotent).
-- =====================================================================

create extension if not exists pgcrypto with schema extensions;

-- ---------------------------------------------------------------------
-- PROFILES
-- ---------------------------------------------------------------------
create table if not exists public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  email       text,
  full_name   text,
  phone       text,
  role        text not null default 'customer' check (role in ('customer', 'agent', 'admin')),
  created_at  timestamptz not null default now()
);

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;

create or replace function public.is_agent()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'agent');
$$;

-- Create a profile automatically whenever an auth user is created.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, full_name, phone, role)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    coalesce(new.raw_user_meta_data ->> 'phone', ''),
    -- The owner's e-mail always becomes admin automatically.
    case when lower(new.email) = 'kisakyeisraelezra08@gmail.com' then 'admin' else 'customer' end
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Back-fill profiles for users that existed before this script ran.
insert into public.profiles (id, email, full_name, phone)
select u.id, u.email, coalesce(u.raw_user_meta_data ->> 'full_name', ''), coalesce(u.raw_user_meta_data ->> 'phone', '')
from auth.users u
on conflict (id) do nothing;

-- Users may never change their own role or email; only admins (or the SQL editor) can.
create or replace function public.profiles_guard()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or public.is_admin() then
    return new;
  end if;
  if new.role is distinct from old.role or new.email is distinct from old.email or new.id <> old.id then
    raise exception 'You are not allowed to change role or email';
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_guard on public.profiles;
create trigger profiles_guard before update on public.profiles
  for each row execute function public.profiles_guard();

-- ---------------------------------------------------------------------
-- FUEL PRICES (admin editable, used server-side to price orders)
-- ---------------------------------------------------------------------
create table if not exists public.fuel_prices (
  fuel_type     text primary key,
  label         text not null,
  unit          text not null default 'litre',
  price         numeric(12, 2) not null check (price >= 0),
  delivery_fee  numeric(12, 2) not null default 0 check (delivery_fee >= 0),
  updated_at    timestamptz not null default now()
);

insert into public.fuel_prices (fuel_type, label, unit, price, delivery_fee) values
  ('petrol',   'Petrol',     'litre', 5200, 5000),
  ('diesel',   'Diesel',     'litre', 5000, 5000),
  ('kerosene', 'Kerosene',   'litre', 4300, 5000),
  ('gas',      'Cooking Gas (LPG)', 'kg', 9000, 7000)
on conflict (fuel_type) do nothing;

-- ---------------------------------------------------------------------
-- ORDERS
-- ---------------------------------------------------------------------
create table if not exists public.orders (
  id                uuid primary key default gen_random_uuid(),
  order_no          bigint generated always as identity,
  customer_id       uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  agent_id          uuid references public.profiles (id) on delete set null,
  category          text not null check (category in ('car', 'motorcycle', 'home', 'generator', 'other')),
  vehicle_info      text,
  fuel_type         text not null references public.fuel_prices (fuel_type),
  quantity          numeric(10, 2) not null check (quantity > 0 and quantity <= 1000),
  unit_price        numeric(12, 2) not null default 0,
  delivery_fee      numeric(12, 2) not null default 0,
  total             numeric(14, 2) not null default 0,
  payment_method    text not null default 'cash' check (payment_method in ('cash', 'mobile_money', 'card')),
  contact_phone     text not null,
  address           text,
  notes             text,
  lat               double precision not null check (lat between -90 and 90),
  lng               double precision not null check (lng between -180 and 180),
  accuracy          double precision,
  status            text not null default 'pending'
                    check (status in ('pending', 'assigned', 'en_route', 'arrived', 'delivered', 'cancelled')),
  agent_lat         double precision,
  agent_lng         double precision,
  agent_accuracy    double precision,
  agent_heading     double precision,
  agent_updated_at  timestamptz,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  delivered_at      timestamptz
);

create index if not exists orders_customer_idx on public.orders (customer_id, created_at desc);
create index if not exists orders_agent_idx on public.orders (agent_id, created_at desc);
create index if not exists orders_status_idx on public.orders (status);

-- On insert: force owner, status and server-side pricing (clients can't fake prices).
create or replace function public.orders_before_insert()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  p public.fuel_prices;
begin
  if auth.uid() is not null then
    new.customer_id := auth.uid();
  end if;
  select * into p from public.fuel_prices where fuel_type = new.fuel_type;
  if not found then
    raise exception 'Unknown fuel type %', new.fuel_type;
  end if;
  new.status := 'pending';
  new.agent_id := null;
  new.agent_lat := null; new.agent_lng := null; new.agent_accuracy := null;
  new.agent_heading := null; new.agent_updated_at := null; new.delivered_at := null;
  new.unit_price := p.price;
  new.delivery_fee := p.delivery_fee;
  new.total := round(p.price * new.quantity + p.delivery_fee, 2);
  new.created_at := now();
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists orders_before_insert on public.orders;
create trigger orders_before_insert before insert on public.orders
  for each row execute function public.orders_before_insert();

-- On update: enforce who may change what.
create or replace function public.orders_before_update()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  new.updated_at := now();
  if new.status = 'delivered' and old.status <> 'delivered' then
    new.delivered_at := now();
  end if;

  -- Admin / SQL editor
  if auth.uid() is null or public.is_admin() then
    if new.agent_id is not null and new.agent_id is distinct from old.agent_id then
      if not exists (select 1 from public.profiles where id = new.agent_id and role = 'agent') then
        raise exception 'Selected user is not a fuel agent';
      end if;
      if new.status = 'pending' then
        new.status := 'assigned';
      end if;
    end if;
    if new.agent_id is null and new.status in ('assigned', 'en_route', 'arrived') then
      new.status := 'pending';
    end if;
    return new;
  end if;

  -- Assigned fuel agent: may only move status forward and update their live position.
  if old.agent_id = auth.uid() then
    if old.status in ('delivered', 'cancelled') then
      raise exception 'This order is already closed';
    end if;
    if new.status not in ('assigned', 'en_route', 'arrived', 'delivered') then
      raise exception 'Invalid status for agent';
    end if;
    new.customer_id := old.customer_id;  new.agent_id := old.agent_id;
    new.category := old.category;        new.vehicle_info := old.vehicle_info;
    new.fuel_type := old.fuel_type;      new.quantity := old.quantity;
    new.unit_price := old.unit_price;    new.delivery_fee := old.delivery_fee;
    new.total := old.total;              new.payment_method := old.payment_method;
    new.contact_phone := old.contact_phone; new.address := old.address;
    new.notes := old.notes;              new.lat := old.lat;
    new.lng := old.lng;                  new.accuracy := old.accuracy;
    new.created_at := old.created_at;
    return new;
  end if;

  -- Customer: may only cancel before the agent is on the way.
  if old.customer_id = auth.uid() then
    if new.status = 'cancelled' and old.status in ('pending', 'assigned') then
      new := old;
      new.status := 'cancelled';
      new.updated_at := now();
      return new;
    end if;
    raise exception 'You can only cancel an order before the agent is on the way';
  end if;

  raise exception 'Not allowed';
end;
$$;

drop trigger if exists orders_before_update on public.orders;
create trigger orders_before_update before update on public.orders
  for each row execute function public.orders_before_update();

-- ---------------------------------------------------------------------
-- MESSAGES (every conversation is between one user and the admin team)
-- thread_id = the customer's / agent's user id
-- ---------------------------------------------------------------------
create table if not exists public.messages (
  id          uuid primary key default gen_random_uuid(),
  thread_id   uuid not null references public.profiles (id) on delete cascade,
  sender_id   uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  body        text not null check (length(btrim(body)) > 0 and length(body) <= 4000),
  read_at     timestamptz,
  created_at  timestamptz not null default now()
);

create index if not exists messages_thread_idx on public.messages (thread_id, created_at);

create or replace function public.messages_before_insert()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null then
    new.sender_id := auth.uid();
  end if;
  new.read_at := null;
  new.created_at := now();
  return new;
end;
$$;

drop trigger if exists messages_before_insert on public.messages;
create trigger messages_before_insert before insert on public.messages
  for each row execute function public.messages_before_insert();

-- Mark the other side's messages in a thread as read.
create or replace function public.mark_thread_read(p_thread uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if public.is_admin() then
    update public.messages set read_at = now()
     where thread_id = p_thread and sender_id = p_thread and read_at is null;
  elsif p_thread = auth.uid() then
    update public.messages set read_at = now()
     where thread_id = p_thread and sender_id <> p_thread and read_at is null;
  end if;
end;
$$;

-- Admin inbox: one row per conversation.
create or replace function public.admin_threads()
returns table (
  thread_id uuid, full_name text, email text, phone text, role text,
  last_body text, last_sender uuid, last_at timestamptz, unread bigint
) language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then
    raise exception 'Admins only';
  end if;
  return query
  select p.id, p.full_name, p.email, p.phone, p.role,
         lm.body, lm.sender_id, lm.created_at,
         (select count(*) from public.messages m2
           where m2.thread_id = p.id and m2.sender_id = p.id and m2.read_at is null)
  from public.profiles p
  join lateral (
    select m.body, m.sender_id, m.created_at from public.messages m
    where m.thread_id = p.id order by m.created_at desc limit 1
  ) lm on true
  order by lm.created_at desc;
end;
$$;

-- Unread count for the signed-in user (admin: across all threads).
create or replace function public.my_unread_count()
returns bigint language plpgsql stable security definer set search_path = public as $$
begin
  if public.is_admin() then
    return (select count(*) from public.messages where sender_id = thread_id and read_at is null);
  end if;
  return (select count(*) from public.messages
           where thread_id = auth.uid() and sender_id <> auth.uid() and read_at is null);
end;
$$;

-- ---------------------------------------------------------------------
-- LOCATION SHARING between people who know each other
-- ---------------------------------------------------------------------
create table if not exists public.location_shares (
  id            uuid primary key default gen_random_uuid(),
  requester_id  uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  addressee_id  uuid not null references public.profiles (id) on delete cascade,
  status        text not null default 'pending' check (status in ('pending', 'accepted')),
  created_at    timestamptz not null default now(),
  unique (requester_id, addressee_id),
  check (requester_id <> addressee_id)
);

create table if not exists public.live_locations (
  user_id     uuid primary key default auth.uid() references public.profiles (id) on delete cascade,
  lat         double precision not null,
  lng         double precision not null,
  accuracy    double precision,
  heading     double precision,
  speed       double precision,
  sharing     boolean not null default true,
  updated_at  timestamptz not null default now()
);

create or replace function public.shares_with(p_other uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.location_shares s
    where s.status = 'accepted'
      and ((s.requester_id = auth.uid() and s.addressee_id = p_other)
        or (s.addressee_id = auth.uid() and s.requester_id = p_other))
  );
$$;

-- Send a share request by e-mail address (the other person must have an account).
create or replace function public.request_location_share(p_email text)
returns text language plpgsql security definer set search_path = public as $$
declare
  v_other uuid;
begin
  if auth.uid() is null then raise exception 'Sign in first'; end if;
  select id into v_other from public.profiles where lower(email) = lower(btrim(p_email));
  if v_other is null then
    raise exception 'No Fuel Up account uses that e-mail address';
  end if;
  if v_other = auth.uid() then
    raise exception 'You cannot share with yourself';
  end if;
  -- They already asked us → accept it.
  if exists (select 1 from public.location_shares where requester_id = v_other and addressee_id = auth.uid()) then
    update public.location_shares set status = 'accepted'
     where requester_id = v_other and addressee_id = auth.uid();
    return 'accepted';
  end if;
  insert into public.location_shares (requester_id, addressee_id)
  values (auth.uid(), v_other)
  on conflict (requester_id, addressee_id) do nothing;
  return 'requested';
end;
$$;

create or replace function public.location_shares_guard()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then return new; end if;
  if tg_op = 'INSERT' then
    new.requester_id := auth.uid();
    new.status := 'pending';
    return new;
  end if;
  -- UPDATE: only the addressee may accept; nothing else may change.
  if old.addressee_id <> auth.uid() then
    raise exception 'Only the invited person can accept';
  end if;
  new.requester_id := old.requester_id;
  new.addressee_id := old.addressee_id;
  new.created_at := old.created_at;
  return new;
end;
$$;

drop trigger if exists location_shares_guard on public.location_shares;
create trigger location_shares_guard before insert or update on public.location_shares
  for each row execute function public.location_shares_guard();

-- ---------------------------------------------------------------------
-- FUEL AGENT APPLICATIONS (public form → admin creates the login)
-- ---------------------------------------------------------------------
create table if not exists public.agent_applications (
  id          uuid primary key default gen_random_uuid(),
  full_name   text not null check (length(btrim(full_name)) > 0),
  email       text not null check (position('@' in email) > 1),
  phone       text not null,
  vehicle     text,
  message     text,
  status      text not null default 'new' check (status in ('new', 'approved', 'rejected')),
  created_at  timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- ADMIN: create fuel agent logins / reset passwords / revoke
-- ---------------------------------------------------------------------
create or replace function public.admin_create_agent(
  p_email text, p_password text, p_full_name text, p_phone text
) returns uuid language plpgsql security definer set search_path = public, extensions, auth as $$
declare
  v_uid   uuid;
  v_email text := lower(btrim(p_email));
begin
  if not public.is_admin() then
    raise exception 'Admins only';
  end if;
  if v_email is null or position('@' in v_email) < 2 then
    raise exception 'Enter a valid e-mail address';
  end if;
  if p_password is null or length(p_password) < 6 then
    raise exception 'Password must be at least 6 characters';
  end if;

  select id into v_uid from auth.users where lower(email) = v_email;

  if v_uid is null then
    v_uid := gen_random_uuid();
    insert into auth.users (
      instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
      confirmation_token, recovery_token, email_change_token_new, email_change,
      email_change_token_current, reauthentication_token, is_sso_user
    ) values (
      '00000000-0000-0000-0000-000000000000', v_uid, 'authenticated', 'authenticated', v_email,
      extensions.crypt(p_password, extensions.gen_salt('bf')), now(),
      '{"provider":"email","providers":["email"]}'::jsonb,
      jsonb_build_object('full_name', coalesce(p_full_name, ''), 'phone', coalesce(p_phone, '')),
      now(), now(), '', '', '', '', '', '', false
    );
    insert into auth.identities (
      id, provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at
    ) values (
      gen_random_uuid(), v_uid::text, v_uid,
      jsonb_build_object('sub', v_uid::text, 'email', v_email, 'email_verified', true, 'phone_verified', false),
      'email', now(), now(), now()
    );
  else
    -- Existing account (e.g. they signed up as a customer): set the new password and confirm the e-mail.
    update auth.users
       set encrypted_password = extensions.crypt(p_password, extensions.gen_salt('bf')),
           email_confirmed_at = coalesce(email_confirmed_at, now()),
           updated_at = now()
     where id = v_uid;
  end if;

  insert into public.profiles (id, email, full_name, phone, role)
  values (v_uid, v_email, coalesce(p_full_name, ''), coalesce(p_phone, ''), 'agent')
  on conflict (id) do update
     set role = 'agent',
         full_name = coalesce(nullif(excluded.full_name, ''), public.profiles.full_name),
         phone = coalesce(nullif(excluded.phone, ''), public.profiles.phone);

  update public.agent_applications set status = 'approved' where lower(email) = v_email;

  return v_uid;
end;
$$;

create or replace function public.admin_set_password(p_user uuid, p_password text)
returns void language plpgsql security definer set search_path = public, extensions, auth as $$
begin
  if not public.is_admin() then raise exception 'Admins only'; end if;
  if p_password is null or length(p_password) < 6 then
    raise exception 'Password must be at least 6 characters';
  end if;
  if not exists (select 1 from public.profiles where id = p_user and role = 'agent') then
    raise exception 'You can only reset passwords of fuel agents';
  end if;
  update auth.users
     set encrypted_password = extensions.crypt(p_password, extensions.gen_salt('bf')), updated_at = now()
   where id = p_user;
end;
$$;

create or replace function public.admin_revoke_agent(p_user uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Admins only'; end if;
  update public.orders set agent_id = null, status = 'pending'
   where agent_id = p_user and status in ('assigned', 'en_route', 'arrived');
  update public.profiles set role = 'customer' where id = p_user and role = 'agent';
end;
$$;

revoke execute on function public.admin_create_agent(text, text, text, text) from public, anon;
revoke execute on function public.admin_set_password(uuid, text) from public, anon;
revoke execute on function public.admin_revoke_agent(uuid) from public, anon;
revoke execute on function public.admin_threads() from public, anon;
grant execute on function public.admin_create_agent(text, text, text, text) to authenticated;
grant execute on function public.admin_set_password(uuid, text) to authenticated;
grant execute on function public.admin_revoke_agent(uuid) to authenticated;
grant execute on function public.admin_threads() to authenticated;

-- ---------------------------------------------------------------------
-- ROW LEVEL SECURITY
-- ---------------------------------------------------------------------
alter table public.profiles            enable row level security;
alter table public.fuel_prices         enable row level security;
alter table public.orders              enable row level security;
alter table public.messages            enable row level security;
alter table public.location_shares     enable row level security;
alter table public.live_locations      enable row level security;
alter table public.agent_applications  enable row level security;

-- profiles
drop policy if exists "profiles read" on public.profiles;
create policy "profiles read" on public.profiles for select to authenticated using (
  id = auth.uid()
  or public.is_admin()
  or role = 'admin'
  or exists (select 1 from public.orders o where o.agent_id = auth.uid() and o.customer_id = profiles.id)
  or exists (select 1 from public.orders o where o.customer_id = auth.uid() and o.agent_id = profiles.id)
  or exists (select 1 from public.location_shares s
             where (s.requester_id = auth.uid() and s.addressee_id = profiles.id)
                or (s.addressee_id = auth.uid() and s.requester_id = profiles.id))
);
drop policy if exists "profiles update own" on public.profiles;
create policy "profiles update own" on public.profiles for update to authenticated
  using (id = auth.uid() or public.is_admin()) with check (id = auth.uid() or public.is_admin());

-- fuel_prices
drop policy if exists "prices read" on public.fuel_prices;
create policy "prices read" on public.fuel_prices for select to anon, authenticated using (true);
drop policy if exists "prices admin write" on public.fuel_prices;
create policy "prices admin write" on public.fuel_prices for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- orders
drop policy if exists "orders read" on public.orders;
create policy "orders read" on public.orders for select to authenticated
  using (customer_id = auth.uid() or agent_id = auth.uid() or public.is_admin());
drop policy if exists "orders insert" on public.orders;
create policy "orders insert" on public.orders for insert to authenticated
  with check (customer_id = auth.uid());
drop policy if exists "orders update" on public.orders;
create policy "orders update" on public.orders for update to authenticated
  using (customer_id = auth.uid() or agent_id = auth.uid() or public.is_admin())
  with check (customer_id = auth.uid() or agent_id = auth.uid() or public.is_admin());
drop policy if exists "orders delete admin" on public.orders;
create policy "orders delete admin" on public.orders for delete to authenticated using (public.is_admin());

-- messages
drop policy if exists "messages read" on public.messages;
create policy "messages read" on public.messages for select to authenticated
  using (thread_id = auth.uid() or public.is_admin());
drop policy if exists "messages insert" on public.messages;
create policy "messages insert" on public.messages for insert to authenticated
  with check (sender_id = auth.uid() and (thread_id = auth.uid() or public.is_admin()));
drop policy if exists "messages delete admin" on public.messages;
create policy "messages delete admin" on public.messages for delete to authenticated using (public.is_admin());

-- location_shares
drop policy if exists "shares read" on public.location_shares;
create policy "shares read" on public.location_shares for select to authenticated
  using (requester_id = auth.uid() or addressee_id = auth.uid());
drop policy if exists "shares insert" on public.location_shares;
create policy "shares insert" on public.location_shares for insert to authenticated
  with check (requester_id = auth.uid());
drop policy if exists "shares accept" on public.location_shares;
create policy "shares accept" on public.location_shares for update to authenticated
  using (addressee_id = auth.uid()) with check (addressee_id = auth.uid());
drop policy if exists "shares delete" on public.location_shares;
create policy "shares delete" on public.location_shares for delete to authenticated
  using (requester_id = auth.uid() or addressee_id = auth.uid());

-- live_locations
drop policy if exists "live read" on public.live_locations;
create policy "live read" on public.live_locations for select to authenticated
  using (user_id = auth.uid() or (sharing and public.shares_with(user_id)));
drop policy if exists "live insert" on public.live_locations;
create policy "live insert" on public.live_locations for insert to authenticated
  with check (user_id = auth.uid());
drop policy if exists "live update" on public.live_locations;
create policy "live update" on public.live_locations for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "live delete" on public.live_locations;
create policy "live delete" on public.live_locations for delete to authenticated
  using (user_id = auth.uid());

-- agent_applications
drop policy if exists "applications submit" on public.agent_applications;
create policy "applications submit" on public.agent_applications for insert to anon, authenticated
  with check (status = 'new');
drop policy if exists "applications admin" on public.agent_applications;
create policy "applications admin" on public.agent_applications for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- ---------------------------------------------------------------------
-- GRANTS (Supabase normally grants these already; repeated for safety)
-- ---------------------------------------------------------------------
grant usage on schema public to anon, authenticated;
grant select on public.fuel_prices to anon, authenticated;
grant insert on public.agent_applications to anon, authenticated;
grant select, insert, update, delete on
  public.profiles, public.fuel_prices, public.orders, public.messages,
  public.location_shares, public.live_locations, public.agent_applications
  to authenticated;

-- ---------------------------------------------------------------------
-- SITE IMAGES (home page pictures the admin can change)
-- slot: 'carousel' (several, ordered by position), 'order', 'track', 'directions' (one each).
-- A slot with no row shows the app's built-in picture.
-- ---------------------------------------------------------------------
create table if not exists public.site_images (
  id            uuid primary key default gen_random_uuid(),
  slot          text not null check (slot in ('carousel', 'order', 'track', 'directions')),
  image_url     text not null check (length(image_url) between 1 and 2000),
  storage_path  text,
  position      integer not null default 0,
  created_at    timestamptz not null default now()
);
create index if not exists site_images_slot_idx on public.site_images (slot, position);

-- Start the carousel with the two built-in photos (only if it has none yet).
insert into public.site_images (slot, image_url, position)
select v.slot, v.url, v.pos
from (values ('carousel', '/images/slide1.jpg', 0), ('carousel', '/images/slide2.jpg', 1)) as v(slot, url, pos)
where not exists (select 1 from public.site_images where slot = 'carousel');

alter table public.site_images enable row level security;
drop policy if exists "site images read" on public.site_images;
create policy "site images read" on public.site_images for select to anon, authenticated using (true);
drop policy if exists "site images admin write" on public.site_images;
create policy "site images admin write" on public.site_images for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
grant select on public.site_images to anon, authenticated;
grant insert, update, delete on public.site_images to authenticated;

-- Public storage bucket for the uploaded pictures; only admins can upload or delete.
insert into storage.buckets (id, name, public)
values ('site-images', 'site-images', true)
on conflict (id) do update set public = true;

drop policy if exists "site images files read" on storage.objects;
create policy "site images files read" on storage.objects for select to anon, authenticated
  using (bucket_id = 'site-images');
drop policy if exists "site images files admin insert" on storage.objects;
create policy "site images files admin insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'site-images' and public.is_admin());
drop policy if exists "site images files admin update" on storage.objects;
create policy "site images files admin update" on storage.objects for update to authenticated
  using (bucket_id = 'site-images' and public.is_admin()) with check (bucket_id = 'site-images' and public.is_admin());
drop policy if exists "site images files admin delete" on storage.objects;
create policy "site images files admin delete" on storage.objects for delete to authenticated
  using (bucket_id = 'site-images' and public.is_admin());

-- ---------------------------------------------------------------------
-- ACCOUNT DELETION (required by Google Play): a customer can delete their
-- own account and all its data from Account → Delete my account.
-- Deleting the auth user cascades to profiles → orders, messages,
-- location shares and live locations.
-- Fuel Agents and admins are removed by an admin instead (so active
-- deliveries and the admin account are never left broken).
-- ---------------------------------------------------------------------
create or replace function public.delete_my_account()
returns void language plpgsql security definer set search_path = public, auth as $$
declare
  me uuid := auth.uid();
  my_role text;
  my_email text;
begin
  if me is null then
    raise exception 'Please sign in first.';
  end if;
  select role, email into my_role, my_email from public.profiles where id = me;
  if my_role in ('agent', 'admin') then
    raise exception 'Fuel Agent and admin accounts are removed by the Fuel Up admin. Please message support in Chat.';
  end if;
  delete from public.agent_applications where lower(email) = lower(coalesce(my_email, ''));
  delete from auth.users where id = me;
end;
$$;
revoke execute on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;

-- ---------------------------------------------------------------------
-- REALTIME
-- ---------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array['orders', 'messages', 'location_shares', 'live_locations', 'agent_applications', 'site_images'] loop
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t
    ) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;

alter table public.orders replica identity full;
alter table public.messages replica identity full;
alter table public.live_locations replica identity full;
alter table public.location_shares replica identity full;

-- =====================================================================
-- ADMIN: kisakyeisraelezra08@gmail.com
-- New sign-ups with this e-mail become admin automatically (see handle_new_user).
-- This line also upgrades the account if it was created before this script ran.
-- =====================================================================
update public.profiles set role = 'admin' where lower(email) = 'kisakyeisraelezra08@gmail.com';
