/* NEXORA group messaging: isolated from existing one-to-one chat. */
document.addEventListener("DOMContentLoaded", () => {
 const page=document.getElementById("messages");
 if(!page)return;
 const layout=document.getElementById("chatLayout");
 const mount=document.createElement("div");
 mount.id="nxGroupsRoot";mount.className="page";mount.hidden=true;
 mount.innerHTML=`<div class="nx-groups-header"><button type="button" id="nxGroupsBack">← Şəxsi mesajlar</button><h2>Qrup söhbətləri</h2><button type="button" id="nxNewGroup">＋ Qrup yarat</button></div>
 <div class="nx-groups-layout"><aside class="nx-groups-sidebar"><label class="nx-group-filter">⌕ <input id="nxGroupFilter" type="search" placeholder="Qrupları axtar..." aria-label="Qrupları axtar"></label><div id="nxGroupList" class="nx-groups-list"></div></aside><div class="nx-groups-conversation"><div class="nx-groups-header"><span class="nx-group-title-wrap"><span id="nxGroupAvatar" class="nx-group-avatar">👥</span><strong id="nxGroupTitle">Qrup seç</strong></span><button type="button" id="nxGroupVoiceCall" class="nx-call-action nx-call-header-action" aria-label="Qrup səsli zəngi" title="Qrup səsli zəngi" hidden><span class="nx-call-header-icon"><svg class="nx-call-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 16.9v2a2 2 0 0 1-2.2 2A19.8 19.8 0 0 1 3.1 4.2 2 2 0 0 1 5.1 2h2a2 2 0 0 1 2 1.7l.4 2.8a2 2 0 0 1-.6 1.8L7.1 10a16 16 0 0 0 6.9 6.9l1.7-1.8a2 2 0 0 1 1.8-.6l2.8.4A2 2 0 0 1 22 16.9Z"/></svg></span></button><button type="button" id="nxGroupVideoCall" class="nx-call-action nx-call-header-action nx-call-header-video" aria-label="Qrup görüntülü zəngi" title="Qrup görüntülü zəngi" hidden><span class="nx-call-header-icon"><svg class="nx-call-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="13" height="14" rx="2"/><path d="m16 10 5-3v10l-5-3"/></svg></span></button><button type="button" id="nxGroupInfo" class="nx-group-about-button" hidden><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7h.01"/></svg><span>Qrup haqqında</span></button></div><div id="nxGroupMessages" class="nx-group-messages"></div><div id="nxGroupExtras" class="nx-group-extras" hidden><button type="button" id="nxGroupAttach">📎 Şəkil / video</button><button type="button" id="nxGroupSticker">☺ Stiker</button><button type="button" id="nxGroupShare">↗ Paylaşım / hekayə / anket</button></div><input id="nxGroupMediaFile" type="file" accept="image/png,image/jpeg,image/webp,image/gif,video/mp4,video/webm" hidden><form id="nxGroupSendForm"><button type="button" id="nxGroupExtrasToggle" aria-label="Əlavə et">＋</button><button type="button" id="nxGroupStickerQuick" aria-label="Stiker seç" aria-expanded="false">☺</button><div id="nxGroupStickerPanel" class="nx-group-stickers" hidden></div><input id="nxGroupText" maxlength="4000" placeholder="Qrupa mesaj yaz..."><button type="submit">Göndər ➤</button></form></div></div>
 <dialog id="nxGroupDialog"><form id="nxGroupCreateForm" class="nx-group-create"><h2>Yeni qrup</h2><label>Qrup adı<input id="nxGroupName" minlength="2" maxlength="60" required></label><label>Qrup loqosu (istəyə bağlı)<input id="nxGroupLogo" type="file" accept="image/png,image/jpeg,image/webp"></label><label>İştirakçı axtar<input id="nxGroupSearch" type="search" placeholder="İstifadəçi adı"></label><div id="nxGroupCandidates"></div><div class="nx-group-actions"><button type="button" id="nxGroupCancel">Ləğv et</button><button type="submit">Qrupu yarat</button></div></form></dialog><dialog id="nxGroupInfoDialog" aria-label="Qrup haqqında"><div class="nx-group-about-page">
<header class="nx-group-info-head"><button type="button" id="nxGroupInfoClose" aria-label="Söhbətə qayıt">←</button><strong>Qrup haqqında</strong><span>NEXORA</span></header>
<div class="nx-group-about-scroll"><section class="nx-group-about-hero"><div id="nxGroupAboutLogo"></div><h2 id="nxGroupAboutName"></h2><p id="nxGroupInfoSummary"></p><button type="button" id="nxChangeGroupLogo" class="nx-group-about-edit" hidden><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 20h9M16 4a2.1 2.1 0 0 1 3 3L9 17l-4 1 1-4Z"/></svg>Loqonu dəyiş</button></section>
<section class="nx-group-about-section"><div class="nx-group-about-section-title"><h3>İştirakçılar</h3><button type="button" id="nxGroupAddMember" hidden>＋ Əlavə et</button></div><label class="nx-group-about-search"><span>⌕</span><input id="nxGroupMemberSearch" type="search" placeholder="İştirakçı axtar..." aria-label="İştirakçı axtar"></label><div id="nxGroupInfoMembers"></div></section></div>
<footer class="nx-group-about-footer"><button type="button" id="nxLeaveGroup"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M10 17l5-5-5-5M15 12H3M12 4h6a3 3 0 0 1 3 3v10a3 3 0 0 1-3 3h-6"/></svg>Qrupdan çıx</button></footer></div></dialog>`;
 page.parentElement.append(mount);
 const groupMessageStyle=document.createElement("style");
 groupMessageStyle.textContent=`
 .nx-group-message-actions{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-top:5px}
 .nx-group-message-actions button{font:inherit;font-size:12px;border:1px solid var(--border-color,#aaa5);border-radius:12px;padding:4px 9px;background:transparent;color:inherit;cursor:pointer}
 .nx-group-bubble.mine{touch-action:pan-y}
 .nx-group-message-menu{position:fixed;z-index:9999;min-width:175px;padding:6px;border:1px solid #8885;border-radius:14px;background:var(--card-bg,var(--surface,#fff));color:var(--text-color,inherit);box-shadow:0 12px 32px #0004}
 .nx-group-message-menu button{display:block;width:100%;text-align:left;padding:11px 13px;border:0;border-radius:9px;background:transparent;color:#d44747;font:inherit;cursor:pointer}
 .nx-group-message-menu button:focus-visible,.nx-group-message-menu button:hover{background:#8882}
 .nx-group-read-dialog{border:1px solid #8885;border-radius:18px;padding:20px;width:min(92vw,400px);background:var(--card-bg,var(--surface,#fff));color:var(--text-color,inherit);box-shadow:0 18px 55px #0004}
 .nx-group-read-dialog::backdrop{background:#0008}
 .nx-group-read-list{display:grid;gap:9px;max-height:45vh;overflow:auto;margin:16px 0}
 .nx-group-reader{display:flex;justify-content:space-between;gap:12px;padding:10px;border-radius:10px;background:color-mix(in srgb,currentColor 6%,transparent)}
 .nx-group-reader small{opacity:.7}
 .nx-group-read-dialog{box-sizing:border-box;width:min(calc(100% - 32px),420px);max-height:85dvh;padding:22px;border-radius:24px;border:1px solid color-mix(in srgb,#8b5cf6 30%,transparent);box-shadow:0 24px 80px #0005}
 .nx-group-read-dialog::backdrop{background:#080617aa;backdrop-filter:blur(5px)}
 .nx-reader-header{display:flex;align-items:center;gap:12px}
 .nx-reader-header h3{margin:0 0 5px;font-size:19px}
 .nx-reader-header p{margin:0;font-size:12px;opacity:.75;line-height:1.5}
 .nx-reader-mark,.nx-reader-avatar{flex:none;display:grid;place-items:center;width:44px;height:44px;border-radius:15px;background:linear-gradient(135deg,#7c3aed,#a855f7);color:white;font-weight:700;position:relative;overflow:hidden}
 .nx-reader-avatar{width:40px;height:40px;border-radius:50%}
 .nx-reader-avatar img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
 .nx-group-reader{align-items:center;justify-content:flex-start;padding:12px;border-radius:15px;gap:12px}
 .nx-reader-details{display:grid;gap:4px;flex:1;min-width:0}
 .nx-reader-details strong{overflow-wrap:anywhere;font-size:14px}
 .nx-reader-details small{font-size:12px}
 .nx-reader-tick{color:#a78bfa;font-weight:700;flex:none}
 .nx-group-read-dialog .nx-reader-close{display:block;width:100%;padding:12px;border:0;border-radius:14px;background:linear-gradient(110deg,#6d28d9,#9333ea);color:#fff;font:inherit;font-weight:600;cursor:pointer}
 .nx-reader-close:focus-visible{outline:2px solid #a78bfa;outline-offset:3px}
 `;
 document.head.append(groupMessageStyle);
 const toggle=document.createElement("button");toggle.type="button";toggle.id="nxGroupsToggle";toggle.textContent="👥 Qruplar";toggle.className="outline-button";
 page.querySelector(".page-heading")?.append(toggle);
 const el=id=>document.getElementById(id);
 const groupLayout=mount.querySelector(".nx-groups-layout");
 const groupHeader=mount.querySelector(".nx-groups-conversation > .nx-groups-header");
 const threadBack=document.createElement("button");
 threadBack.type="button";threadBack.id="nxGroupThreadBack";threadBack.textContent="←";
 threadBack.setAttribute("aria-label","Qruplar siyahısına qayıt");
 groupHeader?.prepend(threadBack);
 threadBack.addEventListener("click",()=>groupLayout?.classList.remove("in-group"));
 const sb=()=>window.nexoraSupabase;
 let me=null,groups=[],people=[],active=null,poll=null,chosen=new Set(),loading=false;
 const logoBucket="nexora-group-logos";const mediaBucket="nexora-group-media";let memberReads=[];
 function logoUrl(g){if(!g?.logo_path)return null;return sb().storage.from(logoBucket).getPublicUrl(g.logo_path).data.publicUrl;}
 function logoAvatar(g){const span=document.createElement("span");span.className="nx-group-avatar";const url=logoUrl(g);if(url){const img=document.createElement("img");img.src=url;img.alt="";img.onerror=()=>{img.remove();span.textContent="👥";};span.append(img);}else span.textContent="👥";return span;}

  // Verify file signatures as well as browser-provided MIME metadata.
  async function validateLogoFile(file){
    if(!file || file.size===0 || file.size>2*1024*1024)throw Error("Loqo 2 MB-dan böyük və ya boş ola bilməz.");
    const signatures={
      "image/png":[137,80,78,71,13,10,26,10],
      "image/jpeg":[255,216,255],
      "image/webp":[82,73,70,70]
    };
    const signature=signatures[file.type];
    if(!signature)throw Error("Yalnız PNG, JPG və WEBP loqoları qəbul edilir.");
    const bytes=new Uint8Array(await file.slice(0,12).arrayBuffer());
    const valid=signature.every((byte,i)=>bytes[i]===byte) && (file.type!=="image/webp" || [87,69,66,80].every((byte,i)=>bytes[i+8]===byte));
    if(!valid)throw Error("Faylın məzmunu seçilmiş şəkil formatına uyğun deyil.");
  }
 async function uploadLogo(g,file){if(!file)return;if(!["image/png","image/jpeg","image/webp"].includes(file.type)||file.size>2*1024*1024)throw Error("Loqo PNG, JPG və ya WebP formatında, 2 MB-dan kiçik olmalıdır.");await validateLogoFile(file);const ext={"image/png":"png","image/jpeg":"jpg","image/webp":"webp"}[file.type];const path=`${g.id}/logo-${Date.now()}.${ext}`;const {error}=await sb().storage.from(logoBucket).upload(path,file,{contentType:file.type,upsert:false});if(error)throw new Error("Qrup loqosu Storage yükləməsi: "+error.message);const {error:saveError}=await sb().rpc("nx_group_set_logo",{p_group:g.id,p_path:path});if(saveError)throw new Error("Qrup loqosu bazaya yazılarkən: "+saveError.message);g.logo_path=path;}

 const customDialog=document.createElement("dialog");customDialog.id="nxGroupActionDialog";customDialog.innerHTML='<div class="nx-action-shell"><h2 id="nxActionTitle"></h2><p id="nxActionDescription"></p><input id="nxActionSearch" type="search" placeholder="İstifadəçi axtar"><div id="nxActionChoices"></div><div class="nx-action-footer"><button type="button" id="nxActionCancel">Ləğv et</button><button type="button" id="nxActionConfirm">Təsdiqlə</button></div></div>';mount.append(customDialog);
 function chooseMember(title,description,candidates,{search=true,confirmText="Əlavə et"}={}){
  return new Promise(resolve=>{
   el("nxActionTitle").textContent=title;el("nxActionDescription").textContent=description;
   const input=el("nxActionSearch"),list=el("nxActionChoices"),submit=el("nxActionConfirm");
   input.hidden=!search;input.value="";submit.textContent=confirmText;submit.disabled=true;
   let selected=null,settled=false;
   const done=value=>{if(settled)return;settled=true;customDialog.close();resolve(value);};
   const draw=()=>{list.replaceChildren();selected=null;submit.disabled=true;const term=input.value.toLocaleLowerCase("az").trim();
    for(const p of candidates.filter(p=>(p.name||"").toLocaleLowerCase("az").includes(term)||(p.username||"").toLocaleLowerCase("az").includes(term)).slice(0,80)){
     const btn=document.createElement("button");btn.type="button";btn.className="nx-action-choice";
     btn.textContent=(p.name||p.username||"İstifadəçi")+(p.username?" (@"+p.username+")":"");
     btn.onclick=()=>{list.querySelectorAll("button").forEach(x=>x.classList.remove("selected"));btn.classList.add("selected");selected=p;submit.disabled=false;};
     list.append(btn);
    }
    if(!list.children.length)list.textContent="Uyğun istifadəçi tapılmadı.";
   };
   input.oninput=draw;el("nxActionCancel").onclick=()=>done(null);submit.onclick=()=>done(selected);
   customDialog.oncancel=e=>{e.preventDefault();done(null);};draw();customDialog.showModal();
  });
 }
 function askGroupLink(){
  return new Promise(resolve=>{
   el("nxActionTitle").textContent="NEXORA paylaşımı";
   el("nxActionDescription").textContent="Göndəriş, hekayə və ya anketin NEXORA linkini əlavə et.";
   const input=el("nxActionSearch");input.hidden=false;input.type="url";input.placeholder="https://nexorasocial.site/...";input.value="";
   el("nxActionChoices").replaceChildren();const submit=el("nxActionConfirm");submit.textContent="Göndər";submit.disabled=true;
   let settled=false;const done=value=>{if(settled)return;settled=true;customDialog.close();input.type="search";resolve(value);};
   input.oninput=()=>{try{submit.disabled=new URL(input.value,location.origin).origin!==location.origin;}catch{submit.disabled=true;}};
   el("nxActionCancel").onclick=()=>done(null);submit.onclick=()=>done(input.value.trim());
   customDialog.oncancel=e=>{e.preventDefault();done(null);};customDialog.showModal();
  });
 }
 function groupConfirm(title,description,confirmText="Təsdiqlə"){
  return new Promise(resolve=>{
   el("nxActionTitle").textContent=title;el("nxActionDescription").textContent=description;
   el("nxActionSearch").hidden=true;el("nxActionChoices").replaceChildren();
   const submit=el("nxActionConfirm");submit.disabled=false;submit.textContent=confirmText;
   let settled=false;const done=v=>{if(settled)return;settled=true;customDialog.close();resolve(v);};
   el("nxActionCancel").onclick=()=>done(false);submit.onclick=()=>done(true);
   customDialog.oncancel=e=>{e.preventDefault();done(false);};customDialog.showModal();
  });
 }
 const notice=msg=>{const box=el("nxGroupMessages");box.textContent=msg;};
 const safeError=e=>{console.error("NEXORA group chat:",e);const message=String(e?.message||"Naməlum xəta");const code=e?.code?" ("+e.code+")":"";notice("Xəta: "+message+code);const dialog=el("nxGroupDialog");if(dialog?.open){let warning=el("nxGroupCreateError");if(!warning){warning=document.createElement("p");warning.id="nxGroupCreateError";warning.setAttribute("role","alert");dialog.querySelector(".nx-group-actions").before(warning);}warning.textContent="Qrup yaradılmadı: "+message+code;}};
 async function session(){const {data,error}=await sb().auth.getUser();if(error)throw error;me=data.user?.id;return me;}
 async function loadGroups(){
  if(!await session())return notice("Qruplara baxmaq üçün daxil ol.");
  const {data,error}=await sb().from("nexora_group_members").select("group_id,nexora_groups(id,name,owner_id,created_at,logo_path)").eq("user_id",me);
  if(error)throw error;
  groups=(data||[]).map(x=>x.nexora_groups).filter(Boolean).sort((a,b)=>b.created_at.localeCompare(a.created_at));
  const list=el("nxGroupList");list.replaceChildren();
  if(!groups.length)list.textContent="Hələ qrup yoxdur. Yeni qrup yarat.";
  const filter=(el("nxGroupFilter")?.value||"").toLocaleLowerCase("az");
  for(const g of groups.filter(g=>g.name.toLocaleLowerCase("az").includes(filter))){const b=document.createElement("button");b.type="button";b.append(logoAvatar(g),document.createTextNode(g.name));b.className="nx-group-entry"+(active?.id===g.id?" selected":"");b.onclick=()=>openGroup(g);list.append(b);}
  if(active&&!groups.some(g=>g.id===active.id)){active=null;el("nxGroupInfoDialog").close();groupLayout?.classList.remove("in-group");el("nxGroupTitle").textContent="Qrup seç";el("nxGroupInfo").hidden=true;el("nxGroupMessages").replaceChildren();}
 }
 async function loadMessages(){
  if(!active||!me)return;
  const id=active.id;
  const {data,error}=await sb().from("nexora_group_messages").select("id,sender_id,body,created_at,media_path,media_type,share_url").eq("group_id",id).order("created_at",{ascending:false}).limit(150);
  if(error)throw error;
  if(active?.id!==id)return;
  const {data:reads, error:readError}=await sb().from("nexora_group_members").select("user_id,last_read_at").eq("group_id",id);
  if(!readError)memberReads=reads||[];
  const box=el("nxGroupMessages");const near=box.scrollHeight-box.scrollTop-box.clientHeight<90;box.replaceChildren();
  for(const m of (data||[]).reverse()){
   const p=document.createElement("div");p.className="nx-group-bubble"+(m.sender_id===me?" mine":"");
   const author=document.createElement("strong");author.textContent=m.sender_id===me?"Sən":(people.find(x=>x.id===m.sender_id)?.name||people.find(x=>x.id===m.sender_id)?.username||"İstifadəçi");
   const body=document.createElement("p");body.textContent=m.body||"";
   if(m.share_url){const card=document.createElement("a");card.href=m.share_url;card.target="_blank";card.rel="noopener noreferrer";card.className="nx-group-share-card";const tag=document.createElement("span");tag.textContent="NEXORA · Paylaşım";const title=document.createElement("strong");title.textContent="↗ Paylaşılan məzmuna bax";const detail=document.createElement("small");detail.textContent=new URL(m.share_url).pathname+new URL(m.share_url).hash;card.append(tag,title,detail);p.append(card);}
   if(m.media_path){const {data:signed,error:signError}=await sb().storage.from(mediaBucket).createSignedUrl(m.media_path,600);if(!signError&&signed?.signedUrl){const media=document.createElement(m.media_type?.startsWith("video/")?"video":"img");media.src=signed.signedUrl;media.className="nx-group-media";if(media.tagName==="VIDEO"){media.controls=true;media.preload="metadata";}else{media.alt="Qrupda paylaşılan şəkil";media.loading="lazy";}p.append(media);}}
   const time=document.createElement("small");time.textContent=new Date(m.created_at).toLocaleString("az-AZ",{hour:"2-digit",minute:"2-digit"});
   if(m.sender_id===me){
    const readers=memberReads.filter(x=>x.user_id!==me&&x.last_read_at&&new Date(x.last_read_at)>=new Date(m.created_at));
    const actions=document.createElement("div");actions.className="nx-group-message-actions";
    const readBtn=document.createElement("button");readBtn.type="button";readBtn.className="nx-group-read-btn";
    readBtn.textContent=readers.length?"✓✓ "+readers.length+" nəfər oxudu":"✓ Göndərildi";
    readBtn.title="Mesajı oxuyanları göstər";
    readBtn.onclick=()=>{
     const modal=document.createElement("dialog");modal.className="nx-group-read-dialog";
     const heading=document.createElement("h3");heading.textContent="Mesajı oxuyanlar";
     const description=document.createElement("p");description.textContent="Qrup iştirakçılarının son oxuma vaxtına əsaslanır.";
     const list=document.createElement("div");list.className="nx-group-read-list";
     if(!readers.length){list.textContent="Hələ oxuyan yoxdur.";}
     for(const reader of readers){
      const person=people.find(x=>x.id===reader.user_id);
      const item=document.createElement("div");item.className="nx-group-reader";
      const name=document.createElement("strong");name.textContent=person?.name||person?.username||"İstifadəçi";
      const when=document.createElement("small");when.textContent=new Date(reader.last_read_at).toLocaleString("az-AZ",{dateStyle:"short",timeStyle:"short"});
      const avatar=document.createElement("span");avatar.className="nx-reader-avatar";avatar.textContent=name.textContent.slice(0,1).toUpperCase();
      if(person?.avatar_url){const img=document.createElement("img");img.alt="";img.src=person.avatar_url;img.onerror=()=>img.remove();avatar.append(img);}
      const details=document.createElement("div");details.className="nx-reader-details";details.append(name,when);
      const tick=document.createElement("span");tick.className="nx-reader-tick";tick.textContent="✓✓";tick.setAttribute("aria-label","Oxundu");
      item.append(avatar,details,tick);list.append(item);
     }
     const close=document.createElement("button");close.type="button";close.textContent="Bağla";close.onclick=()=>modal.close();
     close.className="nx-reader-close";
     const header=document.createElement("div");header.className="nx-reader-header";
     const mark=document.createElement("span");mark.className="nx-reader-mark";mark.textContent="✓✓";mark.setAttribute("aria-hidden","true");
     const titles=document.createElement("div");titles.append(heading,description);header.append(mark,titles);
     modal.setAttribute("aria-label","Mesajı oxuyanlar");
     modal.append(header,list,close);document.body.append(modal);
     modal.addEventListener("close",()=>modal.remove(),{once:true});modal.showModal();
    };
    const deleteMessage=async()=>{
     if(!await groupConfirm("Mesajı sil","Bu mesaj bütün qrup üzvlərindən silinəcək. Davam edilsin?","Sil"))return;
     try{
      const {data:deleted,error}=await sb().from("nexora_group_messages").delete().eq("id",m.id).eq("group_id",id).eq("sender_id",me).select("id");
      if(error)throw error;
      if(!deleted?.length)throw Error("Mesaj silinmədi. SQL icazələrini yoxla.");
      await loadMessages();
     }catch(err){safeError(err);}
    };
    let pressTimer=null,pressStart=null,suppressClick=false;
    const closeMenu=()=>document.querySelector(".nx-group-message-menu")?.remove();
    const openMenu=(x,y)=>{
     closeMenu();suppressClick=true;
     const menu=document.createElement("div");menu.className="nx-group-message-menu";menu.setAttribute("role","menu");
     const button=document.createElement("button");button.type="button";button.textContent="🗑 Mesajı hamı üçün sil";
     button.onclick=()=>{closeMenu();deleteMessage();};menu.append(button);document.body.append(menu);
     menu.style.left=Math.max(8,Math.min(x,window.innerWidth-menu.offsetWidth-8))+"px";
     menu.style.top=Math.max(8,Math.min(y,window.innerHeight-menu.offsetHeight-8))+"px";
     setTimeout(()=>document.addEventListener("pointerdown",function dismiss(event){if(!menu.contains(event.target)){closeMenu();document.removeEventListener("pointerdown",dismiss,true);}},true),0);
    };
    p.addEventListener("pointerdown",event=>{
     if(event.target.closest("button,a,video"))return;
     pressStart={x:event.clientX,y:event.clientY};clearTimeout(pressTimer);
     if(event.pointerType!=="mouse")pressTimer=setTimeout(()=>{pressTimer=null;openMenu(pressStart.x,pressStart.y);},550);
    });
    p.addEventListener("pointermove",event=>{if(pressStart&&Math.hypot(event.clientX-pressStart.x,event.clientY-pressStart.y)>12)clearTimeout(pressTimer);});
    ["pointerup","pointercancel","pointerleave"].forEach(type=>p.addEventListener(type,()=>{clearTimeout(pressTimer);pressStart=null;}));
    p.addEventListener("contextmenu",event=>{event.preventDefault();clearTimeout(pressTimer);openMenu(event.clientX,event.clientY);});
    p.addEventListener("click",event=>{if(suppressClick){event.preventDefault();event.stopPropagation();suppressClick=false;}},true);
    actions.append(readBtn);p.append(actions);
   }
   p.append(author,body,time);box.append(p);
  }
  if(near)box.scrollTop=box.scrollHeight;
  const {error:markError}=await sb().from("nexora_group_members").update({last_read_at:new Date().toISOString()}).eq("group_id",id).eq("user_id",me);
  if(markError)console.warn("Group read receipt:",markError);
 }
 async function openGroup(g){active=g;groupLayout?.classList.add("in-group");el("nxGroupTitle").textContent=g.name;el("nxGroupAvatar").replaceWith(Object.assign(logoAvatar(g),{id:"nxGroupAvatar"}));el("nxGroupInfo").hidden=false;el("nxGroupVoiceCall").hidden=false;el("nxGroupVideoCall").hidden=false;document.dispatchEvent(new CustomEvent("nexora:group-selected",{detail:{groupId:g.id,name:g.name}}));await loadGroups();await loadMessages();}
 async function loadPeople(){
  const {data,error}=await sb().from("nexora_profiles").select("id,username,name,avatar_url").order("username").limit(1000);
  if(error)throw error;people=data||[];
 }
 function drawCandidates(){
  const term=el("nxGroupSearch").value.trim().toLocaleLowerCase("az");
  const box=el("nxGroupCandidates");box.replaceChildren();
  for(const p of people.filter(p=>p.id!==me&&(p.username||"").toLocaleLowerCase("az").includes(term)).slice(0,50)){
   const label=document.createElement("label"),input=document.createElement("input"),span=document.createElement("span");
   input.type="checkbox";input.checked=chosen.has(p.id);input.onchange=()=>input.checked?chosen.add(p.id):chosen.delete(p.id);
   span.textContent=p.name? p.name+" (@"+p.username+")":"@"+p.username;
   label.append(input,span);box.append(label);
  }
 }
 function stopPoll(){if(poll){clearInterval(poll);poll=null;}}
 async function showGroups(){
  if(!sb())return notice("Supabase bağlantısı yoxdur.");
  document.querySelectorAll(".page.active").forEach(p=>p.classList.remove("active"));
  mount.hidden=false;mount.style.removeProperty("display");mount.classList.add("active");
  document.querySelectorAll(".nav-link").forEach(l=>l.classList.toggle("active",l.dataset.page==="messages"));
  history.pushState(null,"","#groups");window.scrollTo(0,0);
  try{await session();if(mount.hidden)return;await loadPeople();if(mount.hidden)return;await loadGroups();if(mount.hidden)return;if(active)await loadMessages();}
  catch(e){safeError(e);}
  if(mount.hidden)return;stopPoll();poll=setInterval(()=>{if(!mount.hidden&&active)loadMessages().catch(safeError);},5000);
 }
 function hideGroups(){groupLayout?.classList.remove("in-group");const stickerPanel=el("nxGroupStickerPanel");if(stickerPanel)stickerPanel.hidden=true;el("nxGroupStickerQuick")?.setAttribute("aria-expanded","false");stopPoll();mount.hidden=true;mount.classList.remove("active");mount.style.setProperty("display","none","important");}
 // Prevent the detached group view from coexisting with notifications or any other page,
 // including navigation paths that do not dispatch the standard page-change event.
 const groupVisibilityObserver=new MutationObserver(()=>{
   if(mount.hidden||!mount.classList.contains("active"))return;
   if(document.querySelector(".page.active:not(#nxGroupsRoot)"))hideGroups();
 });
 groupVisibilityObserver.observe(document.body,{subtree:true,attributes:true,attributeFilter:["class"]});
 document.addEventListener("nexora:page-change",event=>{if(event.detail?.page!=="groups")hideGroups();});
 document.addEventListener("click",event=>{if(event.target.closest("[data-page], a[href^='#']")&&!mount.hidden)hideGroups();},true);
 document.addEventListener("nexora:open-group-chat",async event=>{
  const groupId=event.detail?.groupId;
  if(!groupId)return;
  await showGroups();
  const group=groups.find(g=>g.id===groupId);
  if(group)await openGroup(group);
  else notice("Qrup tapılmadı və ya artıq üzv deyilsən.");
 });
 toggle.onclick=showGroups;el("nxGroupsBack").onclick=()=>{hideGroups();page.classList.add("active");history.pushState(null,"","#messages");window.scrollTo(0,0);};
 el("nxNewGroup").onclick=()=>{chosen=new Set();el("nxGroupName").value="";el("nxGroupLogo").value="";el("nxGroupLogoPreview")?.remove();el("nxGroupSearch").value="";drawCandidates();el("nxGroupCreateError")?.remove();el("nxGroupDialog").showModal();};
 el("nxGroupSearch").oninput=drawCandidates;
 el("nxGroupLogo").onchange=()=>{el("nxGroupLogoPreview")?.remove();const file=el("nxGroupLogo").files?.[0];if(!file)return;if(!["image/png","image/jpeg","image/webp"].includes(file.type)||file.size>2*1024*1024){void nexoraAlert("Loqo PNG/JPG/WebP və maksimum 2 MB olmalıdır.");el("nxGroupLogo").value="";return;}const img=document.createElement("img");img.id="nxGroupLogoPreview";img.alt="Seçilmiş qrup loqosu";img.style.cssText="width:72px;height:72px;border-radius:50%;object-fit:cover;margin:auto";const url=URL.createObjectURL(file);img.src=url;img.onload=()=>URL.revokeObjectURL(url);el("nxGroupLogo").parentElement.after(img);};
 el("nxGroupCancel").onclick=()=>el("nxGroupDialog").close();
 el("nxGroupCreateForm").onsubmit=async e=>{
  e.preventDefault();if(loading)return;loading=true;
  const name=el("nxGroupName").value.trim();
  try{
   if(!await session())throw Error("Login required");
   if(!chosen.size){void nexoraAlert("Ən azı bir iştirakçı seç.");return;}
   const {data:groupId,error}=await sb().rpc("nx_create_group",{p_name:name,p_members:[...chosen]});
   if(error)throw error;
   if(!groupId)throw Error("Qrup identifikatoru qaytarılmadı");
   const g={id:groupId,name,owner_id:me,created_at:new Date().toISOString(),logo_path:null};
   const logo=el("nxGroupLogo").files[0];if(logo){try{await uploadLogo(g,logo);}catch(logoError){console.error(logoError);void nexoraAlert("Qrup yaradıldı, amma loqo yüklənmədi: "+logoError.message);}}
   el("nxGroupDialog").close();await loadGroups();await openGroup(g);
  }catch(err){safeError(err);}finally{loading=false;}
 };
 el("nxChangeGroupLogo").onclick=()=>{if(!active||el("nxChangeGroupLogo").hidden)return;const picker=document.createElement("input");picker.type="file";picker.accept="image/png,image/jpeg,image/webp";picker.onchange=async()=>{const file=picker.files?.[0];if(!file)return;try{await uploadLogo(active,file);await loadGroups();await openGroup(active);await renderGroupInfo();}catch(error){console.error(error);void nexoraAlert("Loqo yenilənmədi: "+error.message);}};picker.click();};
 async function sendGroupMessage(payload){if(!active)throw Error("Qrup seç");const {error}=await sb().from("nexora_group_messages").insert({group_id:active.id,sender_id:me,body:"",...payload});if(error)throw error;await loadMessages();}
 el("nxGroupFilter").oninput=()=>loadGroups().catch(safeError);
 el("nxGroupExtrasToggle").onclick=()=>{el("nxGroupExtras").hidden=!el("nxGroupExtras").hidden;};
 el("nxGroupAttach").onclick=()=>el("nxGroupMediaFile").click();
 el("nxGroupMediaFile").onchange=async()=>{const file=el("nxGroupMediaFile").files?.[0];if(!file||!active)return;const types=["image/png","image/jpeg","image/webp","image/gif","video/mp4","video/webm"];if(!types.includes(file.type)||file.size>20*1024*1024){void nexoraAlert("PNG, JPG, WebP, GIF, MP4 və ya WebM; maksimum 20 MB.");return;}const path=active.id+"/"+crypto.randomUUID()+"."+({ "image/png":"png","image/jpeg":"jpg","image/webp":"webp","image/gif":"gif","video/mp4":"mp4","video/webm":"webm"}[file.type]);try{const {error}=await sb().storage.from(mediaBucket).upload(path,file,{contentType:file.type});if(error)throw error;await sendGroupMessage({media_path:path,media_type:file.type});el("nxGroupExtras").hidden=true;}catch(e){safeError(e);}finally{el("nxGroupMediaFile").value="";}};
 const groupStickerPanel=el("nxGroupStickerPanel"),groupStickerToggle=el("nxGroupStickerQuick");
 const toggleGroupStickers=()=>{groupStickerPanel.hidden=!groupStickerPanel.hidden;groupStickerToggle.setAttribute("aria-expanded",String(!groupStickerPanel.hidden));};
 groupStickerToggle.onclick=toggleGroupStickers;
 el("nxGroupSticker").onclick=()=>{el("nxGroupExtras").hidden=true;toggleGroupStickers();};
 for(const emoji of ["😀","😂","😍","🥳","😎","🤩","😭","😡","❤️","💜","🔥","👍","👏","🎉","✨","💯","🐱","🐼","🌹","⚽","🏆","🚀","💬","💌"]){const b=document.createElement("button");b.type="button";b.textContent=emoji;b.setAttribute("aria-label","Stiker "+emoji);b.onclick=()=>{const input=el("nxGroupText");const start=input.selectionStart??input.value.length,end=input.selectionEnd??start;input.setRangeText(emoji,start,end,"end");groupStickerPanel.hidden=true;groupStickerToggle.setAttribute("aria-expanded","false");};groupStickerPanel.append(b);}
 el("nxGroupShare").onclick=async()=>{const url=await askGroupLink();if(!url)return;try{const parsed=new URL(url,location.origin);if(parsed.origin!==location.origin)throw Error("Yalnız NEXORA linkləri paylaşılır");await sendGroupMessage({share_url:parsed.href});el("nxGroupExtras").hidden=true;}catch(e){safeError(e);}};
 async function renderGroupInfo(){
 if(!active)return;
 const g=active,owner=g.owner_id===me;
 const {data,error}=await sb().from("nexora_group_members").select("user_id,joined_at").eq("group_id",g.id).order("joined_at");
 if(error)throw error;
 const members=data||[],search=el("nxGroupMemberSearch").value.toLocaleLowerCase("az");
 const {data:admins,error:adminError}=await sb().from("nexora_group_admins").select("user_id").eq("group_id",g.id);
 if(adminError)throw adminError;
 const adminsSet=new Set((admins||[]).map(x=>x.user_id));
 const isAdmin=owner||adminsSet.has(me);
 el("nxChangeGroupLogo").hidden=!isAdmin;
 el("nxGroupAboutName").textContent=g.name;
 el("nxGroupAboutLogo").replaceChildren(logoAvatar(g));
 const list=el("nxGroupInfoMembers");list.replaceChildren();
 el("nxGroupInfoSummary").textContent=members.length+" iştirakçı · "+(owner?"Sən qrupun yaradıcısısan":isAdmin?"Sən qrup adminisən":"NEXORA qrupu");
 el("nxGroupAddMember").hidden=!owner;
 for(const m of members){
  const profile=people.find(p=>p.id===m.user_id);
  const name=profile?.name||profile?.username||"İstifadəçi";
  if(!name.toLocaleLowerCase("az").includes(search)&&!(profile?.username||"").toLocaleLowerCase("az").includes(search))continue;
  const row=document.createElement("div");row.className="nx-group-member-row";
  const label=document.createElement("span");label.textContent=name+(m.user_id===g.owner_id?" · Yaradıcı":adminsSet.has(m.user_id)?" · Admin":"");
  row.append(label);
  if(owner&&m.user_id!==g.owner_id){
   const adminButton=document.createElement("button");adminButton.type="button";adminButton.className="nx-group-admin-role";
   const alreadyAdmin=adminsSet.has(m.user_id);
   adminButton.textContent=alreadyAdmin?"Adminliyi sil":"Admin et";
   adminButton.onclick=async()=>{adminButton.disabled=true;try{
    const {error}=await sb().rpc("nx_group_set_admin",{p_group:g.id,p_user:m.user_id,p_enabled:!alreadyAdmin});
    if(error)throw error;await renderGroupInfo();
   }catch(err){safeError(err);}finally{adminButton.disabled=false;}};
   row.append(adminButton);
   const remove=document.createElement("button");remove.type="button";remove.textContent="Çıxart";
   remove.onclick=async()=>{if(!await groupConfirm("İştirakçını çıxart",name+" qrupdan çıxarılsın?","Çıxart"))return;remove.disabled=true;try{const {error}=await sb().rpc("nx_group_manage_member",{p_group:g.id,p_user:m.user_id,p_action:"remove"});if(error)throw error;await renderGroupInfo();}catch(e){void nexoraAlert(e.message);}finally{remove.disabled=false;}};
   row.append(remove);
  }
  list.append(row);
 }
 }
 el("nxGroupInfo").onclick=async()=>{try{el("nxLeaveGroup").hidden=false;el("nxGroupMemberSearch").value="";await renderGroupInfo();el("nxGroupInfoDialog").showModal();}catch(e){safeError(e);}};
 el("nxGroupInfoClose").onclick=()=>el("nxGroupInfoDialog").close();
 el("nxGroupMemberSearch").oninput=()=>renderGroupInfo().catch(safeError);
 el("nxGroupAddMember").onclick=async()=>{
  if(!active||active.owner_id!==me)return;
  const {data:members,error:memberError}=await sb().from("nexora_group_members").select("user_id").eq("group_id",active.id);
  if(memberError){safeError(memberError);return;}
  const ids=new Set((members||[]).map(m=>m.user_id));
  const user=await chooseMember("İştirakçı əlavə et","Qrupa əlavə etmək istədiyin istifadəçini seç.",people.filter(p=>!ids.has(p.id)));
  if(!user)return;
  try{const {error}=await sb().rpc("nx_group_manage_member",{p_group:active.id,p_user:user.id,p_action:"add"});if(error)throw error;await renderGroupInfo();}
  catch(e){safeError(e);}
 };
 el("nxGroupSendForm").onsubmit=async e=>{
  e.preventDefault();const body=el("nxGroupText").value.trim();if(!body||!active)return;
  const button=e.currentTarget.querySelector("button[type=submit]");button.disabled=true;
  try{await sendGroupMessage({body});el("nxGroupText").value="";}
  catch(err){safeError(err);}finally{button.disabled=false;}
 };
 el("nxLeaveGroup").onclick=async()=>{
  if(!active)return;
  const owner=active.owner_id===me;
  const message=owner?"Qrupun yaradıcısısan. Çıxsan, idarəetmə ən əvvəl qoşulan başqa üzvə keçəcək. Qrupda tək qalmısansa, qrup silinəcək.":"Bu qrupdan çıxmaq istəyirsən?";
  if(!await groupConfirm("Qrupdan çıx",message,"Qrupdan çıx"))return;
  try{
   const {error}=await sb().rpc("nx_leave_group",{p_group:active.id});if(error)throw error;
   active=null;el("nxGroupInfoDialog").close();groupLayout?.classList.remove("in-group");el("nxGroupTitle").textContent="Qrup seç";el("nxGroupInfo").hidden=true;
   el("nxChangeGroupLogo").hidden=true;el("nxGroupMessages").replaceChildren();await loadGroups();
  }catch(err){safeError(err);}
 };
 document.dispatchEvent(new CustomEvent("nexora:group-call-buttons-ready"));
 window.addEventListener("hashchange",()=>{if(location.hash==="#groups"&&mount.hidden){showGroups().catch(safeError);}else if(location.hash!=="#groups"&&!mount.hidden){hideGroups();}});
});
