/* Autoplay the single most visible NEXORA feed post video (Instagram-style). */
document.addEventListener('DOMContentLoaded',()=>{
 'use strict';
 const root=document.querySelector('.layout>main')||document.body;
 let observed=new Set(),active=null,raf=0,soundUnlocked=false;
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
   best.playsInline=true;best.loop=true;
   // Browsers restrict autoplay with audio before the first user gesture.
   // Never silently force-feed mute once a gesture has unlocked sound.
   if(soundUnlocked){best.muted=false;best.defaultMuted=false;best.volume=1;}
   if(best!==active||best.paused){
    if(!best.dataset.nxHeld){
     if(soundUnlocked){
      best.play().catch(error=>console.warn('Feed video audio playback:',error));
     }else{
      best.muted=false;
      best.play().then(()=>{soundUnlocked=true;}).catch(()=>{
       // Only pre-gesture fallback: muted preview until the first interaction.
       if(!soundUnlocked){best.muted=true;best.play().catch(()=>{});}
      });
     }
    }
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
   video.muted=!soundUnlocked;video.defaultMuted=!soundUnlocked;video.playsInline=true;video.loop=true;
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
 // First normal interaction unlocks sound; it never toggles pause.
 const unlockSound=()=>{
  soundUnlocked=true;
  if(active?.isConnected&&canPlay(active)){
   active.muted=false;active.defaultMuted=false;active.volume=1;
   if(!active.dataset.nxHeld)active.play().catch(error=>console.warn('Audio unlock:',error));
  }
 };
 document.addEventListener('pointerdown',unlockSound,{passive:true});
 document.addEventListener('keydown',unlockSound);
 addEventListener('scroll',queue,{passive:true,capture:true});
 addEventListener('resize',queue,{passive:true});
 document.addEventListener('visibilitychange',queue);
 document.addEventListener('nexora:page-change',()=>setTimeout(queue,0));
 document.addEventListener('nexora:reel-stats-changed',()=>setTimeout(refresh,0));
 refresh();
});
