/* Scoped profile video viewer: stays on the profile, shares nexora_posts likes. */
document.addEventListener('DOMContentLoaded',()=>{
 'use strict';
 const sb=()=>window.nexoraSupabase;
 const nxIcon=path=>'<svg class="nx-reel-branded-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+path+'</svg>';
 const nxHeart=nxIcon('<path d="M12 20.8 4.1 13.1C.9 10 .9 5.6 4 3.7c2.4-1.5 5.4-.7 8 2 2.6-2.7 5.6-3.5 8-2 3.1 1.9 3.1 6.3-.1 9.4L12 20.8Z"/><path d="M8 6.9c-1.2-.3-2.2.2-2.9 1.3" opacity=".5"/>');
 const nxComment=nxIcon('<path d="M12 3.3c5.3 0 9 3.4 9 8.2 0 4.8-3.8 8.2-9 8.2-1.4 0-2.9-.3-4.2-.9L3 20.3l1.5-4.5A8 8 0 0 1 3 11.5c0-4.8 3.7-8.2 9-8.2Z"/><path d="M8 11.5h8M8.5 14.5h5" opacity=".7"/>');
 const nxShare=nxIcon('<path d="M3.5 10.5 20.5 3l-5 18-4.4-7.3-7.6-3.2Z"/><path d="M11.1 13.7 20.5 3"/>');
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 let root=null,feed=null,observer=null,entries=[],liked=new Set(),me='',serial=0,previousFocus=null;
 const notify=message=>{const toast=document.getElementById('toast');if(toast){toast.textContent=message;toast.classList.add('show');setTimeout(()=>toast.classList.remove('show'),3500);}};
 const stop=()=>feed?.querySelectorAll('video').forEach(v=>v.pause());
 function close(){serial++;observer?.disconnect();observer=null;stop();root?.remove();root=null;feed=null;previousFocus?.focus?.();document.body.classList.remove('nx-profile-video-open');}
 function playCurrent(){
  if(!feed||document.hidden||document.getElementById('nxReelsCommentsDialog')?.open)return;
  const box=feed.getBoundingClientRect();
  const card=[...feed.querySelectorAll('.nx-reel')].sort((a,b)=>Math.abs(a.getBoundingClientRect().top-box.top)-Math.abs(b.getBoundingClientRect().top-box.top))[0];
  const video=card?.querySelector('video');if(!video)return;
  feed.querySelectorAll('video').forEach(v=>{if(v!==video)v.pause();});
  video.play().catch(()=>{video.muted=true;video.play().catch(()=>{});});
 }
 async function likeOnce(id,button){
  if(!button||button.disabled||liked.has(id))return;
  button.disabled=true;
  try{
   const {error}=await sb().from('nexora_post_likes').upsert({post_id:id,user_id:me},{onConflict:'post_id,user_id',ignoreDuplicates:true});
   if(error)throw error;
   liked.add(id);button.classList.add('liked');
   const count=button.querySelector('span');if(count)count.textContent=String(Number(count.textContent||0)+1);
   const tile=document.querySelector('.nx-video-tile[data-open-reel="'+id+'"] .nx-video-overlay span:last-child');
   if(tile)tile.textContent='♥ '+(Number(tile.textContent.replace(/\D/g,'')) + 1);
   document.dispatchEvent(new CustomEvent('nexora:reel-stats-changed',{detail:{postId:id}}));
  }catch(e){notify(e.message||'Bəyənmə yadda saxlanmadı.');}finally{button.disabled=false;}
 }
 async function toggleLike(id,button){
  if(button.disabled)return;
  if(!liked.has(id))return likeOnce(id,button);
  button.disabled=true;
  try{
   const {error}=await sb().from('nexora_post_likes').delete().eq('post_id',id).eq('user_id',me);
   if(error)throw error;
   liked.delete(id);button.classList.remove('liked');
   const count=button.querySelector('span');if(count)count.textContent=String(Math.max(0,Number(count.textContent||0)-1));
   document.dispatchEvent(new CustomEvent('nexora:reel-stats-changed',{detail:{postId:id}}));
  }catch(e){notify(e.message||'Bəyənmə dəyişmədi.');}finally{button.disabled=false;}
 }
 function render(startId,profile,counts){
  root=document.createElement('div');root.className='nx-profile-video-viewer';root.setAttribute('role','dialog');root.setAttribute('aria-modal','true');root.setAttribute('aria-label','@'+profile.username+' videoları');
  root.innerHTML='<header class="nx-profile-video-header"><button type="button" class="nx-profile-video-back" aria-label="Profilə qayıt">←</button><strong>@'+esc(profile.username)+' · Videolar</strong><span>'+entries.length+' video</span></header><div class="nx-profile-video-feed"></div>';
  feed=root.querySelector('.nx-profile-video-feed');
  feed.innerHTML=entries.map(p=>'<article class="nx-reel" data-post-id="'+esc(p.id)+'"><video playsinline muted loop preload="metadata" controlslist="nodownload noplaybackrate nofullscreen" disablepictureinpicture disableremoteplayback draggable="false" src="'+esc(p.media_url)+'"></video><div class="nx-reel-hit-zone" aria-label="Video sahəsi"></div><div class="nx-profile-video-caption"><strong>@'+esc(profile.username)+'</strong><p>'+esc(p.body)+'</p></div><div class="nx-profile-video-actions"><button type="button" data-like="'+esc(p.id)+'" class="'+(liked.has(p.id)?'liked':'')+'" aria-label="Bəyən">'+nxHeart+'<span>'+counts.likes.get(p.id)+'</span></button><button type="button" data-comments="'+esc(p.id)+'" aria-label="Şərhlər">'+nxComment+'<span>'+counts.comments.get(p.id)+'</span></button><button type="button" data-share="'+esc(p.id)+'" aria-label="Paylaş">'+nxShare+'<span>Paylaş</span></button></div><div class="nx-profile-video-heart" aria-hidden="true">♥</div><div class="nx-reel-progress" aria-label="Video müddəti"><span></span></div></article>').join('');
  document.body.append(root);document.body.classList.add('nx-profile-video-open');
  root.querySelector('.nx-profile-video-back').addEventListener('click',close);
  observer=new IntersectionObserver(changes=>{if(!root)return;for(const entry of changes){const v=entry.target.querySelector('video');if(!v)continue;if(entry.isIntersecting&&entry.intersectionRatio>=.7){feed.querySelectorAll('video').forEach(other=>{if(other!==v)other.pause();});v.play().catch(()=>{v.muted=true;v.play().catch(()=>{});});}else v.pause();}},{root:feed,threshold:[0,.7,1]});
  feed.querySelectorAll('.nx-reel').forEach(card=>observer.observe(card));
  const start=feed.querySelector('.nx-reel[data-post-id="'+startId+'"]');if(start)feed.scrollTop=start.offsetTop;
  requestAnimationFrame(playCurrent);
  // Profile Reels also show playback progress and pause only during a hold.
  feed.addEventListener('timeupdate',event=>{
   const video=event.target;if(!(video instanceof HTMLVideoElement)||!Number.isFinite(video.duration)||video.duration<=0)return;
   const bar=video.closest('.nx-reel')?.querySelector('.nx-reel-progress span');
   if(bar)bar.style.width=(100*video.currentTime/video.duration)+'%';
  },true);
  const holdStates=new Map();
  feed.addEventListener('pointerdown',event=>{
   if(event.target.closest('button'))return;
   const video=event.target.closest('.nx-reel-hit-zone')?.closest('.nx-reel')?.querySelector('video')||event.target.closest('video');if(!video||event.button!==0)return;
   const state={video,x:event.clientX,y:event.clientY,paused:false,timer:null};
   state.timer=setTimeout(()=>{if(video.isConnected&&!video.paused){video.pause();state.paused=true;}},240);
   holdStates.set(event.pointerId,state);
  },{passive:true});
  feed.addEventListener('pointermove',event=>{
   const state=holdStates.get(event.pointerId);if(!state)return;
   if(Math.abs(event.clientX-state.x)>12||Math.abs(event.clientY-state.y)>12){
    clearTimeout(state.timer);holdStates.delete(event.pointerId);
    if(state.paused&&state.video.isConnected&&!document.getElementById('nxReelsCommentsDialog')?.open)state.video.play().catch(()=>{});
   }
  },{passive:true});
  const releaseHold=event=>{
   const state=holdStates.get(event.pointerId);if(!state)return;
   clearTimeout(state.timer);holdStates.delete(event.pointerId);
   if(state.paused&&state.video.isConnected&&!document.getElementById('nxReelsCommentsDialog')?.open)state.video.play().catch(()=>{});
  };
  feed.addEventListener('pointerup',releaseHold,{passive:true});
  feed.addEventListener('pointercancel',releaseHold,{passive:true});
  let lastTap={id:'',at:0};
  feed.addEventListener('click',async event=>{
   const button=event.target.closest('button'),card=event.target.closest('.nx-reel');if(!card)return;
   const id=card.dataset.postId;
   if(button?.dataset.like)return toggleLike(id,button);
   if(button?.dataset.comments){stop();window.nexoraOpenReelComments?.(id);return;}
   if(button?.dataset.share){const url=location.origin+location.pathname+'?reel='+encodeURIComponent(id)+'#reels';try{if(navigator.share)await navigator.share({url,title:'NEXORA video'});else {await navigator.clipboard.writeText(url);notify('Link kopyalandı.');}}catch(e){if(e.name!=='AbortError')notify('Paylaşım alınmadı.');}return;}
   const video=event.target.closest('.nx-reel-hit-zone')?.closest('.nx-reel')?.querySelector('video')||event.target.closest('video');if(!video)return;
   const now=Date.now();
   if(lastTap.id===id&&now-lastTap.at<320){
    lastTap={id:'',at:0};
    await likeOnce(id,card.querySelector('[data-like]'));
    const h=card.querySelector('.nx-profile-video-heart');h.classList.remove('show');void h.offsetWidth;h.classList.add('show');
   }else{
    lastTap={id,at:now};
    // A normal tap never pauses playback.
   }
  });
 }
 window.nexoraOpenProfileVideo=async(postId,ownerId)=>{
  if(!ownerId)return;
  close();previousFocus=document.activeElement;const token=++serial;
  try{
   const api=sb();if(!api)throw Error('Bağlantı yoxdur');
   const {data:{user},error:ue}=await api.auth.getUser();if(ue||!user)throw Error('Hesaba daxil ol');me=user.id;
   const [pr,fr,blockedOut,blockedIn]=await Promise.all([
    api.from('nexora_profiles').select('id,username,is_private').eq('id',ownerId).single(),
    api.from('nexora_follows').select('id').eq('follower_id',me).eq('following_id',ownerId).maybeSingle(),
    api.from('nexora_blocks').select('blocked_id').eq('blocker_id',me).eq('blocked_id',ownerId).maybeSingle(),
    api.from('nexora_blocks').select('blocker_id').eq('blocked_id',me).eq('blocker_id',ownerId).maybeSingle()
   ]);
   if(pr.error)throw pr.error;
   if(blockedOut.data||blockedIn.data||pr.data.is_private&&ownerId!==me&&!fr.data)throw Error('Bu profilin videolarına baxmağa icazən yoxdur');
   const rows=await api.from('nexora_posts').select('id,user_id,body,media_url,created_at').eq('user_id',ownerId).eq('media_type','video').order('created_at',{ascending:false}).limit(100);
   if(rows.error)throw rows.error;if(token!==serial)return;
   entries=(rows.data||[]).filter(p=>/^https:\/\//i.test(p.media_url||''));
   if(!entries.length)throw Error('Bu profildə video yoxdur');
   const ids=entries.map(p=>p.id);
   const [lr,cr]=await Promise.all([api.from('nexora_post_likes').select('post_id,user_id').in('post_id',ids),api.from('nexora_post_comments').select('post_id').in('post_id',ids)]);
   if(lr.error)throw lr.error;if(cr.error)throw cr.error;if(token!==serial)return;
   const counts={likes:new Map(ids.map(id=>[id,0])),comments:new Map(ids.map(id=>[id,0]))};
   liked=new Set();
   (lr.data||[]).forEach(x=>{counts.likes.set(x.post_id,counts.likes.get(x.post_id)+1);if(x.user_id===me)liked.add(x.post_id);});
   (cr.data||[]).forEach(x=>counts.comments.set(x.post_id,counts.comments.get(x.post_id)+1));
   render(postId,pr.data,counts);
  }catch(e){if(token===serial)notify(e.message||'Videolar açılmadı.');}
 };
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&root&&!document.getElementById('nxReelsCommentsDialog')?.open)close();});
 document.addEventListener('nexora:page-change',close);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();else playCurrent();});
 document.getElementById('nxReelsCommentsDialog')?.addEventListener('close',playCurrent);
});
