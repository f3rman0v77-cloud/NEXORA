-- NEXORA group admins and authorized logo changes.
create table if not exists public.nexora_group_admins (
 group_id uuid not null,
 user_id uuid not null,
 created_at timestamptz not null default now(),
 primary key(group_id,user_id),
 foreign key(group_id,user_id) references public.nexora_group_members(group_id,user_id) on delete cascade
);
alter table public.nexora_group_admins enable row level security;
drop policy if exists nx_group_admins_read on public.nexora_group_admins;
create policy nx_group_admins_read on public.nexora_group_admins for select to authenticated
using(public.nx_is_group_member(group_id,auth.uid()));
revoke all on public.nexora_group_admins from anon;
grant select on public.nexora_group_admins to authenticated;
create or replace function public.nx_is_group_admin(p_group uuid,p_user uuid)
returns boolean language sql stable security definer set search_path='' as $$
 select p_user is not null and exists (
  select 1 from public.nexora_groups g where g.id=p_group and (
   g.owner_id=p_user or exists (
    select 1 from public.nexora_group_admins a where a.group_id=p_group and a.user_id=p_user
   )
  )
 );
$$;
revoke all on function public.nx_is_group_admin(uuid,uuid) from public,anon;
grant execute on function public.nx_is_group_admin(uuid,uuid) to authenticated;
create or replace function public.nx_group_set_admin(p_group uuid,p_user uuid,p_enabled boolean)
returns void language plpgsql security definer set search_path='' as $$
declare v_owner uuid;
begin
 select owner_id into v_owner from public.nexora_groups where id=p_group;
 if v_owner is null or v_owner<>auth.uid() then raise exception 'Only group owner can manage admins' using errcode='42501';end if;
 if p_user=v_owner then raise exception 'Group owner is already an admin';end if;
 if p_enabled then
  if not exists(select 1 from public.nexora_group_members where group_id=p_group and user_id=p_user)
   then raise exception 'User must be a group member';end if;
  insert into public.nexora_group_admins(group_id,user_id) values(p_group,p_user) on conflict do nothing;
 else
  delete from public.nexora_group_admins where group_id=p_group and user_id=p_user;
 end if;
end;
$$;
revoke all on function public.nx_group_set_admin(uuid,uuid,boolean) from public,anon;
grant execute on function public.nx_group_set_admin(uuid,uuid,boolean) to authenticated;
create or replace function public.nx_group_set_logo(p_group uuid,p_path text)
returns void language plpgsql security definer set search_path='' as $$
begin
 if not public.nx_is_group_admin(p_group,auth.uid()) then
  raise exception 'Only group admins can change the logo' using errcode='42501';
 end if;
 if p_path is null or p_path !~ ('^'||p_group::text||'/logo-[a-zA-Z0-9_-]+[.](png|jpg|webp)$') then
  raise exception 'Invalid logo path';
 end if;
 update public.nexora_groups set logo_path=p_path where id=p_group;
end;
$$;
revoke all on function public.nx_group_set_logo(uuid,text) from public,anon;
grant execute on function public.nx_group_set_logo(uuid,text) to authenticated;
drop policy if exists nx_group_admin_logo_upload on storage.objects;
create policy nx_group_admin_logo_upload on storage.objects
for insert to authenticated with check (
 bucket_id='nexora-group-logos'
 and (storage.foldername(name))[1] ~ '^[0-9a-fA-F-]{36}$'
 and public.nx_is_group_admin(((storage.foldername(name))[1])::uuid,auth.uid())
);
