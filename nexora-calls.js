/* NEXORA calls: signaling requires private Supabase Realtime authorization policies.
   Until server policies and TURN are configured, controls are intentionally unavailable. */
(() => {
  'use strict';
  const actions=['nxVoiceCall','nxVideoCall','nxGroupVoiceCall','nxGroupVideoCall'];
  const info='Səsli və görüntülü zənglər üçün təhlükəsiz WebRTC siqnallaşması və Supabase icazələri qurulmalıdır. Zəng hələ aktiv deyil.';
  const notify=()=>{if(typeof window.nexoraAlert==='function')window.nexoraAlert(info);else window.alert(info);};
  const wire=()=>{
    for(const id of actions){const b=document.getElementById(id);if(!b)continue;
      b.disabled=false;
      b.setAttribute('aria-description','Zəng xidməti hələ aktivləşdirilməyib');
      b.addEventListener('click',notify);
    }
  };
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',wire,{once:true});else wire();
})();
