/* Launch is a presentation layer only; never block app interaction indefinitely. */
(()=>{
 'use strict';
 const el=document.getElementById('nxLaunch');
 if(!el)return;
 const state=document.getElementById('nxLaunchState');
 const retry=document.getElementById('nxLaunchRetry');
 let ended=false;
 const setState=()=>{if(!state||ended)return;state.textContent=navigator.onLine?'NEXORA-ya qoşuluruq…':'İnternet bağlantısı yoxdur';if(retry)retry.hidden=navigator.onLine};
 const complete=()=>{if(ended)return;ended=true;el.classList.add('nx-launch-exit');el.setAttribute('aria-hidden','true');window.setTimeout(()=>el.remove(),470)};
 const slow=window.setTimeout(()=>{if(ended)return;state.textContent=navigator.onLine?'Bağlantı zəifdir. Yenidən yoxlaya bilərsiniz.':'İnternet bağlantısı yoxdur';retry.hidden=false},8500);
 const safety=window.setTimeout(complete,22000);
 retry?.addEventListener('click',()=>window.location.reload());
 window.addEventListener('offline',setState);
 window.addEventListener('online',()=>{setState();if(!ended&&retry)retry.hidden=true});
 if(document.readyState==='complete'){window.setTimeout(complete,280)}else window.addEventListener('load',()=>window.setTimeout(complete,280),{once:true});
 setState();
})();
