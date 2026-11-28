-- Run in Supabase SQL Editor before enabling NEXORA calls.
create table if not exists public.nexora_calls (
 id uuid primary key default gen_random_uuid(),
 caller_id uuid not null references auth.users(id) on delete cascade,
 recipient_id uuid references auth.users(id) on delete cascade,
 group_id uuid references public.nexora_groups(id) on delete cascade,
 mode text not null check(mode in ('audio','video')),
 status text not null default 'ringing' check(status in ('ringing','active','ended')),
 created_at timestamptz not null default now(),
 constraint nx_call_target check ((recipient_id is null) <> (group_id is null)),
 constraint nx_call_self check(recipient_id is null or recipient_id<>caller_id)
);
create table if not exists public.nexora_call_signals (
 id bigint generated always as identity primary key,
 call_id uuid not null references public.nexora_calls(id) on delete cascade,
 sender_id uuid not null references auth.users(id) on delete cascade,
 recipient_id uuid not null references auth.users(id) on delete cascade,
 payload jsonb not null,
 created_at timestamptz not null default now(),
 constraint nx_signal_size check(octet_length(payload::text)<=32768)
);
create index if not exists nx_calls_recipient on public.nexora_calls(recipient_id,created_at desc);
create index if not exists nx_calls_group on public.nexora_calls(group_id,created_at desc);
create index if not exists nx_signals_recipient on public.nexora_call_signals(recipient_id,call_id,id);
alter table public.nexora_calls enable row level security;
alter table public.nexora_call_signals enable row level security;
create or replace function public.nx_call_member(g uuid,u uuid) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.nexora_group_members where group_id=g and user_id=u)
$$;
revoke all on function public.nx_call_member(uuid,uuid) from public;
grant execute on function public.nx_call_member(uuid,uuid) to authenticated;
drop policy if exists nx_calls_read on public.nexora_calls;
create policy nx_calls_read on public.nexora_calls for select to authenticated using(caller_id=auth.uid() or recipient_id=auth.uid() or (group_id is not null and public.nx_call_member(group_id,auth.uid())));
drop policy if exists nx_calls_insert on public.nexora_calls;
create policy nx_calls_insert on public.nexora_calls for insert to authenticated with check(caller_id=auth.uid() and (recipient_id is not null or public.nx_call_member(group_id,auth.uid())));
drop policy if exists nx_calls_update on public.nexora_calls;
create policy nx_calls_update on public.nexora_calls for update to authenticated using(caller_id=auth.uid() or recipient_id=auth.uid() or (group_id is not null and public.nx_call_member(group_id,auth.uid()))) with check(caller_id=auth.uid() or recipient_id=auth.uid() or (group_id is not null and public.nx_call_member(group_id,auth.uid())));
drop policy if exists nx_signals_read on public.nexora_call_signals;
create policy nx_signals_read on public.nexora_call_signals for select to authenticated using(recipient_id=auth.uid());
drop policy if exists nx_signals_insert on public.nexora_call_signals;
create policy nx_signals_insert on public.nexora_call_signals for insert to authenticated with check(sender_id=auth.uid() and recipient_id<>auth.uid() and exists(select 1 from public.nexora_calls c where c.id=call_id and c.status<>'ended' and ((c.recipient_id is not null and ((c.caller_id=auth.uid() and c.recipient_id=recipient_id) or (c.recipient_id=auth.uid() and c.caller_id=recipient_id))) or (c.group_id is not null and public.nx_call_member(c.group_id,auth.uid()) and public.nx_call_member(c.group_id,recipient_id)))));
revoke all on public.nexora_calls,public.nexora_call_signals from anon;
grant select,insert on public.nexora_calls to authenticated;
grant update(status) on public.nexora_calls to authenticated;
grant select,insert on public.nexora_call_signals to authenticated;
grant usage,select on sequence public.nexora_call_signals_id_seq to authenticated;
do $$ begin alter publication supabase_realtime add table public.nexora_calls; exception when duplicate_object then null; end $$;
do $$ begin alter publication supabase_realtime add table public.nexora_call_signals; exception when duplicate_object then null; end $$;
