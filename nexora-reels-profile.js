/* NEXORA Reels cards shared by personal and public profiles. */
document.addEventListener('DOMContentLoaded',()=>{
 const sb=()=>window.nexoraSupabase;
 const escapeHTML=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const icon='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m8 5 11 7-11 7z"/></svg>';
 window.nexoraRenderProfileReels=async(container,profileId)=>{
  if(!container||!profileId)return;
  const token=Symbol('reels-gallery');container._nxReelsGalleryToken=token;
  container.innerHTML='<div class="empty-state">Reels yüklənir...</div>';
  try{
   const {data,error}=await sb().from('nexora_reels').select('id,caption,media_path,created_at').eq('user_id',profileId).order('created_at',{ascending:false}).limit(80);
   if(error)throw error;
   if(container._nxReelsGalleryToken!==token||!container.isConnected)return;
   if(!data?.length){container.innerHTML='<div class="empty-state">Hələ Reels videosu yoxdur.</div>';return;}
   const grid=document.createElement('div');grid.className='nx-reels-profile-grid';
   for(const reel of data){
    const item=document.createElement('button');item.type='button';item.className='nx-reels-profile-card';
    item.dataset.reelId=reel.id;item.setAttribute('aria-label','Reel aç: '+(reel.caption||'Video').slice(0,75));
    const video=document.createElement('video');video.playsInline=true;video.muted=true;
    video.preload='metadata';video.setAttribute('aria-hidden','true');
    const url=sb().storage.from('nexora-reels').getPublicUrl(reel.media_path).data.publicUrl;
    video.src=url+'#t=0.1';
    const play=document.createElement('span');play.className='nx-reels-profile-play';play.innerHTML=icon;
    const caption=document.createElement('span');caption.className='nx-reels-profile-caption';caption.textContent=reel.caption||'NEXORA Reels';
    item.append(video,play,caption);
    item.addEventListener('click',()=>window.nexoraOpenReel?.(reel.id));
    grid.append(item);
   }
   container.replaceChildren(grid);
  }catch(error){
   if(container._nxReelsGalleryToken===token&&container.isConnected)
    container.innerHTML='<div class="empty-state">Reels yüklənmədi: '+escapeHTML(error.message)+'</div>';
  }
 };
});
