-- Reels uses the SAME nexora_posts IDs and activity as ordinary video posts.
-- Preserve historical standalone Reels and their exact IDs, likes and threaded comments.
insert into public.nexora_posts(id,user_id,body,media_url,media_type,created_at)
select r.id,r.user_id,r.caption,
 'https://maedexpfgtkoubzlxllq.supabase.co/storage/v1/object/public/nexora-reels/'||r.media_path,
 'video',r.created_at
from public.nexora_reels r
on conflict(id) do nothing;
insert into public.nexora_post_likes(post_id,user_id,created_at)
select l.reel_id,l.user_id,l.created_at
from public.nexora_reel_likes l
join public.nexora_posts p on p.id=l.reel_id
on conflict(post_id,user_id) do nothing;
-- Import roots before replies to preserve original parent references.
insert into public.nexora_post_comments(id,post_id,user_id,body,created_at,parent_comment_id)
select c.id,c.reel_id,c.user_id,c.body,c.created_at,null
from public.nexora_reel_comments c
join public.nexora_posts p on p.id=c.reel_id
on conflict(id) do nothing;
update public.nexora_post_comments pc
set parent_comment_id=c.parent_id
from public.nexora_reel_comments c
where pc.id=c.id and pc.post_id=c.reel_id
and c.parent_id is not null
and exists(select 1 from public.nexora_post_comments parent where parent.id=c.parent_id and parent.post_id=c.reel_id)
and pc.parent_comment_id is distinct from c.parent_id;
-- Existing users' old media stays in the original bucket; the unified post row points to it.
