/* NEXORA Reels: isolated from existing posts, DMs and polls. */
document.addEventListener('DOMContentLoaded',()=>{
 'use strict';
 const $=id=>document.getElementById(id),sb=()=>window.nexoraSupabase;
 const feed=$('nxReelsFeed'),upload=$('nxReelsUploadDialog'),comments=$('nxReelsCommentsDialog');
 if(!feed||!upload||!comments)return;
 const icon=(paths)=>'<svg viewBox="0 0 24 24" aria-hidden="true">'+paths+'</svg>';
 const icons={
  heart:icon('<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0l-1 1-1-1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z"/>'),
  comment:icon('<path d="M21 11.5a8.6 8.6 0 0 1-8.6 8.5 9 9 0 0 1-4-.9L3 21l1.7-5.1a8.5 8.5 0 1 1 16.3-4.4Z"/>'),
  share:icon('<path d="m5 12 14-8-4 16-3.4-6.7L5 12Z"/><path d="m12 13 7-9"/>'),
  trash:icon('<path d="M4 7h16M10 3h4M7 7l1 14h8l1-14M10 11v6m4-6v6"/>')
 };
 let me='',reels=[],following=new Set(),liked=new Set(),activeCommentId=null,replyTo=null,observer=null,loading=false,uploading=false,openToken=0,previewURL=null;
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const notice=(message)=>{const t=$('toast');if(t){t.textContent=message;t.classList.add('show');setTimeout(()=>t.classList.remove('show'),4500);}else window.nexoraAlert?.(message);};
 const assert=({error})=>{if(error)throw error;};
 const current=()=>document.getElementById('reels')?.classList.contains('active')&&!document.getElementById('reels')?.hidden;
 const profileOf=id=>reels.find(r=>r.user_id===id)?.profile;
 const stopVideos=()=>feed.querySelectorAll('video').forEach(v=>{v.pause();v.muted=true;});
 const pauseOthers=keep=>feed.querySelectorAll('video').forEach(v=>{if(v!==keep){v.pause();v.muted=true;}});
 const status=message=>{feed.innerHTML='<div class="nx-reels-empty">'+esc(message)+'</div>';};
 const user=async()=>{const {data,error}=await sb().auth.getUser();if(error)throw error;if(!data.user)throw Error('Reels üçün hesaba daxil ol.');me=data.user.id;};
 const refresh=async()=>{
  if(loading)return;
  loading=true;const previous=[...feed.querySelectorAll('.nx-reel video')].find(v=>!v.paused)?.closest('.nx-reel')?.dataset.reel||null;
  try{
   await user();
   const {data,error}=await sb().from('nexora_reels').select('id,user_id,caption,media_path,created_at').order('created_at',{ascending:false}).limit(50);
   if(error)throw error;const rows=data||[];
   if(!rows.length){reels=[];status('Hələ Reel paylaşılmayıb. İlk videonu sən paylaş!');return;}
   const ids=rows.map(r=>r.id),users=[...new Set(rows.map(r=>r.user_id))];
   const results=await Promise.all([
    sb().from('nexora_profiles').select('id,username,name,avatar_url').in('id',users),
    sb().from('nexora_reel_likes').select('reel_id,user_id').in('reel_id',ids),
    sb().from('nexora_reel_comments').select('reel_id').in('reel_id',ids),
    sb().from('nexora_follows').select('following_id').eq('follower_id',me).in('following_id',users)
   ]);
   results.forEach(assert);
   const profiles=new Map((results[0].data||[]).map(p=>[p.id,p]));
   const likes=results[1].data||[],cmts=results[2].data||[];
   liked=new Set(likes.filter(v=>v.user_id===me).map(v=>v.reel_id));
   following=new Set((results[3].data||[]).map(v=>v.following_id));
   reels=rows.map(r=>({...r,profile:profiles.get(r.user_id)||{},likes:likes.filter(l=>l.reel_id===r.id).length,comments:cmts.filter(c=>c.reel_id===r.id).length}));
   paint(previous);
  }catch(e){console.error('NEXORA Reels loading:',e);status('Reels yüklənmədi: '+(e.message||'Bağlantını yoxla'));}finally{loading=false;}
 };
 function paint(previous=null){
  observer?.disconnect();stopVideos();
  feed.innerHTML=reels.map((r,i)=>{
   const p=r.profile||{},src=sb().storage.from('nexora-reels').getPublicUrl(r.media_path).data.publicUrl;
   const isFollowing=following.has(r.user_id),owner=r.user_id===me;
   return '<article class="nx-reel" data-reel="'+esc(r.id)+'" role="article" aria-label="Reel '+(i+1)+'">'+
    '<video playsinline preload="'+(i===0?'metadata':'none')+'" loop muted src="'+esc(src)+'"></video>'+
    '<div class="nx-reel-info"><div class="nx-reel-author">'+(p.avatar_url?'<img src="'+esc(p.avatar_url)+'" alt="">':'<span class="nx-reel-avatar">'+esc((p.name||p.username||'N')[0].toUpperCase())+'</span>')+
    '<button type="button" data-profile="'+esc(p.username||'')+'">@'+esc(p.username||'istifadəçi')+'</button>'+
    (!owner?'<button class="nx-reel-follow '+(isFollowing?'is-following':'')+'" type="button" data-follow="'+esc(r.user_id)+'">'+(isFollowing?'İzləyirsən':'＋ İzlə')+'</button>':'')+
    '</div><p class="nx-reel-caption">'+esc(r.caption)+'</p></div>'+
    '<div class="nx-reel-actions"><button type="button" data-like="'+esc(r.id)+'" class="'+(liked.has(r.id)?'liked':'')+'" aria-label="Bəyən">'+icons.heart+'<span>'+r.likes+'</span></button>'+
    '<button type="button" data-comments="'+esc(r.id)+'" aria-label="Şərhlər">'+icons.comment+'<span>'+r.comments+'</span></button>'+
    '<button type="button" data-share="'+esc(r.id)+'" aria-label="Paylaş">'+icons.share+'<span>Paylaş</span></button>'+
    (owner?'<button type="button" class="nx-reel-delete" data-delete="'+esc(r.id)+'" aria-label="Reeli sil">'+icons.trash+'<span>Sil</span></button>':'')+
    '</div><div class="nx-reel-progress"><span></span></div></article>';
  }).join('');
  const cards=[...feed.querySelectorAll('.nx-reel')];
  observer=new IntersectionObserver(entries=>{
   if(!current()||comments.open||upload.open){stopVideos();return;}
   for(const entry of entries){
    const video=entry.target.querySelector('video');
    if(!video)continue;
    if(entry.isIntersecting && entry.intersectionRatio>=.65){
     pauseOthers(video);video.muted=false;
     video.play().catch(()=>{video.muted=true;video.play().catch(()=>{});});
    }else video.pause();
   }
  },{root:feed,threshold:[0,.65,1]});
  cards.forEach(c=>observer.observe(c));
  const selected=new URLSearchParams(location.search).get('reel');
  const chosen=cards.find(c=>c.dataset.reel===(selected||previous));
  if(chosen)chosen.scrollIntoView({block:'nearest'});
  else feed.scrollTop=0;
 }
 feed.addEventListener('timeupdate',e=>{const video=e.target;if(!(video instanceof HTMLVideoElement)||!video.duration)return;const bar=video.closest('.nx-reel')?.querySelector('.nx-reel-progress span');if(bar)bar.style.width=(100*video.currentTime/video.duration)+'%';},true);
 feed.addEventListener('click',async e=>{
  const b=e.target.closest('button');if(!b){const video=e.target.closest('video');if(video){if(video.paused){pauseOthers(video);video.muted=false;video.play().catch(()=>{});}else video.pause();}return;}
  try{
   if(b.dataset.profile){if(window.nexoraOpenProfile){stopVideos();window.nexoraOpenProfile(b.dataset.profile);}return;}
   if(b.dataset.like){b.disabled=true;const id=b.dataset.like;
    if(liked.has(id))assert(await sb().from('nexora_reel_likes').delete().eq('reel_id',id).eq('user_id',me));
    else assert(await sb().from('nexora_reel_likes').insert({reel_id:id,user_id:me}));
    const row=reels.find(r=>r.id===id);if(row)row.likes+=liked.has(id)?-1:1;
    if(liked.has(id))liked.delete(id);else liked.add(id);
    b.classList.toggle('liked',liked.has(id));b.querySelector('span').textContent=String(row?.likes??0);return;
   }
   if(b.dataset.comments){activeCommentId=b.dataset.comments;replyTo=null;$('nxReelsReplyContext').hidden=true;stopVideos();comments.showModal();await loadComments();return;}
   if(b.dataset.share){const url=location.origin+location.pathname+'?reel='+encodeURIComponent(b.dataset.share)+'#reels';const row=reels.find(r=>r.id===b.dataset.share);
    if(navigator.share)await navigator.share({title:'NEXORA Reels',text:row?.caption||'',url});
    else if(navigator.clipboard?.writeText){await navigator.clipboard.writeText(url);notice('Reel linki kopyalandı.');}
    else notice('Reel linki: '+url);return;
   }
   if(b.dataset.follow){const id=b.dataset.follow;b.disabled=true;
    const {data:privateProfile,error:pe}=await sb().from('nexora_profiles').select('is_private').eq('id',id).single();if(pe)throw pe;
    if(privateProfile?.is_private){notice('Gizli hesab üçün izləmə istəyini profilindən göndər.');return;}
    if(following.has(id)){assert(await sb().from('nexora_follows').delete().eq('follower_id',me).eq('following_id',id));following.delete(id);}
    else {assert(await sb().from('nexora_follows').insert({follower_id:me,following_id:id}));following.add(id);}
    feed.querySelectorAll('[data-follow="'+id+'"]').forEach(btn=>{btn.textContent=following.has(id)?'İzləyirsən':'＋ İzlə';btn.classList.toggle('is-following',following.has(id));});
    return;
   }
   if(b.dataset.delete){const row=reels.find(r=>r.id===b.dataset.delete);if(!row||row.user_id!==me)return;
    if(!await (window.nexoraConfirm?.('Reeli silmək istəyirsən?',{title:'Reeli sil',danger:true})??Promise.resolve(confirm('Reeli silmək istəyirsən?'))))return;
    assert(await sb().from('nexora_reels').delete().eq('id',row.id).eq('user_id',me));
    const storage=await sb().storage.from('nexora-reels').remove([row.media_path]);
    if(storage.error)console.warn('Reel media cleanup:',storage.error);
    reels=reels.filter(r=>r.id!==row.id);if(reels.length)paint();else status('Hələ Reel paylaşılmayıb.');notice('Reel silindi.');return;
   }
  }catch(err){if(err?.name!=='AbortError')notice(err.message||'Əməliyyat alınmadı.');}
  finally{if(b)b.disabled=false;}
 });
 async function loadComments(){
  const reel=activeCommentId;if(!reel)return;
  const {data,error}=await sb().from('nexora_reel_comments').select('id,reel_id,user_id,parent_id,body,created_at').eq('reel_id',reel).order('created_at',{ascending:true}).limit(250);
  if(error){$('nxReelsCommentsList').textContent=error.message;return;}
  const rows=data||[],ids=[...new Set(rows.map(r=>r.user_id))],map=new Map();
  if(ids.length){const {data:people}=await sb().from('nexora_profiles').select('id,username').in('id',ids);(people||[]).forEach(p=>map.set(p.id,p.username));}
  $('nxReelsCommentsTitle').textContent='Şərhlər · '+rows.length;
  $('nxReelsCommentsList').innerHTML=rows.map(c=>{
   const replying=rows.find(p=>p.id===c.parent_id);
   return '<article class="nx-reels-comment" style="'+(c.parent_id?'margin-left:22px;border-left:2px solid #9b6cf1':'')+'"><div class="nx-reels-comment-meta"><strong>@'+esc(map.get(c.user_id)||'istifadəçi')+'</strong><small>'+new Date(c.created_at).toLocaleString('az-AZ')+'</small></div>'+
   (replying?'<small>↳ @'+esc(map.get(replying.user_id)||'istifadəçi')+' cavabı</small>':'')+
   '<p>'+esc(c.body)+'</p><div class="nx-reels-comment-actions"><button type="button" data-reply="'+esc(c.id)+'" data-user="'+esc(map.get(c.user_id)||'istifadəçi')+'">Cavab ver</button>'+
   (c.user_id===me?'<button type="button" data-comment-delete="'+esc(c.id)+'">Sil</button>':'')+'</div></article>';
  }).join('')||'<p class="nx-reels-empty">İlk şərhi sən yaz!</p>';
 }
 $('nxReelsCommentsList').addEventListener('click',async e=>{
  const b=e.target.closest('button');if(!b)return;
  if(b.dataset.reply){replyTo=b.dataset.reply;$('nxReelsReplyContext').hidden=false;$('nxReelsReplyContext').textContent='@'+b.dataset.user+' istifadəçisinə cavab · ləğv etmək üçün toxun';$('nxReelsCommentInput').focus();return;}
  if(b.dataset.commentDelete){try{assert(await sb().from('nexora_reel_comments').delete().eq('id',b.dataset.commentDelete).eq('user_id',me));await loadComments();const row=reels.find(r=>r.id===activeCommentId);if(row){row.comments=Math.max(0,row.comments-1);const el=feed.querySelector('[data-comments="'+row.id+'"] span');if(el)el.textContent=row.comments;}}catch(err){notice(err.message);}}
 });
 $('nxReelsReplyContext').addEventListener('click',()=>{replyTo=null;$('nxReelsReplyContext').hidden=true;});
 $('nxReelsCommentForm').addEventListener('submit',async e=>{
  e.preventDefault();const text=$('nxReelsCommentInput').value.trim();if(!text||!activeCommentId)return;
  const btn=e.currentTarget.querySelector('button');btn.disabled=true;
  try{assert(await sb().from('nexora_reel_comments').insert({reel_id:activeCommentId,user_id:me,parent_id:replyTo,body:text}));
   $('nxReelsCommentInput').value='';replyTo=null;$('nxReelsReplyContext').hidden=true;await loadComments();
   const row=reels.find(r=>r.id===activeCommentId);if(row){row.comments++;const el=feed.querySelector('[data-comments="'+row.id+'"] span');if(el)el.textContent=row.comments;}
  }catch(err){notice(err.message);}finally{btn.disabled=false;}
 });
 const closeComments=()=>{comments.close();activeCommentId=null;replyTo=null;$('nxReelsReplyContext').hidden=true;};
 $('nxReelsCommentsClose').onclick=closeComments;
 comments.addEventListener('close',()=>{activeCommentId=null;replyTo=null;resumeVisible();});
 function resumeVisible(){if(!current()||comments.open||upload.open)return;const cards=[...feed.querySelectorAll('.nx-reel')];const top=feed.getBoundingClientRect();const c=cards.find(x=>Math.abs(x.getBoundingClientRect().top-top.top)<70);const v=c?.querySelector('video');if(v){pauseOthers(v);v.muted=false;v.play().catch(()=>{v.muted=true;v.play().catch(()=>{});});}}
 $('nxReelsUploadOpen').onclick=()=>{stopVideos();upload.showModal();};
 $('nxReelsUploadClose').onclick=()=>{if(!uploading)upload.close();};
 upload.addEventListener('close',()=>{if(previewURL){URL.revokeObjectURL(previewURL);previewURL=null;}if(!uploading){$('nxReelsUploadForm').reset();$('nxReelsUploadPreview').hidden=true;}$('nxReelsUploadStatus').textContent='';resumeVisible();});
 $('nxReelsUploadFile').addEventListener('change',e=>{
  if(previewURL){URL.revokeObjectURL(previewURL);previewURL=null;}
  const file=e.target.files?.[0],v=$('nxReelsUploadPreview');v.hidden=true;
  if(file&&file.type.startsWith('video/')){previewURL=URL.createObjectURL(file);v.src=previewURL;v.hidden=false;}
 });
 $('nxReelsUploadForm').onsubmit=async e=>{
  e.preventDefault();if(uploading)return;
  const file=$('nxReelsUploadFile').files?.[0],caption=$('nxReelsUploadCaption').value.trim(),btn=$('nxReelsUploadSubmit'),st=$('nxReelsUploadStatus');
  const formats={'video/mp4':'mp4','video/webm':'webm','video/quicktime':'mov'};
  if(!file||!formats[file.type]){st.textContent='MP4, WebM və ya MOV videosu seç.';return;}
  if(!file.size||file.size>30*1024*1024){st.textContent='Video boş olmamalı və 30 MB-dan böyük olmamalıdır.';return;}
  uploading=true;btn.disabled=true;let path=null;
  try{
   await user();const {data:profile,error:pe}=await sb().from('nexora_profiles').select('is_private').eq('id',me).single();if(pe)throw pe;
   if(profile.is_private)throw Error('Reels hamıya açıqdır. Paylaşmaq üçün hesabının məxfiliyini dəyiş.');
   const duration=await new Promise((resolve,reject)=>{
    const video=document.createElement('video'),url=URL.createObjectURL(file);
    const clean=()=>{URL.revokeObjectURL(url);video.removeAttribute('src');video.load();};
    video.preload='metadata';video.onloadedmetadata=()=>{const value=video.duration;clean();resolve(value);};video.onerror=()=>{clean();reject(Error('Video oxunmur. Başqa MP4/WebM faylı yoxla.'));};video.src=url;
   });
   if(!Number.isFinite(duration)||duration<1||duration>180)throw Error('Reels müddəti 1 saniyə ilə 3 dəqiqə arasında olmalıdır.');
   st.textContent='Video yüklənir...';
   path=me+'/'+crypto.randomUUID()+'.'+formats[file.type];
   const {error:upError}=await sb().storage.from('nexora-reels').upload(path,file,{contentType:file.type,upsert:false,cacheControl:'3600'});if(upError)throw upError;
   st.textContent='Reel paylaşılır...';
   const {error:insertError}=await sb().from('nexora_reels').insert({user_id:me,caption,media_path:path});if(insertError)throw insertError;
   path=null;$('nxReelsUploadForm').reset();if(previewURL){URL.revokeObjectURL(previewURL);previewURL=null;}$('nxReelsUploadPreview').hidden=true;upload.close();st.textContent='';notice('Reel paylaşıldı!');await refresh();
  }catch(err){st.textContent=err.message||'Yükləmə alınmadı.';if(path){await sb().storage.from('nexora-reels').remove([path]).catch(()=>{});}}
  finally{uploading=false;btn.disabled=false;}
 };
 $('nxReelsSettings').onclick=()=>{document.querySelector('[data-page="profile"]')?.click();setTimeout(()=>$('openSettings')?.click(),70);};
 document.addEventListener('nexora:page-change',e=>{if(e.detail?.page==='reels')setTimeout(()=>{refresh();},0);else stopVideos();const menuPages=new Set(['predictions','users','profile','notifications']);setTimeout(()=>document.querySelector('.main-nav .nx-mobile-menu-nav')?.classList.toggle('active',menuPages.has(e.detail?.page)||e.detail?.page==='nxMenu'),0);});
 document.addEventListener('visibilitychange',()=>{if(document.hidden)stopVideos();else resumeVisible();});
 window.addEventListener('offline',stopVideos);
 window.addEventListener('online',()=>{if(current()&&!reels.length)refresh();});
 window.addEventListener('hashchange',()=>{if(location.hash==='#reels'&&current())refresh();});
 if(location.hash==='#reels'||location.hash==='#nxMenu')setTimeout(()=>document.querySelector('.main-nav [data-page="'+location.hash.slice(1)+'"]')?.click(),150);
});
