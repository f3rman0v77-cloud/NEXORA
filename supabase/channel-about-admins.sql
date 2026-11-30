-- NEXORA channel About: multiple administrators, secure logo and profile editing.
create table if not exists public.nexora_poll_channel_admins(
  channel_id uuid not null references public.nexora_poll_channels(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key(channel_id,user_id),
  foreign key(channel_id,user_id) references public.nexora_poll_channel_follows(channel_id,user_id) on delete cascade
);
alter table public.nexora_poll_channel_admins enable row level security;
drop policy if exists nx_channel_admins_read on public.nexora_poll_channel_admins;
create policy nx_channel_admins_read on public.nexora_poll_channel_admins for select to authenticated using(true);
revoke all on public.nexora_poll_channel_admins from anon;
grant select on public.nexora_poll_channel_admins to authenticated;

create or replace function public.nx_channel_is_admin(p_channel uuid,p_user uuid)
returns boolean language sql stable security definer set search_path='' as $$
 select p_user is not null and exists(
  select 1 from public.nexora_poll_channels c
  where c.id=p_channel and (c.owner_id=p_user or c.editor_id=p_user
  or exists(select 1 from public.nexora_poll_channel_admins a where a.channel_id=p_channel and a.user_id=p_user))
 );
$$;
revoke all on function public.nx_channel_is_admin(uuid,uuid) from public,anon;
grant execute on function public.nx_channel_is_admin(uuid,uuid) to authenticated;

create or replace function public.nx_channel_set_admin(p_channel uuid,p_user uuid,p_enabled boolean)
returns void language plpgsql security definer set search_path='' as $$
declare v_owner uuid;
begin
 select owner_id into v_owner from public.nexora_poll_channels where id=p_channel;
 if v_owner is null or v_owner<>auth.uid() then raise exception 'Yalnız kanal sahibi idarəçi təyin edə bilər' using errcode='42501';end if;
 if p_user=v_owner then raise exception 'Kanal sahibi artıq idarəçidir';end if;
 if p_enabled then
  if not exists(select 1 from public.nexora_poll_channel_follows where channel_id=p_channel and user_id=p_user)
  then raise exception 'İdarəçi əvvəlcə kanalı izləməlidir';end if;
  insert into public.nexora_poll_channel_admins(channel_id,user_id) values(p_channel,p_user) on conflict do nothing;
 else
  delete from public.nexora_poll_channel_admins where channel_id=p_channel and user_id=p_user;
  update public.nexora_poll_channels set editor_id=null where id=p_channel and editor_id=p_user;
 end if;
end;
$$;
revoke all on function public.nx_channel_set_admin(uuid,uuid,boolean) from public,anon;
grant execute on function public.nx_channel_set_admin(uuid,uuid,boolean) to authenticated;

create or replace function public.nx_channel_set_logo(p_channel uuid,p_path text)
returns void language plpgsql security definer set search_path='' as $$
begin
 if not public.nx_channel_is_admin(p_channel,auth.uid())
 then raise exception 'Yalnız kanal idarəçiləri loqonu dəyişə bilər' using errcode='42501';end if;
 if p_path is null or p_path !~ ('^'||p_channel::text||'/[0-9a-f-]{36}[.](png|jpg|webp)$')
 then raise exception 'Loqo yolu yanlışdır';end if;
 if not exists(select 1 from storage.objects o where o.bucket_id='nx-channel-logos' and o.name=p_path)
 then raise exception 'Loqo yüklənməyib';end if;
 update public.nexora_poll_channels set logo_path=p_path where id=p_channel;
end;
$$;
revoke all on function public.nx_channel_set_logo(uuid,text) from public,anon;
grant execute on function public.nx_channel_set_logo(uuid,text) to authenticated;

create or replace function public.nx_channel_update_info(p_channel uuid,p_name text,p_description text)
returns void language plpgsql security definer set search_path='' as $$
begin
 if not exists(select 1 from public.nexora_poll_channels where id=p_channel and owner_id=auth.uid())
 then raise exception 'Kanal məlumatlarını yalnız sahibi dəyişə bilər' using errcode='42501';end if;
 if length(trim(coalesce(p_name,''))) not between 3 and 70 then raise exception 'Kanal adı 3–70 simvol olmalıdır';end if;
 if length(coalesce(p_description,''))>500 then raise exception 'Təsvir 500 simvoldan çox olmamalıdır';end if;
 update public.nexora_poll_channels set name=trim(p_name), description=coalesce(p_description,'') where id=p_channel;
end;
$$;
revoke all on function public.nx_channel_update_info(uuid,text,text) from public,anon;
grant execute on function public.nx_channel_update_info(uuid,text,text) to authenticated;

drop policy if exists nx_channel_admin_logo_upload on storage.objects;
create policy nx_channel_admin_logo_upload on storage.objects
for insert to authenticated with check(
 bucket_id='nx-channel-logos'
 and (storage.foldername(name))[1] ~ '^[0-9a-fA-F-]{36}$'
 and name ~ '^([0-9a-fA-F-]{36})/[0-9a-fA-F-]{36}[.](png|jpg|webp)$'
 and public.nx_channel_is_admin(((storage.foldername(name))[1])::uuid,auth.uid())
);

-- Retain prior editor functionality while granting newly assigned administrators poll rights.
create or replace function public.nx_channel_create_poll(p_channel uuid,p_question text,p_options text[],p_hours int)
returns uuid language plpgsql security definer set search_path='' as $$
declare pid uuid; opt text; idx int:=0;
begin
 if not public.nx_channel_is_admin(p_channel,auth.uid()) then raise exception 'Bu kanalda anket paylaşmaq icazən yoxdur';end if;
 if p_hours<1 or p_hours>720 then raise exception 'Müddət 1–720 saat olmalıdır';end if;
 if length(trim(coalesce(p_question,''))) not between 5 and 280 then raise exception 'Sual 5–280 simvol olmalıdır';end if;
 if array_length(p_options,1) not between 2 and 6 or exists(select 1 from unnest(p_options) x where length(trim(coalesce(x,''))) not between 1 and 100) or (select count(distinct lower(trim(x))) from unnest(p_options) x)<>array_length(p_options,1)
 then raise exception '2–6 fərqli cavab variantı lazımdır';end if;
 insert into public.nexora_channel_polls(channel_id,author_id,question,ends_at) values(p_channel,auth.uid(),trim(p_question),now()+make_interval(hours=>p_hours)) returning id into pid;
 foreach opt in array p_options loop
  insert into public.nexora_channel_poll_options(poll_id,label,position) values(pid,trim(opt),idx);idx:=idx+1;
 end loop;
 return pid;
end;
$$;
revoke all on function public.nx_channel_create_poll(uuid,text,text[],int) from public,anon;
grant execute on function public.nx_channel_create_poll(uuid,text,text[],int) to authenticated;
