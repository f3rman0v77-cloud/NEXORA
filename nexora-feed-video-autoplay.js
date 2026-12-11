/* NEXORA feed: only the most visible video plays, muted unless user enables sound. */
document.addEventListener('DOMContentLoaded',()=>{
 'use strict';
 const root=document.querySelector('.layout>main')||document.body;
 const observed=new Set();
 let active=null,raf=0;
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
  return Math.max(0,Math.min(b.bottom,innerHeight)-Math.max(0,b.top))
    *Math.max(0,Math.min(b.right,innerWidth)-Math.max(0,b.left));
 };
 const choose=()=>{
  raf=0;
  const videos=[...observed].filter(video=>video.isConnected);
  let best=null,largest=0;
  for(const video of videos){
   const pixels=canPlay(video)?visiblePixels(video):0;
   if(pixels>largest&&pixels>=Math.min(12000,Math.max(1200,video.clientWidth*video.clientHeight*.12))){
    best=video;largest=pixels;
   }
  }
  for(const video of videos)if(video!==best&&!video.paused)video.pause();
  if(best){
   best.playsInline=true;best.loop=true;
   const soundOn=best.dataset.nxSoundEnabled==='true';
   best.muted=!soundOn;
   best.defaultMuted=!soundOn;
   if(!best.dataset.nxHeld&&(best!==active||best.paused)){
    best.play().catch(error=>{
     if(!soundOn)return;
     // Do not misrepresent a browser-rejected unmuted autoplay as playing with sound.
     best.muted=true;
     best.dataset.nxSoundEnabled='false';
     best.closest('.nx-post-video-frame')?.querySelector('.nx-post-sound-toggle')?.setAttribute('aria-pressed','false');
     best.play().catch(()=>{});
     console.warn('Feed sound requires a direct gesture:',error);
    });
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
   video.dataset.nxSoundEnabled='false';
   video.muted=true;video.defaultMuted=true;
   video.playsInline=true;video.loop=true;video.autoplay=false;video.preload='none';
   video.setAttribute('webkit-playsinline','');
   video.setAttribute('disablepictureinpicture','');
   video.setAttribute('disableremoteplayback','');
   observer.observe(video);
  }
  for(const video of [...observed])if(!video.isConnected){observed.delete(video);observer.unobserve(video);}
  queue();
 };
 let refreshFrame=0;
 const mutation=new MutationObserver(()=>{if(!refreshFrame)refreshFrame=requestAnimationFrame(()=>{refreshFrame=0;refresh();});});
 mutation.observe(root,{subtree:true,childList:true});
 addEventListener('scroll',queue,{passive:true,capture:true});
 addEventListener('resize',queue,{passive:true});
 document.addEventListener('visibilitychange',queue);
 document.addEventListener('nexora:page-change',()=>setTimeout(queue,0));
 document.addEventListener('nexora:reel-stats-changed',()=>setTimeout(refresh,0));
 refresh();
});
