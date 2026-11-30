/* NEXORA WebRTC calling: Supabase SQL migration required. */
(()=>{'use strict';
const sb=()=>window.nexoraSupabase;
let self=null,directTarget=null,groupTarget=null,call=null,stream=null,peers=new Map(),channel=null,incomingChannel=null,seen=new Set(),pending=new Map(),ringTimer=null,ringContext=null,connectedAt=0,elapsedInterval=null,signalQueue=Promise.resolve(),callTimeout=null,preferredMicId='';
const $=id=>document.getElementById(id);
const modal=document.createElement('dialog');modal.id='nxCallDialog';modal.className='nx-call-dialog';
modal.innerHTML='<section class="nx-call-panel"><p class="nx-call-brand">NEXORA · Zəng</p><h2 id="nxCallTitle">Zəng</h2><p id="nxCallStatus" role="status">Bağlanır...</p><p id="nxCallDeviceNote" role="status" hidden></p><details class="nx-call-device-tools" id="nxCallMicPanel"><summary>🎙 Mikrofon ayarları və yoxlama</summary><div class="nx-call-mic-body"><label for="nxCallMicrophone">İstifadə ediləcək mikrofon</label><div class="nx-call-mic-row"><select id="nxCallMicrophone" aria-label="Zəngdə istifadə ediləcək mikrofon"><option value="">Standart mikrofon</option></select><button type="button" id="nxCallRefreshDevices">Yenilə</button></div><div class="nx-call-mic-test"><div class="nx-call-mic-top"><strong>Səs səviyyəsi</strong><span id="nxCallMicStatus" role="status">Yoxlama başladılmayıb</span></div><div class="nx-call-mic-meter" role="progressbar" aria-label="Mikrofonun səs səviyyəsi" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" id="nxCallMicMeter"><span id="nxCallMicLevel"></span></div><button type="button" id="nxCallMicTest">Mikrofonu sına</button></div><p class="nx-call-mic-help">Danışanda bənövşəyi xətt hərəkət etməlidir. Səs yazılmır və heç yerə göndərilmir.</p></div></details><p id="nxCallDuration" aria-label="Danışıq müddəti" hidden>00:00</p><div id="nxCallVideos" class="nx-call-videos"></div><div class="nx-call-buttons"><button type="button" id="nxCallAccept" hidden>Qəbul et</button><button type="button" id="nxCallMute">Mikrofon</button><button type="button" id="nxCallCamera">Kamera</button><button type="button" id="nxCallEnd">Zəngi bitir</button></div></section>';
document.body.append(modal);
const say=t=>{$('nxCallStatus').textContent=t};
const deviceMessage=t=>{const n=$('nxCallDeviceNote');if(!n)return;n.textContent=t||'';n.hidden=!t};

let nxMicTest=null;
function stopMicTest(){
 const t=nxMicTest;nxMicTest=null;
 if(t){cancelAnimationFrame(t.frame);t.ctx.close().catch(()=>{});if(t.owned)t.media.getTracks().forEach(track=>track.stop());}
 const level=$('nxCallMicLevel'),meter=$('nxCallMicMeter'),btn=$('nxCallMicTest');
 if(level)level.style.width='0%';if(meter)meter.setAttribute('aria-valuenow','0');
 if(btn)btn.textContent='Mikrofonu sına';
}
async function toggleMicTest(){
 if(nxMicTest){stopMicTest();$('nxCallMicStatus').textContent='Yoxlama dayandırıldı';return;}
 const btn=$('nxCallMicTest');btn.disabled=true;$('nxCallMicStatus').textContent='Mikrofon yoxlanılır…';
 let testMedia=null,owned=false,ctx=null;
 try{
  if(!navigator.mediaDevices?.getUserMedia)throw Error('Bu brauzerdə mikrofon dəstəklənmir.');
  if(stream?.getAudioTracks().some(t=>t.readyState==='live') && !preferredMicId){testMedia=stream;}
  else {testMedia=await navigator.mediaDevices.getUserMedia({audio:audioConstraint(),video:false});owned=true;}
  const AudioContextClass=window.AudioContext||window.webkitAudioContext;
  if(!AudioContextClass)throw Error('Brauzer səs analizini dəstəkləmir.');
  ctx=new AudioContextClass();
  await ctx.resume();
  const source=ctx.createMediaStreamSource(testMedia);
  const analyser=ctx.createAnalyser();
  analyser.fftSize=1024;source.connect(analyser);
  const values=new Uint8Array(analyser.fftSize);
  const test={media:testMedia,owned,ctx,frame:0};
  nxMicTest=test;
  btn.textContent='Yoxlamanı dayandır';
  $('nxCallMicStatus').textContent='Danış və indikatoru yoxla';
  const draw=()=>{
   if(nxMicTest!==test)return;
   analyser.getByteTimeDomainData(values);
   let sum=0;
   for(const v of values){const n=(v-128)/128;sum+=n*n;}
   const rms=Math.sqrt(sum/values.length);
   const pct=Math.max(0,Math.min(100,Math.round(rms*320)));
   $('nxCallMicLevel').style.width=pct+'%';
   $('nxCallMicMeter').setAttribute('aria-valuenow',String(pct));
   test.frame=requestAnimationFrame(draw);
  };
  draw();
 }catch(err){
  if(ctx)ctx.close().catch(()=>{});
  if(owned&&testMedia)testMedia.getTracks().forEach(t=>t.stop());
  const message=err.name==='NotAllowedError'?'Brauzerdə mikrofon icazəsi bağlıdır.':err.name==='NotFoundError'?'Mikrofon tapılmadı. Cihaz bağlantısını yoxla.':(err.message||'Mikrofon yoxlanmadı.');
  $('nxCallMicStatus').textContent=message;
 }finally{btn.disabled=false;}
}

async function loadMicrophones(){
 const select=$('nxCallMicrophone');
 if(!navigator.mediaDevices?.enumerateDevices){deviceMessage('Brauzer mikrofon siyahısını dəstəkləmir.');return;}
 try{
  const devices=await navigator.mediaDevices.enumerateDevices();
  const inputs=devices.filter(d=>d.kind==='audioinput');
  select.replaceChildren(new Option('Standart mikrofon',''));
  inputs.forEach((d,i)=>select.add(new Option(d.label||('Mikrofon '+(i+1)),d.deviceId)));
  if(preferredMicId&&inputs.some(d=>d.deviceId===preferredMicId))select.value=preferredMicId;
  else if(preferredMicId){preferredMicId='';select.value='';}
  if(!inputs.length)deviceMessage('Windows və ya brauzer mikrofon görmür. Mikrofona icazə ver və cihazı yoxla.');
 }catch(err){console.warn('Microphone enumeration',err);deviceMessage('Mikrofon siyahısını oxumaq mümkün olmadı. Brauzer icazələrini yoxla.');}
}
const audioConstraint=()=>preferredMicId?{deviceId:{ideal:preferredMicId},echoCancellation:true,noiseSuppression:true,autoGainControl:true}:{echoCancellation:true,noiseSuppression:true,autoGainControl:true};
async function changeMicrophone(){
 stopMicTest();
 if(!call){await loadMicrophones();return;}
 try{
  const next=await navigator.mediaDevices.getUserMedia({audio:audioConstraint(),video:false});
  const track=next.getAudioTracks()[0];
  if(!track)throw Error('Mikrofon tapılmadı.');
  const previous=stream;
  const oldAudio=previous?.getAudioTracks()||[];
  const replaced=[];
  for(const pc of peers.values()){
    let sender=pc.getSenders().find(s=>s.track?.kind==='audio');
    if(!sender){
      const tx=pc.getTransceivers().find(t=>t.receiver?.track?.kind==='audio');
      if(tx){sender=tx.sender;tx.direction='sendrecv';}
    }
    if(sender){await sender.replaceTrack(track);replaced.push(pc);}
    else{pc.addTrack(track,stream||next);replaced.push(pc);}
  }
  if(!stream)stream=new MediaStream();
  for(const t of oldAudio){stream.removeTrack(t);t.stop();}
  stream.addTrack(track);
  $('nxCallMute').disabled=false;
  deviceMessage('Mikrofon aktivdir: '+(track.label||'standart mikrofon'));
  for(const [id,pc] of peers) {
    if(pc.signalingState==='stable'&&pc.getTransceivers().some(t=>t.sender.track===track&&t.direction==='sendrecv'&&t.currentDirection==='recvonly')){
      const offer=await pc.createOffer();await pc.setLocalDescription(offer);await send(id,{type:'offer',sdp:pc.localDescription.toJSON()});
    }
  }
  await loadMicrophones();
 }catch(err){
  console.warn('Microphone change:',err);
  deviceMessage(err.name==='NotAllowedError'?'Mikrofona giriş qadağandır. Brauzer icazələrini aktiv et.':'Mikrofon qoşulmadı: '+(err.message||'cihazı yoxla'));
 }
}
async function acquireMedia(mode){
  if(!navigator.mediaDevices?.getUserMedia)throw Error('Bu brauzerdə mikrofon və kamera üçün HTTPS dəstəyi mövcud deyil.');
  // A missing camera must not prevent voice communication.
  try{
    const captured=await navigator.mediaDevices.getUserMedia({audio:audioConstraint(),video:mode==='video'});
    deviceMessage('');
    void loadMicrophones();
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
function callScreen(mode,incoming=false){stopMicTest();$('nxCallMicPanel').open=false;modal.dataset.mode=mode;deviceMessage('');$('nxCallDuration').hidden=true;$('nxCallDuration').textContent='00:00';$('nxCallMute').hidden=incoming;$('nxCallCamera').hidden=incoming||mode!=='video';$('nxCallEnd').textContent=incoming?'Rədd et':'Zəngi bitir';$('nxCallVideos').replaceChildren();}

const stopRing=()=>{if(ringTimer){clearInterval(ringTimer);ringTimer=null}ringContext?.close().catch(()=>{});ringContext=null};
function ring(){stopRing();try{const Context=window.AudioContext||window.webkitAudioContext;if(!Context)return;ringContext=new Context();const play=()=>{if(!ringContext||ringContext.state!=='running')return;for(const [offset,freq] of [[0,440],[0.24,480]]){const o=ringContext.createOscillator(),g=ringContext.createGain(),at=ringContext.currentTime+offset;o.type='sine';o.frequency.value=freq;g.gain.setValueAtTime(.0001,at);g.gain.exponentialRampToValueAtTime(.07,at+.03);g.gain.exponentialRampToValueAtTime(.0001,at+.20);o.connect(g).connect(ringContext.destination);o.start(at);o.stop(at+.22)}};ringContext.resume().then(play).catch(()=>{});ringTimer=setInterval(play,2400)}catch(e){console.warn('Ringtone unavailable',e)}}
modal.addEventListener('cancel',e=>e.preventDefault());

const show=()=>{if(!modal.open)modal.showModal()};
async function auth(){const {data,error}=await sb().auth.getUser();if(error||!data?.user)throw Error('Zəng üçün hesabına daxil ol.');self=data.user.id;return self;}
async function send(to,payload){const {error}=await sb().from('nexora_call_signals').insert({call_id:call.id,sender_id:self,recipient_id:to,payload});if(error)throw error;}
function video(id,media,muted){let v=document.getElementById('nxCallVideo-'+id);if(!v){v=document.createElement(!muted&&call?.mode==='audio'?'audio':'video');v.id='nxCallVideo-'+id;v.autoplay=true;v.playsInline=true;v.muted=!!muted;v.className=muted?'nx-local-video':'nx-remote-video';$('nxCallVideos').append(v);}v.srcObject=media;v.play().catch(err=>{console.warn('Audio/video playback requires user interaction:',err);if(!muted)say('Səsi eşitmək üçün zəng ekranına toxun.');});}
async function media(){
 if(stream)return stream;
 stream=await acquireMedia(call.mode);
 if(stream.getVideoTracks().length)video('local',stream,true);
 $('nxCallMute').disabled=!stream.getAudioTracks().length;
 $('nxCallCamera').disabled=!stream.getVideoTracks().length;
 return stream;
}
async function peer(id,initiator){if(peers.has(id))return peers.get(id);const pc=new RTCPeerConnection({iceServers:[{urls:'stun:stun.l.google.com:19302'}]});peers.set(id,pc);const local=await media();
 local.getTracks().forEach(t=>pc.addTrack(t,local));
 if(!local.getAudioTracks().length)pc.addTransceiver('audio',{direction:'recvonly'});
 if(call.mode==='video'&&!local.getVideoTracks().length)pc.addTransceiver('video',{direction:'recvonly'});pc.ontrack=e=>{if(e.streams[0])video(id,e.streams[0],false);else{let remote=pc._nxRemoteStream;if(!remote){remote=new MediaStream();pc._nxRemoteStream=remote;}remote.addTrack(e.track);video(id,remote,false);}};pc.onicecandidate=e=>{if(e.candidate)send(id,{type:'ice',candidate:e.candidate.toJSON()}).catch(console.error)};pc.onconnectionstatechange=()=>{if(pc.connectionState==='connected')connected();if(pc.connectionState==='failed')say('Bağlantı qurulmadı. Digər şəbəkələrdə TURN serveri lazım ola bilər.')};if(initiator){const offer=await pc.createOffer();await pc.setLocalDescription(offer);await send(id,{type:'offer',sdp:pc.localDescription.toJSON()})}return pc;}
async function signal(row){if(!call||row.call_id!==call.id||row.sender_id===self||seen.has(row.id))return;const id=row.sender_id,p=row.payload||{};if(p.type==='offer'){const pc=await peer(id,false);await pc.setRemoteDescription(p.sdp);const answer=await pc.createAnswer();await pc.setLocalDescription(answer);await send(id,{type:'answer',sdp:pc.localDescription.toJSON()});}else if(p.type==='answer'){const pc=peers.get(id);if(pc)await pc.setRemoteDescription(p.sdp);}else if(p.type==='ice'){const pc=peers.get(id);if(pc?.remoteDescription)await pc.addIceCandidate(p.candidate);else{const a=pending.get(id)||[];a.push(p.candidate);pending.set(id,a);}}const pc=peers.get(id);if(pc?.remoteDescription&&pending.has(id)){for(const c of pending.get(id))await pc.addIceCandidate(c).catch(console.warn);pending.delete(id);}seen.add(row.id);}
async function watch(){if(channel)await sb().removeChannel(channel);channel=sb().channel('nx-call-'+call.id).on('postgres_changes',{event:'INSERT',schema:'public',table:'nexora_call_signals',filter:'recipient_id=eq.'+self},e=>{processSignal(e.new)}).on('postgres_changes',{event:'UPDATE',schema:'public',table:'nexora_calls',filter:'id=eq.'+call.id},e=>{if(e.new.status==='ended')end(false);}).subscribe();const {data}=await sb().from('nexora_call_signals').select('*').eq('call_id',call.id).eq('recipient_id',self).order('id');for(const s of data||[])processSignal(s);await signalQueue;}
async function end(update=true){stopMicTest();stopRing();if(callTimeout){clearTimeout(callTimeout);callTimeout=null;}if(elapsedInterval)clearInterval(elapsedInterval);elapsedInterval=null;connectedAt=0;signalQueue=Promise.resolve();const old=call;call=null;for(const pc of peers.values())pc.close();peers.clear();pending.clear();seen.clear();stream?.getTracks().forEach(t=>t.stop());stream=null;$('nxCallVideos').replaceChildren();if(channel){sb().removeChannel(channel);channel=null;}if(modal.open)modal.close();deviceMessage('');if(update&&old){const {error}=await sb().from('nexora_calls').update({status:'ended'}).eq('id',old.id);if(error)console.error('Failed to end call:',error);}}
async function start(mode,group){try{if(call)return;await auth();const target=group?groupTarget:directTarget;if(!target)throw Error('Əvvəlcə söhbət seç.');const payload={caller_id:self,mode};if(group)payload.group_id=target.id;else payload.recipient_id=target.id;
if(!navigator.mediaDevices?.getUserMedia)throw Error('Zəng üçün HTTPS və mikrofon/kamera icazəsi lazımdır.');
stream=await acquireMedia(mode);
const {data,error}=await sb().from('nexora_calls').insert(payload).select().single();if(error)throw error;call=data;callScreen(mode);show();if(!stream.getAudioTracks().length)deviceMessage('Mikrofon tapılmadı. Bu zəngdə yalnız dinləyə bilərsən.');else if(mode==='video'&&!stream.getVideoTracks().length)deviceMessage('Kamera tapılmadı. Qarşı tərəfin görüntüsünü görə bilərsən.');$('nxCallMute').disabled=!stream.getAudioTracks().length;$('nxCallCamera').disabled=!stream.getVideoTracks().length;$('nxCallTitle').textContent=(group?'Qrup: ':'')+target.name;say('Zəng başlayır...');$('nxCallAccept').hidden=true;if(stream.getVideoTracks().length)video('local',stream,true);await watch();callTimeout=setTimeout(()=>{if(call?.id===data.id&&!connectedAt){say('Zəngə cavab verilmədi.');end().catch(console.error);}},90000);if(group){const {data:members,error:e}=await sb().from('nexora_group_members').select('user_id').eq('group_id',target.id);if(e)throw e;for(const m of members||[])if(m.user_id!==self)await peer(m.user_id,true);}else await peer(target.id,true);say('Qarşı tərəfin cavabı gözlənilir...');}catch(e){await end();alert('Zəng: '+e.message);}}
async function incoming(row){if(call||row.caller_id===self||row.status!=='ringing'||Date.now()-new Date(row.created_at).getTime()>90000)return;call=row;callScreen(row.mode,true);show();ring();$('nxCallTitle').textContent=(row.group_id?'Qrup ':'')+(row.mode==='video'?'görüntülü':'səsli')+' zəngi';say('Gələn zəng · Qəbul et və ya rədd et');$('nxCallAccept').hidden=false;try{const {data:profile}=await sb().from('nexora_profiles').select('name,username').eq('id',row.caller_id).maybeSingle();if(call?.id===row.id&&profile)$('nxCallTitle').textContent=profile.name||('@'+profile.username)||'Gələn zəng';}catch(e){console.warn('Caller name',e)}}
async function accept(){try{stopRing();$('nxCallMute').hidden=false;$('nxCallCamera').hidden=call.mode!=='video';$('nxCallEnd').textContent='Zəngi bitir';await media();await sb().from('nexora_calls').update({status:'active'}).eq('id',call.id);$('nxCallAccept').hidden=true;await watch();say('Bağlantı qurulur…');}catch(e){alert(e.message);await end();}}
async function init(){try{await auth();if(incomingChannel)await sb().removeChannel(incomingChannel);incomingChannel=sb().channel('nx-incoming-'+self).on('postgres_changes',{event:'INSERT',schema:'public',table:'nexora_calls'},e=>incoming(e.new)).on('postgres_changes',{event:'UPDATE',schema:'public',table:'nexora_calls'},e=>{if(call?.id===e.new.id&&e.new.status==='ended')end(false).catch(console.error);}).subscribe();const {data}=await sb().from('nexora_calls').select('*').eq('status','ringing').order('created_at',{ascending:false}).limit(10);for(const item of data||[])if(item.caller_id!==self){incoming(item);break;}const requested=location.hash.match(/call=([0-9a-f-]{36})/i)?.[1];if(requested&&!call){const {data:requestedCall}=await sb().from('nexora_calls').select('*').eq('id',requested).single();if(requestedCall){await incoming(requestedCall);if(call?.id===requested&&/call-action=decline/.test(location.hash))await end();}}}catch(e){console.warn('Calls not configured:',e.message)}}
window.addEventListener('hashchange',async()=>{if(call||!self)return;const id=location.hash.match(/call=([0-9a-f-]{36})/i)?.[1];if(!id)return;const {data}=await sb().from('nexora_calls').select('*').eq('id',id).single();if(data){await incoming(data);if(call?.id===id&&/call-action=decline/.test(location.hash))await end();}});
document.addEventListener('nexora:direct-selected',e=>{directTarget={id:e.detail.userId,name:e.detail.name};});document.addEventListener('nexora:group-selected',e=>{groupTarget={id:e.detail.groupId,name:e.detail.name};});
function wire(){$('nxCallMicTest').onclick=()=>toggleMicTest();$('nxCallMicrophone').onchange=e=>{preferredMicId=e.target.value;changeMicrophone().catch(console.error)};$('nxCallRefreshDevices').onclick=()=>loadMicrophones().catch(console.error);void loadMicrophones();for(const [id,mode,group] of [['nxVoiceCall','audio',false],['nxVideoCall','video',false],['nxGroupVoiceCall','audio',true],['nxGroupVideoCall','video',true]]){const b=$(id);if(!b)continue;b.disabled=false;b.addEventListener('click',()=>start(mode,group));}$('nxCallAccept').onclick=accept;$('nxCallEnd').onclick=()=>end().catch(console.error);modal.addEventListener('click',()=>{for(const v of $('nxCallVideos').querySelectorAll('audio,video'))v.play().catch(()=>{});});$('nxCallMute').onclick=()=>{if(!stream)return;for(const t of stream.getAudioTracks())t.enabled=!t.enabled;};$('nxCallCamera').onclick=()=>{if(!stream)return;for(const t of stream.getVideoTracks())t.enabled=!t.enabled;};init();sb()?.auth?.onAuthStateChange((event,session)=>{if(event==='SIGNED_IN'&&session?.user?.id&&session.user.id!==self){init().catch(console.error);}if(event==='SIGNED_OUT'){self=null;if(incomingChannel){sb().removeChannel(incomingChannel);incomingChannel=null;}end(false).catch(console.error);}});}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',wire,{once:true});else wire();
})();
