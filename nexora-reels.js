/* NEXORA unified Reels: a video view of existing nexora_posts, not a second social network. */
document.addEventListener('DOMContentLoaded',()=>{
 'use strict';
 const $=id=>document.getElementById(id), sb=()=>window.nexoraSupabase;
 const feed=$('nxReelsFeed'),sheet=$('nxReelsCommentsDialog');
 if(!feed||!sheet)return;
 if(!document.getElementById('nxMobileReelsProgress')){
  const timeline=document.createElement('div');
  timeline.id='nxMobileReelsProgress';
  timeline.setAttribute('aria-hidden','true');
  timeline.innerHTML='<span></span>';
  document.body.append(timeline);
 }
 const icon=body=>'<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">'+body+'</svg>';
 const heart=icon('<path d="M12 20.8 4.1 13.1C.9 10 .9 5.6 4 3.7c2.4-1.5 5.4-.7 8 2 2.6-2.7 5.6-3.5 8-2 3.1 1.9 3.1 6.3-.1 9.4L12 20.8Z"/><path d="M8 6.9c-1.2-.3-2.2.2-2.9 1.3" opacity=".5"/>');
 const commentIcon=icon('<path d="M12 3.3c5.3 0 9 3.4 9 8.2 0 4.8-3.8 8.2-9 8.2-1.4 0-2.9-.3-4.2-.9L3 20.3l1.5-4.5A8 8 0 0 1 3 11.5c0-4.8 3.7-8.2 9-8.2Z"/><path d="M8 11.5h8M8.5 14.5h5" opacity=".7"/>');
 const share=icon('<path d="M3.5 10.5 20.5 3l-5 18-4.4-7.3-7.6-3.2Z"/><path d="M11.1 13.7 20.5 3"/>');
 const trash=icon('<path d="M4 7h16M10 3h4M7 7l1 14h8l1-14M10 11v6m4-6v6"/>');
 const volume=icon('<path d="M4 9h4.2L13 5v14l-4.8-4H4V9Z"/><path d="M16.3 9a4.2 4.2 0 0 1 0 6M19 6a8 8 0 0 1 0 12"/><path d="M4 9v6"/>');
 let me='',reels=[],myLiked=new Set(),following=new Set(),pending=new Set(),observer=null,busy=false;
 let commentPost=null,replyParent=null,loadingComments=false,loadSequence=0,activeVideoId=null,activeReelScrollHandler=null;
 const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const notice=msg=>{const toast=$('toast');if(toast){toast.textContent=msg;toast.classList.add('show');setTimeout(()=>toast.classList.remove('show'),4200);}else window.nexoraAlert?.(msg);};
 const fail=result=>{if(result.error)throw result.error;return result.data||[];};
 const visible=()=>$('reels')?.classList.contains('active')&&!document.hidden;
 const stop=()=>feed.querySelectorAll('video').forEach(v=>{v.pause();});
 const singleVideo=video=>feed.querySelectorAll('video').forEach(v=>{if(v!==video){v.pause();v.muted=true;}});
 const empty=msg=>{observer?.disconnect();stop();feed.innerHTML='<p class="nx-reels-empty">'+esc(msg)+'</p>';};
 async function identity(){const {data,error}=await sb().auth.getUser();if(error)throw error;if(!data?.user)throw Error('Hesaba daxil ol.');me=data.user.id;}
 function videoAllowed(post){return post?.media_type==='video'&&/^https:\/\//i.test(post.media_url||'');}
 async function loadReels(){
  if(busy)return;busy=true;const token=++loadSequence;
  const currentVideo=[...feed.querySelectorAll('video')].find(v=>!v.paused)?.closest('.nx-reel')?.dataset.postId||activeVideoId;
  try{
   await identity();
   const rows=fail(await sb().from('nexora_posts').select('id,user_id,body,media_url,media_type,created_at').eq('media_type','video').order('created_at',{ascending:false}).limit(100));
   const requested=new URLSearchParams(location.search).get('reel');
   if(requested&&!rows.some(r=>r.id===requested)&&/^[0-9a-f-]{36}$/i.test(requested)){
    const item=await sb().from('nexora_posts').select('id,user_id,body,media_url,media_type,created_at').eq('id',requested).maybeSingle();
    if(!item.error&&videoAllowed(item.data))rows.push(item.data);
   }
   const videos=rows.filter(videoAllowed);
   if(!videos.length){reels=[];empty('Hələ video paylaşılmayıb. Ana səhifədə video paylaşdıqda burada da görünəcək.');return;}
   const ids=videos.map(v=>v.id),authors=[...new Set(videos.map(v=>v.user_id))];
   const [pRes,fRes,reqRes,blockedOut,blockedIn,lRes,cRes]=await Promise.all([
    sb().from('nexora_profiles').select('id,username,name,avatar_url,is_private').in('id',authors),
    sb().from('nexora_follows').select('following_id').eq('follower_id',me),
    sb().from('nexora_follow_requests').select('target_id').eq('requester_id',me),
    sb().from('nexora_blocks').select('blocked_id').eq('blocker_id',me),
    sb().from('nexora_blocks').select('blocker_id').eq('blocked_id',me),
    sb().from('nexora_post_likes').select('post_id,user_id').in('post_id',ids),
    sb().from('nexora_post_comments').select('post_id').in('post_id',ids)
   ]);
   if(token!==loadSequence)return;
   const profiles=new Map(fail(pRes).map(p=>[p.id,p]));
   following=new Set(fail(fRes).map(f=>f.following_id));
   pending=new Set(reqRes.error?[]:fail(reqRes).map(r=>r.target_id));
   const blocked=new Set([...fail(blockedOut).map(b=>b.blocked_id),...fail(blockedIn).map(b=>b.blocker_id)]);
   const likes=fail(lRes),comments=fail(cRes);
   myLiked=new Set(likes.filter(l=>l.user_id===me).map(l=>l.post_id));
   reels=videos.filter(p=>{
    const profile=profiles.get(p.user_id);
    return profile&&!blocked.has(p.user_id)&&(!profile.is_private||p.user_id===me||following.has(p.user_id));
   }).map(p=>({...p,profile:profiles.get(p.user_id),
    likeCount:likes.filter(l=>l.post_id===p.id).length,
    commentCount:comments.filter(c=>c.post_id===p.id).length
   }));
   if(!reels.length){empty('Göstərilə bilən video yoxdur.');return;}
   render(requested||currentVideo);
  }catch(err){console.error('NEXORA unified Reels:',err);empty('Reels yüklənmədi: '+(err.message||'Bağlantını yoxla'));}
  finally{busy=false;}
 }
 function render(requested){
  if(activeReelScrollHandler)feed.removeEventListener('scroll',activeReelScrollHandler);
  observer?.disconnect();stop();
  const mobileProgress=document.getElementById('nxMobileReelsProgress');
  if(mobileProgress)mobileProgress.firstElementChild.style.width='0%';
  feed.innerHTML=reels.map((p,i)=>{
   const u=p.profile,isOwn=p.user_id===me;
   return '<article class="nx-reel" data-post-id="'+esc(p.id)+'" role="article" aria-label="Video '+(i+1)+'">'+
    '<video src="'+esc(p.media_url)+'" playsinline webkit-playsinline muted loop preload="'+(i===0?'metadata':'none')+'" controlslist="nodownload noplaybackrate nofullscreen" disablepictureinpicture disableremoteplayback draggable="false"></video><div class="nx-reel-hit-zone" aria-label="Video sahəsi"></div>'+
    '<div class="nx-reel-info"><div class="nx-reel-author">'+
    (u.avatar_url?'<img src="'+esc(u.avatar_url)+'" alt="">':'<span class="nx-reel-avatar">'+esc((u.username||'N')[0].toUpperCase())+'</span>')+
    '<button type="button" data-profile="'+esc(u.username)+'">@'+esc(u.username)+'</button>'+
    (!isOwn?'<button type="button" class="nx-reel-follow '+(following.has(p.user_id)?'is-following':'')+'" data-follow="'+esc(p.user_id)+'">'+(following.has(p.user_id)?'İzləyirsən':pending.has(p.user_id)?'İstək göndərildi':'＋ İzlə')+'</button>':'')+
    '</div><div class="nx-reel-caption-wrap"><p class="nx-reel-caption">'+esc(p.body)+'</p>'+
    (String(p.body||'').length>100||String(p.body||'').includes('\n')?'<button type="button" class="nx-reel-caption-toggle" data-caption-toggle="'+esc(p.id)+'" aria-expanded="false">Davamını oxu <span aria-hidden="true">⌄</span></button>':'')+
    '</div></div>'+
    '<div class="nx-reel-actions"><button type="button" data-like="'+esc(p.id)+'" class="'+(myLiked.has(p.id)?'liked':'')+'" aria-label="Bəyən">'+heart+'<span>'+p.likeCount+'</span></button>'+
    '<button type="button" data-comments="'+esc(p.id)+'" aria-label="Şərhlər">'+commentIcon+'<span>'+p.commentCount+'</span></button>'+
    '<button type="button" data-share="'+esc(p.id)+'" aria-label="Paylaş">'+share+'<span>Paylaş</span></button>'+
    '<button type="button" data-sound="'+esc(p.id)+'" aria-label="Səsi dəyiş">'+volume+'<span>Səs</span></button>'+
    (isOwn?'<button type="button" data-delete="'+esc(p.id)+'" class="nx-reel-delete" aria-label="Paylaşımı sil">'+trash+'<span>Sil</span></button>':'')+
    '</div><div class="nx-reel-progress"><span></span></div></article>';
  }).join('');
  // A single current Reel controls the progress bar, including on mobile.
  const updateCurrent=()=>{
   if(!visible()||sheet.open){stop();return;}
   const fr=feed.getBoundingClientRect();
   const cards=[...feed.querySelectorAll('.nx-reel')];
   const selected=cards.map(card=>{
    const cr=card.getBoundingClientRect();
    const overlap=Math.max(0,Math.min(cr.bottom,fr.bottom)-Math.max(cr.top,fr.top));
    return {card,ratio:overlap/Math.max(1,cr.height)};
   }).sort((a,b)=>b.ratio-a.ratio)[0];
   if(!selected||selected.ratio<.3)return;
   cards.forEach(card=>{
    const current=card===selected.card;
    card.classList.toggle('nx-reel-current',current);
    const video=card.querySelector('video');
    if(!video)return;
    if(current){
     if(activeVideoId!==card.dataset.postId||video.paused){
      activeVideoId=card.dataset.postId;
      video.muted=false;
      video.play().catch(()=>{video.muted=true;video.play().catch(()=>{});});
     }
    }else video.pause();
   });
  };
  observer=new IntersectionObserver(updateCurrent,{root:feed,threshold:[0,.25,.5,.75,1]});
  feed.querySelectorAll('.nx-reel').forEach(card=>{
   const v=card.querySelector('video');
   if(v){v.addEventListener('contextmenu',event=>event.preventDefault());v.addEventListener('dragstart',event=>event.preventDefault());}
   card.querySelector('.nx-reel-hit-zone')?.addEventListener('contextmenu',event=>event.preventDefault());
   observer.observe(card);
  });
  activeReelScrollHandler=updateCurrent;
  feed.addEventListener('scroll',activeReelScrollHandler,{passive:true});
  requestAnimationFrame(updateCurrent);
  if(requested){const target=[...feed.querySelectorAll('.nx-reel')].find(c=>c.dataset.postId===requested);if(target){feed.scrollTop=target.offsetTop;activeVideoId=requested;}else feed.scrollTop=0;}
  else feed.scrollTop=0;
 }
 // Long-press to pause; release to resume. Swiping does not pause playback.
 const reelHold=new Map();
 feed.addEventListener('pointerdown',event=>{
  if(event.target.closest('button'))return;
  const video=event.target.closest('.nx-reel-hit-zone')?.closest('.nx-reel')?.querySelector('video')||event.target.closest('video');
  if(!video||event.button!==0||!video.closest('.nx-reel'))return;
  const key=event.pointerId;
  const state={video,x:event.clientX,y:event.clientY,paused:false,timer:null};
  state.timer=setTimeout(()=>{
   if(video.isConnected&&!video.paused&&!sheet.open){video.pause();state.paused=true;}
  },240);
  reelHold.set(key,state);
 },{passive:true});
 feed.addEventListener('pointermove',event=>{
  const state=reelHold.get(event.pointerId);if(!state)return;
  if(Math.abs(event.clientX-state.x)>12||Math.abs(event.clientY-state.y)>12){
   clearTimeout(state.timer);
   if(state.paused&&state.video.isConnected&&!sheet.open&&visible())state.video.play().catch(()=>{});
   reelHold.delete(event.pointerId);
  }
 },{passive:true});
 const endReelHold=event=>{
  const state=reelHold.get(event.pointerId);if(!state)return;
  clearTimeout(state.timer);reelHold.delete(event.pointerId);
  if(state.paused&&state.video.isConnected&&!sheet.open&&visible())state.video.play().catch(()=>{});
 };
 feed.addEventListener('pointerup',endReelHold,{passive:true});
 feed.addEventListener('pointercancel',endReelHold,{passive:true});
 // Double-tap on global Reels likes the same post without toggling it off.
 let lastVideoTap={id:'',at:0};
 feed.addEventListener('click',e=>{if(e.target.closest('button'))return;const v=e.target.closest('.nx-reel-hit-zone')?.closest('.nx-reel')?.querySelector('video')||e.target.closest('video');if(!v)return;const card=v.closest('.nx-reel'),id=card?.dataset.postId,now=Date.now();if(lastVideoTap.id===id&&now-lastVideoTap.at<330){lastVideoTap={id:'',at:0};if(!myLiked.has(id))card.querySelector('[data-like]')?.click();const h=document.createElement('span');h.className='nx-reel-tap-heart';h.textContent='♥';card.append(h);setTimeout(()=>h.remove(),700);}else lastVideoTap={id,at:now};},true);
 feed.addEventListener('timeupdate',e=>{
  const v=e.target;if(!(v instanceof HTMLVideoElement)||!Number.isFinite(v.duration)||v.duration<=0)return;
  const card=v.closest('.nx-reel');
  const percent=Math.min(100,Math.max(0,100*v.currentTime/v.duration));
  const progress=card?.querySelector('.nx-reel-progress span');
  if(progress)progress.style.width=percent+'%';
  if(card?.classList.contains('nx-reel-current')){
   const bar=document.getElementById('nxMobileReelsProgress');
   if(bar?.firstElementChild)bar.firstElementChild.style.width=percent+'%';
  }
 },true);
 function resume(){if(!visible()||sheet.open)return;const rootRect=feed.getBoundingClientRect();const cards=[...feed.querySelectorAll('.nx-reel')];const card=cards.find(c=>Math.abs(c.getBoundingClientRect().top-rootRect.top)<70);const v=card?.querySelector('video');if(v){singleVideo(v);v.muted=false;v.play().catch(()=>{v.muted=true;v.play().catch(()=>{});});}}
 feed.addEventListener('click',async e=>{
  const b=e.target.closest('button');
  if(!b){return; /* One tap never pauses a Reels video. */}
  try{
   if(b.dataset.captionToggle){
    const wrap=b.closest('.nx-reel-caption-wrap');
    const expanded=wrap?.classList.toggle('nx-caption-expanded')||false;
    b.setAttribute('aria-expanded',String(expanded));
    b.innerHTML=expanded?'Qısalt <span aria-hidden="true">⌃</span>':'Davamını oxu <span aria-hidden="true">⌄</span>';
    return;
   }
   if(b.dataset.profile){stop();window.nexoraOpenProfile?.(b.dataset.profile);return;}
   if(b.dataset.like){const id=b.dataset.like;b.disabled=true;
    if(myLiked.has(id))fail(await sb().from('nexora_post_likes').delete().eq('post_id',id).eq('user_id',me));
    else fail(await sb().from('nexora_post_likes').upsert({post_id:id,user_id:me},{onConflict:'post_id,user_id',ignoreDuplicates:true}));
    const row=reels.find(p=>p.id===id),nowLiked=!myLiked.has(id);
    if(row)row.likeCount=Math.max(0,row.likeCount+(nowLiked?1:-1));
    if(nowLiked)myLiked.add(id);else myLiked.delete(id);
    b.classList.toggle('liked',nowLiked);b.querySelector('span').textContent=String(row?.likeCount??0);
    document.dispatchEvent(new CustomEvent('nexora:reel-stats-changed',{detail:{postId:id}}));return;
   }
   if(b.dataset.comments){commentPost=b.dataset.comments;replyParent=null;$('nxReelsReplyContext').hidden=true;stop();sheet.showModal();await loadComments();return;}
   if(b.dataset.share){const id=b.dataset.share,row=reels.find(p=>p.id===id);
    const url=location.origin+location.pathname+'?reel='+encodeURIComponent(id)+'#reels';
    if(navigator.share)await navigator.share({title:'NEXORA Reels',text:row?.body||'',url});
    else if(navigator.clipboard?.writeText){await navigator.clipboard.writeText(url);notice('Reels linki kopyalandı.');}
    else notice(url);return;
   }
   if(b.dataset.follow){const id=b.dataset.follow,before=following.has(id),author=reels.find(p=>p.user_id===id)?.profile;
    b.disabled=true;
    if(before){fail(await sb().from('nexora_follows').delete().eq('follower_id',me).eq('following_id',id));following.delete(id);}
    else if(author?.is_private){if(!pending.has(id)){fail(await sb().from('nexora_follow_requests').insert({requester_id:me,target_id:id}));pending.add(id);}}
    else{fail(await sb().from('nexora_follows').upsert({follower_id:me,following_id:id},{onConflict:'follower_id,following_id',ignoreDuplicates:true}));following.add(id);}
    feed.querySelectorAll('[data-follow="'+id+'"]').forEach(button=>{button.textContent=following.has(id)?'İzləyirsən':pending.has(id)?'İstək göndərildi':'＋ İzlə';button.classList.toggle('is-following',following.has(id));});return;
   }
   if(b.dataset.sound){const card=b.closest('.nx-reel'),video=card?.querySelector('video');if(video){video.muted=!video.muted;if(video.paused)video.play().catch(()=>{});b.querySelector('span').textContent=video.muted?'Səs bağlı':'Səs açıq';}return;}
   if(b.dataset.delete){const p=reels.find(row=>row.id===b.dataset.delete);if(!p||p.user_id!==me)return;
    const yes=window.nexoraConfirm?await window.nexoraConfirm('Bu video həm paylaşımlardan, həm də Reels-dən silinəcək. Davam edilsin?',{title:'Videonu sil',danger:true}):confirm('Video silinsin?');
    if(!yes)return;
    fail(await sb().from('nexora_posts').delete().eq('id',p.id).eq('user_id',me));
    const marker='/storage/v1/object/public/post-media/';
    if(p.media_url.includes(marker)){const path=p.media_url.split(marker)[1]?.split(/[?#]/)[0];if(path)sb().storage.from('post-media').remove([decodeURIComponent(path)]).catch(console.warn);}
    reels=reels.filter(row=>row.id!==p.id);if(reels.length)render();else empty('Hələ video paylaşılmayıb.');document.dispatchEvent(new CustomEvent('nexora:reel-stats-changed',{detail:{postId:p.id}}));notice('Video silindi.');return;
   }
  }catch(err){if(err?.name!=='AbortError')notice(err.message||'Əməliyyat alınmadı.');}
  finally{b.disabled=false;}
 });
 async function loadComments(){
  if(!commentPost||loadingComments)return;loadingComments=true;
  try{
   const rows=fail(await sb().from('nexora_post_comments').select('id,post_id,user_id,parent_comment_id,body,created_at').eq('post_id',commentPost).order('created_at',{ascending:true}).limit(250));
   const authors=[...new Set(rows.map(c=>c.user_id))];
   const profiles=authors.length?fail(await sb().from('nexora_profiles').select('id,username').in('id',authors)):[];
   const usernames=new Map(profiles.map(p=>[p.id,p.username]));
   $('nxReelsCommentsTitle').textContent='Şərhlər · '+rows.length;
   // Keep replies attached to their exact parent, not at the end of the thread.
   const byId=new Map(rows.map(c=>[String(c.id),c]));
   const children=new Map(),roots=[];
   for(const c of rows){
    const parentId=c.parent_comment_id==null?'':String(c.parent_comment_id);
    if(parentId&&byId.has(parentId)&&parentId!==String(c.id)){
     if(!children.has(parentId))children.set(parentId,[]);
     children.get(parentId).push(c);
    }else roots.push(c);
   }
   const rendered=new Set();
   const renderComment=(c,depth=0)=>{
    const id=String(c.id);
    if(rendered.has(id))return '';
    rendered.add(id);
    const parent=c.parent_comment_id?byId.get(String(c.parent_comment_id)):null;
    const parentUser=parent?(usernames.get(parent.user_id)||'istifadəçi'):'';
    const replyReference=parent?'<div class="nx-reels-reply-reference"><span>↳ @'+esc(parentUser)+' cavab</span><span class="nx-reels-reply-quote">'+esc(String(parent.body||'').slice(0,130))+'</span></div>':'';
    const html='<article class="nx-reels-comment'+(parent?' nx-reels-reply':'')+'" data-comment-id="'+esc(id)+'" style="--nx-reply-depth:'+Math.min(depth,2)+'">'+
     '<div class="nx-reels-comment-meta"><strong>@'+esc(usernames.get(c.user_id)||'istifadəçi')+'</strong><small>'+new Date(c.created_at).toLocaleString('az-AZ')+'</small></div>'+
     replyReference+'<p>'+esc(c.body)+'</p><div class="nx-reels-comment-actions"><button type="button" data-reply="'+esc(id)+'" data-user="'+esc(usernames.get(c.user_id)||'istifadəçi')+'" data-parent-body="'+esc(String(c.body||'').slice(0,120))+'"><svg class="nx-comment-mini-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 10-5 4 5 4"/><path d="M4 14h10a6 6 0 0 0 6-6"/></svg><span>Cavabla</span></button>'+
     (c.user_id===me?'<button type="button" data-comment-delete="'+esc(id)+'"><svg class="nx-comment-mini-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 14h10l1-14M9 7V4h6v3"/></svg><span>Sil</span></button>':'')+'</div></article>';
    return html+(children.get(id)||[]).map(reply=>renderComment(reply,depth+1)).join('');
   };
   const grouped=roots.map(c=>renderComment(c)).join('')+rows.filter(c=>!rendered.has(String(c.id))).map(c=>renderComment(c)).join('');
   $('nxReelsCommentsList').innerHTML=grouped||'<p class="nx-reels-empty">İlk şərhi sən yaz!</p>';
   const row=reels.find(p=>p.id===commentPost);
   if(row){row.commentCount=rows.length;const el=feed.querySelector('[data-comments="'+row.id+'"] span');if(el)el.textContent=rows.length;}
  }catch(err){$('nxReelsCommentsList').textContent=err.message||'Şərhlər yüklənmədi.';}
  finally{loadingComments=false;}
 }
 $('nxReelsCommentsList').addEventListener('click',async e=>{
  const b=e.target.closest('button');if(!b)return;
  if(b.dataset.reply){replyParent=b.dataset.reply;$('nxReelsReplyContext').hidden=false;$('nxReelsReplyContext').textContent='↳ @'+b.dataset.user+' · '+(b.dataset.parentBody||'')+' · ləğv etmək üçün toxun';$('nxReelsCommentInput').focus();return;}
  if(b.dataset.commentDelete){b.disabled=true;try{fail(await sb().from('nexora_post_comments').delete().eq('id',b.dataset.commentDelete).eq('user_id',me));await loadComments();document.dispatchEvent(new CustomEvent('nexora:reel-stats-changed',{detail:{postId:commentPost}}));}catch(err){notice(err.message);}finally{b.disabled=false;}}
 });
 $('nxReelsReplyContext').onclick=()=>{replyParent=null;$('nxReelsReplyContext').hidden=true;};
 $('nxReelsCommentForm').addEventListener('submit',async e=>{
  e.preventDefault();const body=$('nxReelsCommentInput').value.trim(),button=e.currentTarget.querySelector('button');
  if(!body||!commentPost)return;button.disabled=true;
  try{fail(await sb().from('nexora_post_comments').insert({post_id:commentPost,user_id:me,body,parent_comment_id:replyParent}));
   $('nxReelsCommentInput').value='';replyParent=null;$('nxReelsReplyContext').hidden=true;await loadComments();
   document.dispatchEvent(new CustomEvent('nexora:reel-stats-changed',{detail:{postId:commentPost}}));
  }catch(err){notice(err.message);}finally{button.disabled=false;}
 });
 $('nxReelsCommentsClose').onclick=()=>sheet.close();
 sheet.addEventListener('close',()=>{commentPost=null;replyParent=null;$('nxReelsReplyContext').hidden=true;resume();});
 document.addEventListener('nexora:page-change',e=>{
  if(e.detail?.page==='reels')setTimeout(loadReels,0);else stop();
  const menuPages=new Set(['predictions','users','profile']);
  setTimeout(()=>document.querySelector('.main-nav .nx-mobile-menu-nav')?.classList.toggle('active',menuPages.has(e.detail?.page)||e.detail?.page==='nxMenu'),0);
 });
 document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();else resume();});
 document.addEventListener('nexora:reel-open',()=>{setTimeout(loadReels,10);});
 window.addEventListener('hashchange',()=>{if(location.hash==='#reels'&&visible())loadReels();});
 if(location.hash==='#reels'||location.hash==='#nxMenu')setTimeout(()=>document.querySelector('.main-nav [data-page="'+location.hash.slice(1)+'"]')?.click(),180);
 window.nexoraOpenReelComments=async postId=>{commentPost=postId;replyParent=null;$('nxReelsReplyContext').hidden=true;stop();if(!sheet.open)sheet.showModal();await loadComments();};
 window.nexoraOpenReel=postId=>{
  if(!postId)return;
  const url=new URL(location.href);
  url.searchParams.set('reel',postId);
  url.hash='reels';
  history.replaceState(null,'',url.pathname+url.search+url.hash);
  document.querySelector('.main-nav [data-page="reels"]')?.click();
  if(reels.some(p=>p.id===postId)){
   const card=[...feed.querySelectorAll('.nx-reel')].find(c=>c.dataset.postId===postId);
   card?.scrollIntoView({block:'nearest'});
  }
  if(!busy)setTimeout(loadReels,0);
 };
});
