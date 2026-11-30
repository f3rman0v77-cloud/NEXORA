-- NEXORA Reels v1. Public short videos; private accounts cannot publish Reels until public.
create table if not exists public.nexora_reels(
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 caption text not null default '' check(char_length(caption)<=1000),
 media_path text not null unique,
 created_at timestamptz not null default now(),
 constraint nx_reels_path_owner check(split_part(media_path,'/',1)=user_id::text),
 constraint nx_reels_path_format check(media_path ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}[.](mp4|webm|mov)$')
);
create index if not exists nx_reels_latest on public.nexora_reels(created_at desc);
create index if not exists nx_reels_user on public.nexora_reels(user_id,created_at desc);
create table if not exists public.nexora_reel_likes(
 reel_id uuid not null references public.nexora_reels(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 created_at timestamptz not null default now(),
 primary key(reel_id,user_id)
);
create index if not exists nx_reel_likes_user on public.nexora_reel_likes(user_id);
create table if not exists public.nexora_reel_comments(
 id uuid primary key default gen_random_uuid(),
 reel_id uuid not null references public.nexora_reels(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 parent_id uuid references public.nexora_reel_comments(id) on delete cascade,
 body text not null check(char_length(btrim(body)) between 1 and 500),
 created_at timestamptz not null default now()
);
create index if not exists nx_reel_comments_reel on public.nexora_reel_comments(reel_id,created_at);
-- Parent replies must belong to the same reel.
create or replace function public.nx_reel_validate_parent() returns trigger language plpgsql
set search_path='' as $$
begin
 if new.parent_id is not null and not exists(select 1 from public.nexora_reel_comments c where c.id=new.parent_id and c.reel_id=new.reel_id)
 then raise exception 'Cavab həmin Reel-ə aid olmalıdır';end if;
 return new;
end;
$$;
drop trigger if exists nx_reel_parent_check on public.nexora_reel_comments;
create trigger nx_reel_parent_check before insert or update of parent_id,reel_id on public.nexora_reel_comments
for each row execute function public.nx_reel_validate_parent();

alter table public.nexora_reels enable row level security;
alter table public.nexora_reel_likes enable row level security;
alter table public.nexora_reel_comments enable row level security;
drop policy if exists nx_reels_read on public.nexora_reels;
create policy nx_reels_read on public.nexora_reels for select to authenticated using(true);
drop policy if exists nx_reels_create on public.nexora_reels;
create policy nx_reels_create on public.nexora_reels for insert to authenticated
with check(user_id=auth.uid() and exists(select 1 from public.nexora_profiles p where p.id=auth.uid() and p.is_private=false)
and exists(select 1 from storage.objects o where o.bucket_id='nexora-reels' and o.name=media_path));
drop policy if exists nx_reels_delete on public.nexora_reels;
create policy nx_reels_delete on public.nexora_reels for delete to authenticated
using(user_id=auth.uid() or exists(select 1 from public.nexora_admins a where a.user_id=auth.uid()));
drop policy if exists nx_reel_likes_read on public.nexora_reel_likes;
create policy nx_reel_likes_read on public.nexora_reel_likes for select to authenticated using(true);
drop policy if exists nx_reel_likes_insert on public.nexora_reel_likes;
create policy nx_reel_likes_insert on public.nexora_reel_likes for insert to authenticated with check(user_id=auth.uid());
drop policy if exists nx_reel_likes_delete on public.nexora_reel_likes;
create policy nx_reel_likes_delete on public.nexora_reel_likes for delete to authenticated using(user_id=auth.uid());
drop policy if exists nx_reel_comments_read on public.nexora_reel_comments;
create policy nx_reel_comments_read on public.nexora_reel_comments for select to authenticated using(true);
drop policy if exists nx_reel_comments_create on public.nexora_reel_comments;
create policy nx_reel_comments_create on public.nexora_reel_comments for insert to authenticated with check(user_id=auth.uid());
drop policy if exists nx_reel_comments_delete on public.nexora_reel_comments;
create policy nx_reel_comments_delete on public.nexora_reel_comments for delete to authenticated
using(user_id=auth.uid() or exists(select 1 from public.nexora_admins a where a.user_id=auth.uid()));
grant select,insert,delete on public.nexora_reels,public.nexora_reel_likes,public.nexora_reel_comments to authenticated;
revoke update on public.nexora_reels,public.nexora_reel_likes,public.nexora_reel_comments from authenticated;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('nexora-reels','nexora-reels',true,31457280,array['video/mp4','video/webm','video/quicktime'])
on conflict(id) do update set public=true,file_size_limit=31457280,allowed_mime_types=excluded.allowed_mime_types;
drop policy if exists nx_reels_storage_upload on storage.objects;
create policy nx_reels_storage_upload on storage.objects for insert to authenticated with check(
 bucket_id='nexora-reels' and (storage.foldername(name))[1]=auth.uid()::text
 and name ~ ('^'||auth.uid()::text||'/[0-9a-f-]{36}[.](mp4|webm|mov)$')
 and exists(select 1 from public.nexora_profiles p where p.id=auth.uid() and p.is_private=false)
);
drop policy if exists nx_reels_storage_remove on storage.objects;
create policy nx_reels_storage_remove on storage.objects for delete to authenticated using(
 bucket_id='nexora-reels' and (storage.foldername(name))[1]=auth.uid()::text
);
drop policy if exists nx_reels_storage_read on storage.objects;
create policy nx_reels_storage_read on storage.objects for select to authenticated using(bucket_id='nexora-reels');
