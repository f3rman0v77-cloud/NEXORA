/* NEXORA poll channels: isolated from community polls. */
document.addEventListener("DOMContentLoaded",()=>{
 const root=document.getElementById("nxChannelsRoot"),classic=document.getElementById("nxPollsRoot"),tabs=[document.getElementById("nxClassicPollsTab"),document.getElementById("nxChannelsTab")];
 if(!root||!classic||tabs.some(x=>!x))return;
 const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));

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
 const sb=()=>window.nexoraSupabase;
 const notice=s=>{const t=document.getElementById("toast");if(t){t.textContent=s;t.classList.add("show");setTimeout(()=>t.classList.remove("show"),4000);}else void window.nexoraAlert?.(s);};
 let userId="",channels=[],polls=[],selected=null,commentsOpen=new Set(),profiles=[],view="list";
 const rpc=async(name,args={})=>{const {data,error}=await sb().rpc(name,args);if(error)throw error;return data;};
 const load=async()=>{try{const {data}=await sb().auth.getUser();if(!data?.user)throw Error("Hesaba daxil ol");userId=data.user.id;const feed=await rpc("nx_channel_feed");channels=feed?.channels||[];polls=feed?.polls||[];if(selected&&!channels.some(c=>c.id===selected)){selected=null;view="list";}render();}catch(e){root.innerHTML='<div class="empty-state">'+esc(e.message)+' — əvvəl supabase/poll-channels.sql faylını SQL Editor-də işlət.</div>';}};
 const dialog=(title,fields,submit)=>{const d=document.createElement("dialog");d.className="nx-channel-dialog";d.innerHTML='<h2>'+esc(title)+'</h2><form class="nx-channel-form">'+fields+'<div class="nx-channel-dialog-actions"><button type="button" data-cancel>Ləğv et</button><button type="submit" class="primary">Təsdiqlə</button></div></form>';document.body.append(d);d.querySelector("[data-cancel]").onclick=()=>d.close();d.addEventListener("close",()=>d.remove(),{once:true});d.addEventListener("click",e=>{if(e.target.matches("[data-add-answer]")){const box=d.querySelector(".nx-channel-answer-fields");if(box.children.length>=6)return notice("Ən çox 6 variant olar.");const input=document.createElement("input");input.name="answer";input.maxLength=100;input.required=true;input.placeholder=(box.children.length+1)+". cavab";box.append(input);}});d.addEventListener("change",e=>{if(e.target.name==="hours")d.querySelector(".nx-channel-custom-hours").hidden=e.target.value!=="custom";});d.querySelector("form").onsubmit=async e=>{e.preventDefault();const btn=d.querySelector('[type="submit"]');btn.disabled=true;try{await submit(new FormData(e.currentTarget));d.close();await load();}catch(err){notice(err.message);btn.disabled=false;}};d.showModal();};
 function logo(c){return c.logo_path?'<img class="nx-channel-logo" src="'+esc(sb().storage.from("nx-channel-logos").getPublicUrl(c.logo_path).data.publicUrl)+'" alt="'+esc(c.name)+' loqosu" loading="lazy">':'<span class="nx-channel-logo nx-channel-logo-fallback" aria-hidden="true">📢</span>';}
 function render(){
 const c=channels.find(x=>x.id===selected);
 const predictions=root.closest("#predictions");
 predictions?.classList.toggle("nx-channel-standalone",view==="detail"&&!!c);
 predictions?.classList.toggle("nx-channel-creating",view==="create");
 if(view==="create"){
 root.innerHTML='<div class="nx-channel-single"><button type="button" class="nx-channel-back" data-back>← Kanallara qayıt</button><div class="nx-channel-content"><h2>Yeni kanal yarat</h2><p class="muted">Kanal yaratmaq 100 NX-dir (admin üçün pulsuz).</p><form class="nx-channel-form" id="nxChannelCreateForm"><label>Kanal adı<input name="name" maxlength="70" minlength="3" required></label><label>Təsvir<textarea name="description" maxlength="500"></textarea></label><div class="nx-channel-logo-field"><label for="nxNewChannelLogo">Kanal loqosu <small>(istəyə bağlı)</small></label><div class="nx-channel-logo-picker"><div class="nx-channel-logo-preview" id="nxNewChannelLogoPreview" aria-hidden="true">📢</div><div class="nx-channel-logo-picker-text"><strong>Loqo seç</strong><small>PNG, JPG və ya WEBP · maksimum 2 MB</small><input type="file" id="nxNewChannelLogo" name="logo" accept="image/png,image/jpeg,image/webp"></div></div></div><button type="submit" class="primary">Kanal yarat</button></form></div></div>';return;
 }
 if(view==="list"||!c){
 root.innerHTML='<div class="nx-channel-tools"><div class="nx-channel-tools-heading"><span class="nx-channel-kicker">NEXORA KANALLARI</span><strong>Anket kanalları</strong><p>Kanalları kəşf et, izlə və onların anketlərində iştirak et.</p></div><button type="button" class="primary" data-create>＋ Kanal yarat <span>100 NX</span></button></div><div class="nx-channel-grid"><aside class="nx-channel-sidebar"><label for="nxChannelSearch">Kanal axtar</label><div class="nx-channel-search-wrap"><span aria-hidden="true">⌕</span><input type="search" id="nxChannelSearch" placeholder="Kanal adı ilə axtar..." class="nx-poll-input"></div><div class="nx-channel-list-title"><strong>Bütün kanallar</strong><span id="nxChannelCount"></span></div><div id="nxChannelList"></div></aside></div>';
 renderList();return;
 }
 root.innerHTML='<div class="nx-channel-single nx-channel-detail"><div class="nx-channel-detail-toolbar"><button type="button" class="nx-channel-back" data-back aria-label="Kanallar siyahısına qayıt">←</button><strong class="nx-channel-toolbar-name">'+esc(c.name)+'</strong></div><section class="nx-channel-content" id="nxChannelContent"></section></div>';
 const area=root.querySelector("#nxChannelContent");
 const manager=c.owner_id===userId||c.editor_id===userId;
 area.innerHTML='<div class="nx-channel-heading">'+logo(c)+'<div><h2>'+esc(c.name)+'</h2></div></div><p class="muted">'+esc(c.description||"Anket kanalı")+'</p><p class="muted">👤 @'+esc(c.owner_name)+' · '+c.followers+' izləyici</p><div class="nx-channel-actions"><button type="button" data-follow="'+esc(c.id)+'">'+(c.following?'✓ İzləyirsən':'＋ İzlə')+'</button>'+(manager?'<button type="button" class="primary" data-new-poll>＋ Anket paylaş</button>':'')+(c.owner_id===userId?'<button type="button" data-editor>İdarəçi seç</button><button type="button" data-logo>Loqonu dəyiş</button>':'')+'</div><div id="nxChannelPolls"></div>';
 const list=area.querySelector("#nxChannelPolls"),rows=polls.filter(p=>p.channel_id===c.id);
 if(!rows.length){list.innerHTML='<div class="empty-state">Bu kanalda hələ anket yoxdur.</div>';return;}
 list.innerHTML=rows.map(p=>{
 const ended=new Date(p.ends_at)<=new Date(),total=p.options.reduce((n,o)=>n+Number(o.votes),0),isAuthor=p.author_id===userId;
 return '<article class="nx-channel-poll" data-channel-poll="'+esc(p.id)+'"><small class="muted">'+new Date(p.created_at).toLocaleString("az-AZ")+' · '+(ended?'Bitib':'Bitir: '+new Date(p.ends_at).toLocaleString("az-AZ"))+'</small><h3>'+esc(p.question)+'</h3><div class="nx-channel-options">'+p.options.map(o=>'<button type="button" data-vote="'+esc(p.id)+'" data-option="'+esc(o.id)+'" class="'+(p.my_vote===o.id?'chosen':'')+'" '+(!c.following||ended?'disabled':'')+'><span>'+esc(o.label)+'</span><span>'+(p.my_vote||ended?(total?Math.round(100*o.votes/total):0)+'%':"○")+'</span></button>').join("")+'</div><small>'+total+' səs</small><div class="nx-channel-actions"><button type="button" data-like="'+esc(p.id)+'" '+(!c.following?'disabled':'')+'>'+(p.liked?'♥':'♡')+' '+p.likes+'</button><button type="button" data-comments="'+esc(p.id)+'">♧ '+p.comments+' Şərh</button><button type="button" data-share="'+esc(p.id)+'">↗ Paylaş</button></div>'+(commentsOpen.has(p.id)?'<div class="nx-channel-comments" data-comment-area="'+esc(p.id)+'"><div>Yüklənir...</div>'+(c.following?'<form data-comment-form="'+esc(p.id)+'"><input class="nx-poll-input" maxlength="1000" required placeholder="Şərh yaz..."><button type="submit">Göndər</button></form>':'<small>Şərh yazmaq üçün kanalı izlə.</small>')+'</div>':'')+'</article>';
 }).join("");
 for(const id of commentsOpen){if(rows.some(p=>p.id===id))void showComments(id);}
 }
 function renderList(){
 const term=(root.querySelector("#nxChannelSearch")?.value||"").toLocaleLowerCase("az");
 const list=root.querySelector("#nxChannelList");
 const filtered=channels.filter(c=>c.name.toLocaleLowerCase("az").includes(term));
 const count=root.querySelector("#nxChannelCount");if(count)count.textContent=filtered.length+" kanal";
 list.innerHTML=filtered.map(c=>'<article class="nx-channel-card"><div class="nx-channel-card-head">'+logo(c)+'<div class="nx-channel-card-info"><strong>'+esc(c.name)+'</strong><small>@'+esc(c.owner_name)+'</small></div></div><div class="nx-channel-card-bottom"><span class="nx-channel-followers">👥 '+c.followers+' izləyici</span><button type="button" data-select="'+esc(c.id)+'">Kanala bax <span aria-hidden="true">›</span></button></div></article>').join("")||'<div class="nx-channel-empty">Axtarışa uyğun kanal tapılmadı.</div>';
 }
 async function showComments(id){const area=root.querySelector('[data-comment-area="'+id+'"]');if(!area)return;const {data,error}=await sb().from("nexora_channel_poll_comments").select("author_id,body,created_at").eq("poll_id",id).order("created_at",{ascending:true}).limit(100);if(error){notice(error.message);return;}const holder=area.firstElementChild;holder.innerHTML=(data||[]).map(m=>'<div class="nx-channel-comment">'+esc(m.body)+' <small class="muted">'+new Date(m.created_at).toLocaleString("az-AZ")+'</small></div>').join("")||'<small>Hələ şərh yoxdur.</small>';}
 tabs[0].onclick=()=>{view="list";selected=null;root.closest("#predictions")?.classList.remove("nx-channel-standalone","nx-channel-creating");root.hidden=true;classic.hidden=false;tabs[0].classList.add("active");tabs[1].classList.remove("active");};
 tabs[1].onclick=()=>{view="list";selected=null;classic.hidden=true;root.hidden=false;tabs[1].classList.add("active");tabs[0].classList.remove("active");load();};
 root.addEventListener("input",e=>{if(e.target.id==="nxChannelSearch")renderList();});
 document.addEventListener("pointerdown",e=>{if(!e.target.closest(".nx-channel-poll-more"))root.querySelectorAll(".nx-channel-poll-menu:not([hidden])").forEach(menu=>{menu.hidden=true;menu.parentElement.querySelector(".nx-channel-more-toggle")?.setAttribute("aria-expanded","false");});},true);
 root.addEventListener("click",async e=>{
 const b=e.target.closest("button");if(!b)return;
 try{
 if(b.hasAttribute("data-select")){selected=b.dataset.select;view="detail";render();root.scrollIntoView({block:"start"});return;}
 if(b.hasAttribute("data-back")){selected=null;view="list";render();return;}
 if(b.hasAttribute("data-create")){selected=null;view="create";render();return;}
 if(b.hasAttribute("data-follow")){await rpc("nx_channel_follow",{p_channel:b.dataset.follow,p_follow:!channels.find(c=>c.id===b.dataset.follow)?.following});await load();return;}
 if(b.hasAttribute("data-editor")){const c=channels.find(x=>x.id===selected);const {data}=await sb().from("nexora_poll_channel_follows").select("user_id").eq("channel_id",selected);const ids=(data||[]).map(x=>x.user_id).filter(id=>id!==userId);const {data:users}=ids.length?await sb().from("nexora_profiles").select("id,username").in("id",ids):{data:[]};dialog("Əlavə idarəçi",'<p>İstəyə bağlı yalnız bir izləyiciyə anket paylaşmaq icazəsi ver.</p><label>İdarəçi<select name="editor"><option value="">İdarəçi olmasın</option>'+(users||[]).map(u=>'<option value="'+esc(u.id)+'" '+(c.editor_id===u.id?'selected':'')+'>@'+esc(u.username)+'</option>').join("")+'</select></label>',async f=>{await rpc("nx_channel_set_editor",{p_channel:selected,p_editor:f.get("editor")||null});});return;}
 if(b.hasAttribute("data-new-poll")){
 dialog("Yeni kanal anketi",'<p class="muted">Bu kanalda anket paylaşmaq pulsuzdur.</p><label>Sual<input name="question" minlength="5" maxlength="280" required placeholder="İzləyicilərdən nə soruşmaq istəyirsən?"></label><label>Cavab variantları</label><div class="nx-channel-answer-fields"><input name="answer" maxlength="100" required placeholder="1. cavab"><input name="answer" maxlength="100" required placeholder="2. cavab"></div><button type="button" data-add-answer>＋ Variant əlavə et</button><label>Anketin müddəti<select name="hours"><option value="1">1 saat</option><option value="24" selected>1 gün</option><option value="72">3 gün</option><option value="168">7 gün</option><option value="custom">Özüm seçəcəyəm</option></select></label><label class="nx-channel-custom-hours" hidden>Saat sayı (1–720)<input name="customHours" type="number" min="1" max="720" value="24"></label>',async f=>{
 const answers=f.getAll("answer").map(x=>String(x).trim()).filter(Boolean);
 if(answers.length<2||answers.length>6||new Set(answers.map(x=>x.toLocaleLowerCase("az"))).size!==answers.length)throw Error("2–6 fərqli cavab variantı yaz.");
 const hours=f.get("hours")==="custom"?Number(f.get("customHours")):Number(f.get("hours"));
 if(!Number.isInteger(hours)||hours<1||hours>720)throw Error("Müddət 1–720 saat olmalıdır.");
 await rpc("nx_channel_create_poll",{p_channel:selected,p_question:f.get("question"),p_options:answers,p_hours:hours});notice("Anket paylaşıldı.");
 });return;
 }
 if(b.hasAttribute("data-logo")){
 const input=document.createElement("input");input.type="file";input.accept="image/png,image/jpeg,image/webp";input.onchange=async()=>{const file=input.files?.[0];if(!file)return;if(file.size>2*1024*1024)return notice("Loqo ən çox 2 MB ola bilər.");if(!["image/png","image/jpeg","image/webp"].includes(file.type))return notice("PNG, JPG və ya WEBP seç.");try{await validateLogoFile(file);const ext={"image/png":"png","image/jpeg":"jpg","image/webp":"webp"}[file.type];const path=selected+"/"+crypto.randomUUID()+"."+ext;const {error:uploadError}=await sb().storage.from("nx-channel-logos").upload(path,file,{contentType:file.type,upsert:false});if(uploadError)throw new Error("Kanal loqosu Storage yükləməsi: "+uploadError.message);try{await rpc("nx_channel_set_logo",{p_channel:selected,p_path:path});}catch(e){throw new Error("Kanal loqosu bazaya yazılarkən: "+e.message);}notice("Kanal loqosu yeniləndi.");await load();}catch(err){notice(err.message);}};input.click();return;
 }
 if(b.hasAttribute("data-vote")){await rpc("nx_channel_vote",{p_poll:b.dataset.vote,p_option:b.dataset.option});await load();return;}
 if(b.hasAttribute("data-like")){await rpc("nx_channel_like",{p_poll:b.dataset.like});await load();return;}
 if(b.hasAttribute("data-comments")){const id=b.dataset.comments;if(commentsOpen.has(id))commentsOpen.delete(id);else commentsOpen.add(id);render();return;}
 if(b.hasAttribute("data-share")){const p=polls.find(x=>x.id===b.dataset.share);if(!p)return;const url=location.origin+location.pathname+"#predictions";if(navigator.share){await navigator.share({title:p.question,url});}else{await navigator.clipboard.writeText(url);notice("Anket bölməsinin linki kopyalandı.");}return;}
 }catch(err){if(err?.name!=="AbortError")notice(err.message);}
 });
 root.addEventListener("change",e=>{if(e.target.id!=="nxNewChannelLogo")return;const file=e.target.files?.[0],preview=root.querySelector("#nxNewChannelLogoPreview");if(!preview)return;if(preview.dataset.url){URL.revokeObjectURL(preview.dataset.url);delete preview.dataset.url;}preview.replaceChildren();if(!file){preview.textContent="📢";return;}if(file.size>2*1024*1024||!["image/png","image/jpeg","image/webp"].includes(file.type)){notice("Loqo PNG, JPG və ya WEBP olmalı və 2 MB-dan böyük olmamalıdır.");e.target.value="";preview.textContent="📢";return;}const url=URL.createObjectURL(file);preview.dataset.url=url;const img=document.createElement("img");img.src=url;img.alt="Seçilmiş kanal loqosu";preview.append(img);});
 root.addEventListener("submit",async e=>{const create=e.target.closest("#nxChannelCreateForm");if(create){e.preventDefault();const btn=create.querySelector("[type=submit]");btn.disabled=true;try{if(!await window.nexoraConfirm("Kanal yaratmaq üçün 100 NX tutulacaq (admin hesabı pulsuzdur).",{title:"Kanal yarat",danger:false})){btn.disabled=false;return;}const f=new FormData(create);selected=await rpc("nx_channel_create",{p_name:f.get("name"),p_description:f.get("description")});const createdId=selected;const logoFile=f.get("logo");let logoError=null;if(logoFile instanceof File && logoFile.size){try{await validateLogoFile(logoFile);const ext={"image/png":"png","image/jpeg":"jpg","image/webp":"webp"}[logoFile.type];const path=createdId+"/"+crypto.randomUUID()+"."+ext;const {error:uploadError}=await sb().storage.from("nx-channel-logos").upload(path,logoFile,{contentType:logoFile.type,upsert:false});if(uploadError)throw new Error("Kanal loqosu Storage yükləməsi: "+uploadError.message);try{await rpc("nx_channel_set_logo",{p_channel:createdId,p_path:path});}catch(e){throw new Error("Kanal loqosu bazaya yazılarkən: "+e.message);}}catch(err){logoError=err;}}view="detail";await load();notice(logoError?"Kanal yaradıldı, amma loqo yüklənmədi: "+logoError.message:"Kanal loqo ilə birlikdə yaradıldı.");}catch(err){notice(err.message);btn.disabled=false;}return;}const form=e.target.closest("[data-comment-form]");if(!form)return;e.preventDefault();const inp=form.querySelector("input"),text=inp.value.trim();if(!text)return;const btn=form.querySelector("button");btn.disabled=true;try{await rpc("nx_channel_comment",{p_poll:form.dataset.commentForm,p_body:text});inp.value="";await load();}catch(err){notice(err.message);}finally{btn.disabled=false;}});
});