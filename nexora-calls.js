/* NEXORA WebRTC calling: Supabase SQL migration required. */
(()=>{'use strict';
const sb=()=>window.nexoraSupabase;
let self=null,directTarget=null,groupTarget=null,call=null,stream=null,peers=new Map(),channel=null,incomingChannel=null,seen=new Set(),pending=new Map(),ringTimer=null,ringContext=null,connectedAt=0,elapsedInterval=null,signalQueue=Promise.resolve(),callTimeout=null,signalPoll=null,signalPolling=false;
const $=id=>document.getElementById(id);
const modal=document.createElement('dialog');modal.id='nxCallDialog';modal.className='nx-call-dialog';
modal.innerHTML='<section class="nx-call-panel"><p class="nx-call-brand">NEXORA · Zəng</p><h2 id="nxCallTitle">Zəng</h2><p id="nxCallStatus" role="status">Bağlanır...</p><p id="nxCallDeviceNote" role="status" hidden></p><p id="nxCallDuration" aria-label="Danışıq müddəti" hidden>00:00</p><div id="nxCallVideos" class="nx-call-videos"></div><div class="nx-call-buttons"><button type="button" id="nxCallAccept" hidden>Qəbul et</button><button type="button" id="nxCallMute">Mikrofon</button><button type="button" id="nxCallCamera">Kamera</button><button type="button" id="nxCallSpeaker" aria-label="Səs çıxışı">Dinamik</button><button type="button" id="nxCallEnd">Zəngi bitir</button></div><div id="nxCallMediaBadges" class="nx-call-media-badges" role="status" aria-live="polite" hidden><span id="nxCallMutedBadge" hidden>Mikrofon söndürülüb</span><span id="nxCallCameraOffBadge" hidden>Kamera bağlıdır</span></div></section>';
document.body.append(modal);
const say=t=>{$('nxCallStatus').textContent=t};
const deviceMessage=t=>{const n=$('nxCallDeviceNote');if(!n)return;n.textContent=t||'';n.hidden=!t};

const nxIcon=(paths)=>'<svg class="nx-call-svg" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+paths+'</svg>';
const nxIcons={
 mic:nxIcon('<rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10a7 7 0 0 0 14 0M12 17v5m-4 0h8"/>'),
 micOff:nxIcon('<path d="m2 2 20 20M9 9v2a3 3 0 0 0 5.1 2.1M15 9V5a3 3 0 0 0-5.9-.8M5 10a7 7 0 0 0 12 4.9M19 10a7 7 0 0 1-.9 3.5M12 17v5m-4 0h8"/>'),
 video:nxIcon('<rect x="3" y="5" width="13" height="14" rx="2"/><path d="m16 10 5-3v10l-5-3"/>'),
 videoOff:nxIcon('<path d="m2 2 20 20M10 5h4a2 2 0 0 1 2 2v3l5-3v10l-2.2-1.3M16 17a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7c0-.3.1-.6.2-.8"/>'),
 speaker:nxIcon('<path d="M11 5 6 9H3v6h3l5 4V5Z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14"/>'),
 hangup:nxIcon('<path d="M2 16.1v-2c0-1 .5-1.9 1.4-2.4a18 18 0 0 1 17.2 0c.9.5 1.4 1.4 1.4 2.4v2a2 2 0 0 1-2 2h-2.1a2 2 0 0 1-2-1.9l-.2-2.1a13 13 0 0 0-7.4 0l-.2 2.1a2 2 0 0 1-2 1.9H4a2 2 0 0 1-2-2Z"/>'),
 accept:nxIcon('<path d="M22 16.9v2a2 2 0 0 1-2.2 2A19.8 19.8 0 0 1 3.1 4.2 2 2 0 0 1 5.1 2h2a2 2 0 0 1 2 1.7l.4 2.8a2 2 0 0 1-.6 1.8L7.1 10a16 16 0 0 0 6.9 6.9l1.7-1.8a2 2 0 0 1 1.8-.6l2.8.4A2 2 0 0 1 22 16.9Z"/>')
};
function paintCallButton(id,svg,label,off=false){
 const button=$(id);if(!button)return;
 button.classList.add('nx-call-control');
 button.classList.toggle('is-off',off);
 button.setAttribute('aria-label',label);
 button.setAttribute('title',label);
 button.setAttribute('aria-pressed',String(off));
 button.replaceChildren();
 const icon=document.createElement('span');icon.className='nx-call-control-icon';icon.innerHTML=svg;
 const caption=document.createElement('span');caption.className='nx-call-control-label';caption.textContent=label;
 button.append(icon,caption);
}
function updateCallControlUI(){
 const tracks=stream?.getAudioTracks()||[],videos=stream?.getVideoTracks()||[];
 const hasMic=tracks.some(t=>t.readyState==='live');
 const hasCam=videos.some(t=>t.readyState==='live');
 const micOn=tracks.some(t=>t.readyState==='live'&&t.enabled);
 const camOn=videos.some(t=>t.readyState==='live'&&t.enabled);
 const incoming=$('nxCallAccept')&&!$('nxCallAccept').hidden;
 paintCallButton('nxCallMute',micOn?nxIcons.mic:nxIcons.micOff,micOn?'Mikrofon':'Səssiz',!micOn);
 paintCallButton('nxCallCamera',camOn?nxIcons.video:nxIcons.videoOff,camOn?'Kamera':'Kamera bağlı',!camOn);
 paintCallButton('nxCallAccept',nxIcons.accept,'Qəbul et');
 paintCallButton('nxCallSpeaker',nxIcons.speaker,'Dinamik');
 paintCallButton('nxCallEnd',nxIcons.hangup,incoming?'Rədd et':'Zəngi bitir');
 $('nxCallMute').disabled=!hasMic;
 $('nxCallCamera').disabled=!hasCam;
 const badges=$('nxCallMediaBadges'),muted=$('nxCallMutedBadge'),camOff=$('nxCallCameraOffBadge');
 const visible=!!call&&!incoming&&!!stream;
 muted.hidden=!visible||micOn;
 camOff.hidden=!visible||call.mode!=='video'||camOn;
 badges.hidden=muted.hidden&&camOff.hidden;
}


const audioConstraint=()=>({echoCancellation:true,noiseSuppression:true,autoGainControl:true});
async function acquireMedia(mode){
  if(!navigator.mediaDevices?.getUserMedia)throw Error('Bu brauzerdə mikrofon və kamera üçün HTTPS dəstəyi mövcud deyil.');
  // A missing camera must not prevent voice communication.
  try{
    const captured=await navigator.mediaDevices.getUserMedia({audio:audioConstraint(),video:mode==='video'});
    deviceMessage('');
    return captured;
  }catch(err){
    if(!['NotFoundError','DevicesNotFoundError','OverconstrainedError'].includes(err?.name))throw err;
    if(mode==='video'){
      try{
        const audioOnly=await navigator.mediaDevices.getUserMedia({audio:audioConstraint(),video:false});
        deviceMessage('Kamera tapılmadı. Qarşı tərəfin görüntüsünü görə bilərsən, sənin kameran bağlıdır.');
        return audioOnly;
      }catch(audioErr){
        if(!['NotFoundError','DevicesNotFoundError','OverconstrainedError'].includes(audioErr?.name))throw audioErr;
      }
    }
    // Without a microphone WebRTC can still receive audio/video using recvonly transceivers.
    deviceMessage('Mikrofon tapılmadı. Zəng yalnız dinləmə rejimindədir. Danışmaq üçün mikrofon qoş.');
    return new MediaStream();
  }
}
const processSignal=row=>{signalQueue=signalQueue.catch(()=>{}).then(()=>signal(row));signalQueue.catch(err=>console.error('Call signal processing failed:',err));};
function updateDuration(){if(!connectedAt)return;const secs=Math.floor((Date.now()-connectedAt)/1000),h=Math.floor(secs/3600),m=Math.floor(secs%3600/60),ss=secs%60;$('nxCallDuration').textContent=(h?String(h).padStart(2,'0')+':':'')+String(m).padStart(2,'0')+':'+String(ss).padStart(2,'0')}
function connected(){if(!call||connectedAt)return;if(callTimeout){clearTimeout(callTimeout);callTimeout=null;}connectedAt=Date.now();$('nxCallDuration').hidden=false;updateDuration();elapsedInterval=setInterval(updateDuration,1000);say('Zəng davam edir')}
function callScreen(mode,incoming=false){modal.classList.remove('nx-call-ui-hidden');modal.dataset.mode=mode;deviceMessage('');$('nxCallDuration').hidden=true;$('nxCallDuration').textContent='00:00';$('nxCallMute').hidden=incoming;$('nxCallCamera').hidden=incoming||mode!=='video';$('nxCallVideos').replaceChildren();updateCallControlUI();}

const stopRing=()=>{if(ringTimer){clearInterval(ringTimer);ringTimer=null}ringContext?.close().catch(()=>{});ringContext=null};
function ring(){stopRing();try{const Context=window.AudioContext||window.webkitAudioContext;if(!Context)return;ringContext=new Context();const play=()=>{if(!ringContext||ringContext.state!=='running')return;for(const [offset,freq] of [[0,440],[0.24,480]]){const o=ringContext.createOscillator(),g=ringContext.createGain(),at=ringContext.currentTime+offset;o.type='sine';o.frequency.value=freq;g.gain.setValueAtTime(.0001,at);g.gain.exponentialRampToValueAtTime(.07,at+.03);g.gain.exponentialRampToValueAtTime(.0001,at+.20);o.connect(g).connect(ringContext.destination);o.start(at);o.stop(at+.22)}};ringContext.resume().then(play).catch(()=>{});ringTimer=setInterval(play,2400)}catch(e){console.warn('Ringtone unavailable',e)}}
modal.addEventListener('cancel',e=>e.preventDefault());

const show=()=>{if(!modal.open)modal.showModal()};
async function auth(){const {data,error}=await sb().auth.getUser();if(error||!data?.user)throw Error('Zəng üçün hesabına daxil ol.');self=data.user.id;return self;}
async function send(to,payload){const {error}=await sb().from('nexora_call_signals').insert({call_id:call.id,sender_id:self,recipient_id:to,payload});if(error)throw error;}
async function selectSpeakerOutput(){
  const devices=$('nxCallVideos').querySelectorAll('.nx-remote-video');
  if(!devices.length){deviceMessage('Qarşı tərəfin səs axını hələ açılmayıb.');return;}
  const supportsSink=Array.from(devices).every(v=>typeof v.setSinkId==='function');
  if(!supportsSink){
    deviceMessage('Bu cihazın brauzeri dinamik/qulaqlıq keçidini dəstəkləmir. Səs çıxışını telefonun sistemindən dəyiş.');
    return;
  }
  try{
    let selected=null;
    if(typeof navigator.mediaDevices?.selectAudioOutput==='function'){
      selected=await navigator.mediaDevices.selectAudioOutput();
    }else if(typeof navigator.mediaDevices?.enumerateDevices==='function'){
      const outputs=(await navigator.mediaDevices.enumerateDevices()).filter(d=>d.kind==='audiooutput');
      const speaker=outputs.find(d=>/speaker|dinamik|hoparlör/i.test(d.label));
      selected=speaker||(outputs.length===1?outputs[0]:null);
    }
    if(!selected?.deviceId){
      deviceMessage('Bu brauzer dinamik seçimini təqdim etmir. Telefonun səs çıxışı ayarından dəyiş.');
      return;
    }
    await Promise.all(Array.from(devices,v=>v.setSinkId(selected.deviceId)));
    deviceMessage('Səs çıxışı: '+(selected.label||'seçilən cihaz'));
    resumeRemoteMedia();
  }catch(err){
    console.warn('Audio output selection:',err);
    deviceMessage('Səs çıxışı dəyişdirilə bilmədi. Brauzerin icazələrini yoxla.');
  }
}
function resumeRemoteMedia(){
 for(const v of $('nxCallVideos').querySelectorAll('.nx-remote-video')){
  v.muted=false;v.volume=1;
  v.play().catch(err=>{
   console.warn('Remote media playback:',err);
   if(err.name==='NotAllowedError')deviceMessage('Səsi və görüntünü aktivləşdirmək üçün zəng ekranına toxun.');
  });
 }
}
function video(id,media,muted){
 let v=document.getElementById('nxCallVideo-'+id);
 if(!v){
  v=document.createElement(!muted&&call?.mode==='audio'?'audio':'video');
  v.id='nxCallVideo-'+id;v.autoplay=true;v.playsInline=true;v.muted=!!muted;
  v.className=muted?'nx-local-video':'nx-remote-video';
  $('nxCallVideos').append(v);
 }
 if(v.srcObject!==media)v.srcObject=media;
 if(!muted){v.muted=false;v.volume=1;v.onloadedmetadata=resumeRemoteMedia;}
 v.play().catch(err=>{
  console.warn('Media playback:',err);
  if(!muted)deviceMessage('Qarşı tərəfin səsini eşitmək üçün zəng ekranına toxun.');
 });
}
async function media(){
 if(stream)return stream;
 stream=await acquireMedia(call.mode);
 if(stream.getVideoTracks().length)video('local',stream,true);
 updateCallControlUI();
 $('nxCallMute').disabled=!stream.getAudioTracks().length;
 $('nxCallCamera').disabled=!stream.getVideoTracks().length;
 return stream;
}
async function checkMediaFlow(pc){
 await new Promise(resolve=>setTimeout(resolve,5500));
 if(!call||pc.connectionState!=='connected')return;
 const stats=await pc.getStats();
 let incomingAudio=0,incomingVideo=0,outgoingAudio=0;
 stats.forEach(s=>{
  if(s.type==='inbound-rtp'&&!s.isRemote){if(s.kind==='audio'||s.mediaType==='audio')incomingAudio+=s.bytesReceived||0;if(s.kind==='video'||s.mediaType==='video')incomingVideo+=s.bytesReceived||0;}
  if(s.type==='outbound-rtp'&&!s.isRemote&&(s.kind==='audio'||s.mediaType==='audio'))outgoingAudio+=s.bytesSent||0;
 });
 if(!stream?.getAudioTracks().some(t=>t.enabled&&t.readyState==='live'))deviceMessage('Mikrofon aktiv deyil. Telefonun mikrofon icazəsini yoxla.');
 else if(!outgoingAudio)deviceMessage('Mikrofon səsi ötürülmür. Zəng icazəsini və şəbəkəni yoxla.');
 else if(!incomingAudio)deviceMessage('Bağlantı qurulub, amma qarşı tərəfdən səs gəlmir. Qarşı tərəfin mikrofonunu yoxlayın.');
 else if(call.mode==='video'&&!incomingVideo)deviceMessage('Səs bağlantısı mövcuddur, amma qarşı tərəfin videosu gəlmir. Kamera icazəsini yoxlayın.');
}
async function peer(id,initiator){if(peers.has(id))return peers.get(id);const defaultIce=[{urls:['stun:stun.l.google.com:19302','stun:stun1.l.google.com:19302']}];
 const providedIce=Array.isArray(window.NEXORA_ICE_SERVERS)?window.NEXORA_ICE_SERVERS.filter(s=>s&&typeof s.urls==='string'||s&&Array.isArray(s.urls)):[];
 const pc=new RTCPeerConnection({iceServers:[...defaultIce,...providedIce]});peers.set(id,pc);const local=await media();
 local.getTracks().forEach(t=>pc.addTrack(t,local));
 if(!local.getAudioTracks().length)pc.addTransceiver('audio',{direction:'recvonly'});
 if(call.mode==='video'&&!local.getVideoTracks().length)pc.addTransceiver('video',{direction:'recvonly'});pc.ontrack=e=>{
  let remote=pc._nxRemoteStream;
  if(!remote){remote=new MediaStream();pc._nxRemoteStream=remote;}
  if(!remote.getTracks().some(t=>t.id===e.track.id))remote.addTrack(e.track);
  video(id,remote,false);
  e.track.addEventListener('unmute',resumeRemoteMedia);
  e.track.addEventListener('ended',()=>{if(call)say('Qarşı tərəfin '+(e.track.kind==='audio'?'mikrofon':'kamera')+' axını dayandı.');});
 };pc.onicecandidate=e=>{if(e.candidate)send(id,{type:'ice',candidate:e.candidate.toJSON()}).catch(console.error)};pc.onconnectionstatechange=()=>{if(pc.connectionState==='connected'){connected();resumeRemoteMedia();checkMediaFlow(pc).catch(console.warn);}if(pc.connectionState==='failed')say('Bağlantı alınmadı. Mobil şəbəkələrdə TURN serveri tələb oluna bilər.');if(pc.connectionState==='disconnected'&&connectedAt)say('Bağlantı bərpa olunur…')};if(initiator){const offer=await pc.createOffer();await pc.setLocalDescription(offer);await send(id,{type:'offer',sdp:pc.localDescription.toJSON()})}return pc;}
async function signal(row){if(!call||row.call_id!==call.id||row.sender_id===self||seen.has(row.id))return;const id=row.sender_id,p=row.payload||{};if(p.type==='offer'){const pc=await peer(id,false);await pc.setRemoteDescription(p.sdp);const answer=await pc.createAnswer();await pc.setLocalDescription(answer);await send(id,{type:'answer',sdp:pc.localDescription.toJSON()});}else if(p.type==='answer'){const pc=peers.get(id);if(pc)await pc.setRemoteDescription(p.sdp);}else if(p.type==='ice'){const pc=peers.get(id);if(pc?.remoteDescription)await pc.addIceCandidate(p.candidate);else{const a=pending.get(id)||[];a.push(p.candidate);pending.set(id,a);}}const pc=peers.get(id);if(pc?.remoteDescription&&pending.has(id)){for(const c of pending.get(id))await pc.addIceCandidate(c).catch(console.warn);pending.delete(id);}seen.add(row.id);}
async function syncSignals(){
  if(!call||signalPolling)return;
  signalPolling=true;
  const callId=call.id;
  try{
   const {data,error}=await sb().from('nexora_call_signals').select('*')
    .eq('call_id',callId).eq('recipient_id',self).limit(500);
   if(error)throw error;
   if(!call||call.id!==callId)return;
   // Always apply the offer/answer before buffered ICE candidates.
   const ordered=(data||[]).filter(row=>!seen.has(row.id)).sort((a,b)=>{
    const rank=t=>t==='offer'?0:t==='answer'?1:2;
    return rank(a.payload?.type)-rank(b.payload?.type);
   });
   for(const row of ordered)processSignal(row);
  }catch(error){console.warn('Call signalling sync:',error);}
  finally{signalPolling=false;}
 }
 async function watch(){
  if(channel)await sb().removeChannel(channel);
  if(signalPoll){clearInterval(signalPoll);signalPoll=null;}
  const watchedCall=call.id;
  channel=sb().channel('nx-call-'+watchedCall)
   .on('postgres_changes',{event:'INSERT',schema:'public',table:'nexora_call_signals',filter:'recipient_id=eq.'+self},e=>{if(call?.id===watchedCall)processSignal(e.new);})
   .on('postgres_changes',{event:'UPDATE',schema:'public',table:'nexora_calls',filter:'id=eq.'+watchedCall},e=>{if(e.new.status==='ended')end(false).catch(console.error);})
   .subscribe();
  // Realtime delivery is not guaranteed after Android backgrounding or reconnecting.
  await syncSignals();
  signalPoll=setInterval(()=>{if(call?.id===watchedCall)syncSignals();},1800);
 }
async function end(update=true){modal.classList.remove('nx-call-ui-hidden');stopRing();if(callTimeout){clearTimeout(callTimeout);callTimeout=null;}if(signalPoll){clearInterval(signalPoll);signalPoll=null;}if(elapsedInterval)clearInterval(elapsedInterval);elapsedInterval=null;connectedAt=0;signalQueue=Promise.resolve();const old=call;call=null;for(const pc of peers.values())pc.close();peers.clear();pending.clear();seen.clear();stream?.getTracks().forEach(t=>t.stop());stream=null;$('nxCallVideos').replaceChildren();$('nxCallMediaBadges').hidden=true;if(channel){sb().removeChannel(channel);channel=null;}if(modal.open)modal.close();deviceMessage('');if(update&&old){const {error}=await sb().from('nexora_calls').update({status:'ended'}).eq('id',old.id);if(error)console.error('Failed to end call:',error);}}
async function start(mode,group){try{if(call)return;await auth();const target=group?groupTarget:directTarget;if(!target)throw Error('Əvvəlcə söhbət seç.');const payload={caller_id:self,mode};if(group)payload.group_id=target.id;else payload.recipient_id=target.id;
if(!navigator.mediaDevices?.getUserMedia)throw Error('Zəng üçün HTTPS və mikrofon/kamera icazəsi lazımdır.');
stream=await acquireMedia(mode);
const {data,error}=await sb().from('nexora_calls').insert(payload).select().single();if(error)throw error;call=data;callScreen(mode);show();if(!stream.getAudioTracks().length)deviceMessage('Mikrofon tapılmadı. Bu zəngdə yalnız dinləyə bilərsən.');else if(mode==='video'&&!stream.getVideoTracks().length)deviceMessage('Kamera tapılmadı. Qarşı tərəfin görüntüsünü görə bilərsən.');$('nxCallMute').disabled=!stream.getAudioTracks().length;$('nxCallCamera').disabled=!stream.getVideoTracks().length;updateCallControlUI();$('nxCallTitle').textContent=(group?'Qrup: ':'')+target.name;say('Zəng başlayır...');$('nxCallAccept').hidden=true;if(stream.getVideoTracks().length)video('local',stream,true);await watch();callTimeout=setTimeout(()=>{if(call?.id===data.id&&!connectedAt){say('Zəngə cavab verilmədi.');end().catch(console.error);}},90000);if(group){const {data:members,error:e}=await sb().from('nexora_group_members').select('user_id').eq('group_id',target.id);if(e)throw e;for(const m of members||[])if(m.user_id!==self)await peer(m.user_id,true);}else await peer(target.id,true);say('Qarşı tərəfin cavabı gözlənilir...');}catch(e){await end();alert('Zəng: '+e.message);}}
async function incoming(row){if(call||row.caller_id===self||row.status!=='ringing'||Date.now()-new Date(row.created_at).getTime()>90000)return;call=row;callScreen(row.mode,true);show();ring();$('nxCallTitle').textContent=(row.group_id?'Qrup ':'')+(row.mode==='video'?'görüntülü':'səsli')+' zəngi';say('Gələn zəng · Qəbul et və ya rədd et');$('nxCallAccept').hidden=false;updateCallControlUI();try{const {data:profile}=await sb().from('nexora_profiles').select('name,username').eq('id',row.caller_id).maybeSingle();if(call?.id===row.id&&profile)$('nxCallTitle').textContent=profile.name||('@'+profile.username)||'Gələn zəng';}catch(e){console.warn('Caller name',e)}}
async function accept(){try{stopRing();$('nxCallMute').hidden=false;$('nxCallCamera').hidden=call.mode!=='video';await media();{const {error}=await sb().from('nexora_calls').update({status:'active'}).eq('id',call.id);if(error)throw error;}$('nxCallAccept').hidden=true;updateCallControlUI();await watch();say('Bağlantı qurulur…');}catch(e){alert(e.message);await end();}}
async function init(){try{await auth();if(incomingChannel)await sb().removeChannel(incomingChannel);incomingChannel=sb().channel('nx-incoming-'+self).on('postgres_changes',{event:'INSERT',schema:'public',table:'nexora_calls'},e=>incoming(e.new)).on('postgres_changes',{event:'UPDATE',schema:'public',table:'nexora_calls'},e=>{if(call?.id===e.new.id&&e.new.status==='ended')end(false).catch(console.error);}).subscribe();const {data}=await sb().from('nexora_calls').select('*').eq('status','ringing').order('created_at',{ascending:false}).limit(10);for(const item of data||[])if(item.caller_id!==self){incoming(item);break;}const requested=location.hash.match(/call=([0-9a-f-]{36})/i)?.[1];if(requested&&!call){const {data:requestedCall}=await sb().from('nexora_calls').select('*').eq('id',requested).single();if(requestedCall){await incoming(requestedCall);if(call?.id===requested&&/call-action=decline/.test(location.hash))await end();}}}catch(e){console.warn('Calls not configured:',e.message)}}
window.addEventListener('hashchange',async()=>{if(call||!self)return;const id=location.hash.match(/call=([0-9a-f-]{36})/i)?.[1];if(!id)return;const {data}=await sb().from('nexora_calls').select('*').eq('id',id).single();if(data){await incoming(data);if(call?.id===id&&/call-action=decline/.test(location.hash))await end();}});
document.addEventListener('nexora:direct-selected',e=>{directTarget={id:e.detail.userId,name:e.detail.name};});document.addEventListener('nexora:group-selected',e=>{groupTarget={id:e.detail.groupId,name:e.detail.name};});
function setupCallLauncher(id,mode,group){
 const b=$(id);
 if(!b||b.dataset.nxCallBound==='true')return;
 b.dataset.nxCallBound='true';
 b.disabled=false;
 b.classList.add('nx-call-header-action');
 b.classList.toggle('nx-call-header-video',mode==='video');
 b.setAttribute('aria-label',(group?'Qrup ':'')+(mode==='video'?'görüntülü zəngi':'səsli zəng'));
 const icon=document.createElement('span');
 icon.className='nx-call-header-icon';
 icon.innerHTML=mode==='video'?nxIcons.video:nxIcon('<path d="M22 16.9v2a2 2 0 0 1-2.2 2A19.8 19.8 0 0 1 3.1 4.2 2 2 0 0 1 5.1 2h2a2 2 0 0 1 2 1.7l.4 2.8a2 2 0 0 1-.6 1.8L7.1 10a16 16 0 0 0 6.9 6.9l1.7-1.8a2 2 0 0 1 1.8-.6l2.8.4A2 2 0 0 1 22 16.9Z"/>');
 b.replaceChildren(icon);
 b.addEventListener('click',()=>start(mode,group));
}
document.addEventListener('nexora:group-call-buttons-ready',()=>{
 setupCallLauncher('nxGroupVoiceCall','audio',true);
 setupCallLauncher('nxGroupVideoCall','video',true);
});
function wire(){
 for(const [id,mode,group] of [['nxVoiceCall','audio',false],['nxVideoCall','video',false],['nxGroupVoiceCall','audio',true],['nxGroupVideoCall','video',true]]){
  setupCallLauncher(id,mode,group);
 }$('nxCallAccept').onclick=()=>{resumeRemoteMedia();accept();};$('nxCallEnd').onclick=()=>end().catch(console.error);modal.addEventListener('click',e=>{
  resumeRemoteMedia();
  if(!call||call.mode!=='video'||!$('nxCallAccept').hidden)return;
  if(e.target.closest('button'))return;
  if(e.target.closest('.nx-call-panel'))modal.classList.toggle('nx-call-ui-hidden');
});$('nxCallSpeaker').onclick=selectSpeakerOutput;$('nxCallMute').onclick=()=>{if(!stream)return;const tracks=stream.getAudioTracks();const next=!tracks.some(t=>t.enabled);for(const t of tracks)t.enabled=next;updateCallControlUI();};$('nxCallCamera').onclick=()=>{if(!stream)return;const tracks=stream.getVideoTracks();const next=!tracks.some(t=>t.enabled);for(const t of tracks)t.enabled=next;updateCallControlUI();};updateCallControlUI();init();sb()?.auth?.onAuthStateChange((event,session)=>{if(event==='SIGNED_IN'&&session?.user?.id&&session.user.id!==self){init().catch(console.error);}if(event==='SIGNED_OUT'){self=null;if(incomingChannel){sb().removeChannel(incomingChannel);incomingChannel=null;}end(false).catch(console.error);}});}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',wire,{once:true});else wire();
})();
