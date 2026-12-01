/* Autoplay the single most visible NEXORA feed post video (Instagram-style). */
document.addEventListener('DOMContentLoaded',()=>{
 'use strict';
 const root=document.querySelector('.layout>main')||document.body;
 let observed=new Set(),ratios=new Map(),active=null,raf=0;
 const canPlay=video=>{
  if(document.hidden||!video?.isConnected)return false;
  const page=video.closest('.page');
  if(page&&!page.classList.contains('active'))return false;
  if(document.body.classList.contains('comments-sheet-open'))return false;
  if(document.querySelector('.nx-profile-video-viewer'))return false;
  return true;
 };
 const visiblePixels=video=>{
  const b=video.getBoundingClientRect();
  const top=Math.max(b.top,0),bottom=Math.min(b.bottom,innerHeight);
  const left=Math.max(b.left,0),right=Math.min(b.right,innerWidth);
  return Math.max(0,bottom-top)*Math.max(0,right-left);
 };
 const choose=()=>{
  raf=0;
  const videos=[...observed].filter(v=>v.isConnected);
  let best=null,largest=0;
  for(const video of videos){
   const pixels=canPlay(video)?visiblePixels(video):0;
   // Reject tiny slivers of video, but compare actual visible screen area.
   if(pixels>largest&&pixels>=Math.min(12000,Math.max(1200,video.clientWidth*video.clientHeight*.12))){
    best=video;largest=pixels;
   }
  }
  for(const video of videos){
   if(video!==best){
    if(!video.paused)video.pause();
   }
  }
  if(best){
   best.muted=true;best.defaultMuted=true;best.playsInline=true;best.loop=true;
   if(best!==active||best.paused){
    // A held video is intentionally paused; never override until release.
    if(!best.dataset.nxHeld)best.play().catch(()=>{});
   }
  }
  active=best;
 };
 const queue=()=>{if(!raf)raf=requestAnimationFrame(choose);};
 const observer=new IntersectionObserver(queue,{threshold:[0,.2,.4,.6,.8,1]});
 const refresh=()=>{
  for(const video of root.querySelectorAll('.post-card video.post-media')){
   if(observed.has(video))continue;
   observed.add(video);
   video.muted=true;video.defaultMuted=true;video.playsInline=true;video.loop=true;
   video.autoplay=true;video.preload='metadata';
   video.setAttribute('webkit-playsinline','');
   video.setAttribute('disablepictureinpicture','');
   video.setAttribute('disableremoteplayback','');
   observer.observe(video);
  }
  for(const video of [...observed]){
   if(!video.isConnected){observed.delete(video);observer.unobserve(video);}
  }
  queue();
 };
 // Posts are dynamically regenerated after Supabase requests.
 const mutation=new MutationObserver(()=>{refresh();});
 mutation.observe(root,{subtree:true,childList:true});
 addEventListener('scroll',queue,{passive:true,capture:true});
 addEventListener('resize',queue,{passive:true});
 document.addEventListener('visibilitychange',queue);
 document.addEventListener('nexora:page-change',()=>setTimeout(queue,0));
 document.addEventListener('nexora:reel-stats-changed',()=>setTimeout(refresh,0));
 refresh();
});
