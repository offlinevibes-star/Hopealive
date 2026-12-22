-- Two-step sign-in enforced by the database, and a readable record of public settings changes.
-- Safe to run more than once. No records or files are changed or removed.
-- Everything happens together: if any part fails, nothing is changed.
begin;

-- 1. Two-step sign-in
-- The check must be able to see every authenticator. Supabase hides that list from ordinary roles, and a
-- check that sees an empty list would let everyone in. So stop here if this role cannot see it.
do $$
begin
  perform 1 from auth.mfa_factors limit 1;
  if row_security_active('auth.mfa_factors') then
    raise exception 'This role cannot see auth.mfa_factors, so two-step sign-in would not be enforced. Run this file in the Supabase SQL Editor.';
  end if;
end;
$$;

-- An administrator who has switched it on must have entered a code in this session ("aal2").
-- Administrators who have not switched it on keep signing in with their password only.
create or replace function public.hopealive_second_step_done()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select auth.jwt() ->> 'aal') = 'aal2', false)
    or not exists (
      select 1 from auth.mfa_factors f
      where f.user_id = (select auth.uid()) and f.status = 'verified'
    );
$$;
revoke all on function public.hopealive_second_step_done() from public, anon;
grant execute on function public.hopealive_second_step_done() to authenticated;

-- Every admin policy, and the admin-media function, already asks this one question.
create or replace function public.is_hopealive_admin()
returns boolean
language sql
stable
security invoker
set search_path = ''
as $$
  select exists (
    select 1 from public.admin_users a
    where a.user_id = (select auth.uid())
  ) and (select public.hopealive_second_step_done());
$$;
revoke all on function public.is_hopealive_admin() from public, anon;
grant execute on function public.is_hopealive_admin() to authenticated;

-- 2. What changed in the website settings
-- Old and new values are kept for the details visitors rely on to pay or contact HopeAlive.
-- They are public on the website anyway. Other changes are listed by name only.
create or replace function public.hopealive_settings_change_summary(p_old jsonb, p_new jsonb)
returns text
language plpgsql
immutable
set search_path = ''
as $$
declare
  v_old jsonb := case when jsonb_typeof(p_old) = 'object' then p_old else '{}'::jsonb end;
  v_new jsonb := case when jsonb_typeof(p_new) = 'object' then p_new else '{}'::jsonb end;
  v_changes text[] := '{}';
  v_others text;
  v_item record;
  v_before text;
  v_after text;
begin
  for v_item in
    select * from (values
      (1, 'donation bank', array['bank', 'bank']),
      (2, 'donation account name', array['bank', 'name']),
      (3, 'donation account number', array['bank', 'number']),
      (4, 'online donation link', array['donateLink']),
      (5, 'public email', array['email']),
      (6, 'phone number', array['phone']),
      (7, 'WhatsApp number', array['whatsapp'])
    ) as watched(position, label, path)
    order by position
  loop
    v_before := coalesce(v_old #>> v_item.path, '');
    v_after := coalesce(v_new #>> v_item.path, '');
    if v_before <> v_after then
      v_changes := v_changes || format('%s changed from "%s" to "%s"', v_item.label, left(v_before, 120), left(v_after, 120));
    end if;
  end loop;

  select string_agg(coalesce(names.label, keys.key), ', ' order by coalesce(names.label, keys.key))
  into v_others
  from (select distinct jsonb_object_keys(v_old || v_new) as key) keys
  left join (values
    ('social', 'social links'), ('hero', 'homepage photo'), ('content', 'page text'),
    ('stats', 'impact figures'), ('gallery', 'gallery items'), ('team', 'trustees and team'),
    ('giscus', 'comments'), ('formspree', 'contact form endpoint'), ('turnstileSiteKey', 'contact form key')
  ) as names(key, label) on names.key = keys.key
  where keys.key not in ('bank', 'donateLink', 'email', 'phone', 'whatsapp')
    and (v_old -> keys.key) is distinct from (v_new -> keys.key);

  if v_others is not null then
    v_changes := v_changes || ('also changed: ' || v_others);
  end if;
  if cardinality(v_changes) = 0 then
    return 'Website settings were saved without changes.';
  end if;
  return 'Website settings: ' || array_to_string(v_changes, '; ') || '.';
end;
$$;
revoke all on function public.hopealive_settings_change_summary(jsonb, jsonb) from public, anon, authenticated;

create or replace function public.log_hopealive_admin_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_record jsonb;
  v_id text;
  v_summary text;
begin
  if TG_OP = 'DELETE' then v_record := to_jsonb(OLD); else v_record := to_jsonb(NEW); end if;
  v_id := coalesce(v_record->>'id', v_record->>'slug');
  if TG_TABLE_NAME = 'site_settings' and TG_OP = 'UPDATE' then
    v_summary := public.hopealive_settings_change_summary(to_jsonb(OLD)->'settings', to_jsonb(NEW)->'settings');
  else
    v_summary := 'Administrator ' || lower(TG_OP) || ' a ' || replace(TG_TABLE_NAME, '_', ' ') || ' record.';
  end if;
  insert into public.admin_activity_logs(actor_id, action, table_name, record_id, summary)
  values (auth.uid(), lower(TG_OP), TG_TABLE_NAME, v_id, v_summary);
  if TG_OP = 'DELETE' then return OLD; end if;
  return NEW;
end;
$$;
revoke all on function public.log_hopealive_admin_change() from public, anon, authenticated;

commit;
