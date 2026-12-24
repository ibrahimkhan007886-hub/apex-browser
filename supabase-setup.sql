-- ============================================================================
-- APEX BROWSER — Supabase License, Device Lock & Telemetry Setup
-- Paste this entire script into Supabase Dashboard -> SQL Editor -> Run
-- ============================================================================

create table if not exists public.apex_devices (
  device_id text primary key,
  app_version text not null default '1.3.2',
  os_info text,
  plan text not null default 'free',
  license_key text,
  first_seen timestamptz not null default now(),
  last_seen timestamptz not null default now()
);

create table if not exists public.apex_licenses (
  license_key text primary key,
  customer_name text,
  plan text not null default 'pro',
  max_profiles integer not null default 50,
  max_devices integer not null default 1,
  device_ids jsonb not null default '[]'::jsonb,
  expires_at timestamptz not null default (now() + interval '30 days'),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

alter table public.apex_devices enable row level security;
alter table public.apex_licenses enable row level security;

-- Lock down direct table access from public key; only allow controlled RPCs below
drop policy if exists "deny_all_devices" on public.apex_devices;
create policy "deny_all_devices" on public.apex_devices for all using (false);

drop policy if exists "deny_all_licenses" on public.apex_licenses;
create policy "deny_all_licenses" on public.apex_licenses for all using (false);

-- 1. Live Telemetry Heartbeat
create or replace function public.apex_heartbeat(
  p_device_id text,
  p_version text,
  p_os text
)
returns jsonb
language plpgsql
security definer
as $$
begin
  insert into public.apex_devices (device_id, app_version, os_info, first_seen, last_seen)
  values (p_device_id, p_version, p_os, now(), now())
  on conflict (device_id) do update
  set app_version = excluded.app_version,
      os_info = excluded.os_info,
      last_seen = now();

  return jsonb_build_object('ok', true);
end;
$$;

-- 2. License Activation, Device Lock & Expiry Check
create or replace function public.apex_activate_license(
  p_license_key text,
  p_device_id text,
  p_version text
)
returns jsonb
language plpgsql
security definer
as $$
declare
  lic record;
  devs jsonb;
begin
  select * into lic from public.apex_licenses where license_key = trim(p_license_key);

  if not found then
    return jsonb_build_object('ok', false, 'error', 'Invalid license key.');
  end if;

  if not lic.is_active then
    return jsonb_build_object('ok', false, 'error', 'This license key has been disabled by admin.');
  end if;

  if lic.expires_at < now() then
    return jsonb_build_object('ok', false, 'error', 'License expired. Please renew your plan.');
  end if;

  devs := coalesce(lic.device_ids, '[]'::jsonb);

  if not (devs @> to_jsonb(p_device_id)) then
    if jsonb_array_length(devs) >= lic.max_devices then
      return jsonb_build_object(
        'ok', false,
        'error', format('Device limit reached (%s/%s PCs). Contact support to reset.', jsonb_array_length(devs), lic.max_devices)
      );
    end if;
    devs := devs || to_jsonb(p_device_id);
    update public.apex_licenses set device_ids = devs where license_key = lic.license_key;
  end if;

  insert into public.apex_devices (device_id, app_version, plan, license_key, first_seen, last_seen)
  values (p_device_id, p_version, lic.plan, lic.license_key, now(), now())
  on conflict (device_id) do update
  set app_version = excluded.app_version,
      plan = lic.plan,
      license_key = lic.license_key,
      last_seen = now();

  return jsonb_build_object(
    'ok', true,
    'plan', lic.plan,
    'max_profiles', lic.max_profiles,
    'max_devices', lic.max_devices,
    'expires_at', lic.expires_at,
    'customer_name', lic.customer_name
  );
end;
$$;

-- Example: Insert a test Pro key (30 days, 1 device, 50 profiles)
-- insert into public.apex_licenses (license_key, customer_name, plan, max_profiles, max_devices)
-- values ('APEX-PRO-TEST-0001', 'Test User', 'pro', 50, 1);
