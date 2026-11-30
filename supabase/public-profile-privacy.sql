-- Ensure NEXORA's private accounts cannot be read through permissive public post policies.
-- Existing per-profile SELECT policies and SECURITY DEFINER access checker remain authoritative.
drop policy if exists "Authenticated users can read posts" on public.nexora_posts;
drop policy if exists "Authenticated users can read post comments" on public.nexora_post_comments;
drop policy if exists "Authenticated users can read post likes" on public.nexora_post_likes;
-- Eliminate broad follows SELECT (the more restrictive read policy is kept).
drop policy if exists "Users can view follows" on public.nexora_follows;
