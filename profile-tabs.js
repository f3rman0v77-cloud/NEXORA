document.addEventListener("DOMContentLoaded",()=>{
 const profile=document.getElementById("profile"),tabs=profile?.querySelectorAll("[data-profile-tab]");if(!profile||!tabs?.length)return;
 const panes={posts:document.getElementById("myPosts"),videos:document.getElementById("nxProfileVideos"),likes:document.getElementById("nxProfileLikes")};
 const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 let active="posts",request=0;
 async function update(){
  const token=++request,pane=panes[active];if(!pane||active==="posts")return;
  pane.innerHTML='<div class="empty-state">Yüklənir...</div>';
  try{
   const sb=window.nexoraSupabase;if(!sb)throw Error("Bağlantı yoxdur");
   const {data:{user},error:ue}=await sb.auth.getUser();if(ue||!user)throw Error("Hesaba daxil ol");
   if(active==="videos"){
    const {data:videos,error:ve}=await sb.from("nexora_posts").select("id,media_url,body,created_at").eq("user_id",user.id).eq("media_type","video").order("created_at",{ascending:false}).limit(100);
    if(ve)throw ve;
    if(token!==request)return;
    const ids=(videos||[]).map(v=>v.id);
    let stats=[];
    if(ids.length){const {data:likes,error:le}=await sb.from("nexora_post_likes").select("post_id").in("post_id",ids);if(le)throw le;stats=likes||[];}
    const rows=(videos||[]).filter(v=>/^https:\/\//i.test(v.media_url||""));
    pane.innerHTML=rows.length?'<div class="nx-video-grid">'+rows.map(v=>'<button type="button" class="nx-video-tile" data-open-reel="'+esc(v.id)+'" data-video-owner="'+esc(user.id)+'" aria-label="Videoya bax"><video src="'+esc(v.media_url)+'" preload="metadata" muted playsinline></video><span class="nx-video-overlay"><span>▶ Video</span><span>♥ '+stats.filter(x=>x.post_id===v.id).length+'</span></span></button>').join("")+'</div>':'<div class="empty-state">Hələ video paylaşmamısan.</div>';
    return;
   }
   const [postLikes]=await Promise.all([
    sb.from("nexora_post_likes").select("post_id").eq("user_id",user.id).limit(500)
   ]);
   if(postLikes.error)throw postLikes.error;
   const postIds=(postLikes.data||[]).map(x=>x.post_id);
   let postRows=[];
   if(postIds.length){const result=await sb.from("nexora_posts").select("id,user_id,body,created_at").in("id",postIds.slice(0,100)).order("created_at",{ascending:false});if(result.error)throw result.error;postRows=result.data||[];}
   if(token!==request)return;
   pane.replaceChildren();
   if(!postRows.length){pane.innerHTML='<div class="empty-state">Hələ heç bir göndəri bəyənməmisən.</div>';return;}
   document.dispatchEvent(new CustomEvent("nexora:render-liked-posts",{detail:{ids:postRows.map(p=>p.id)}}));
  }catch(err){if(token===request)pane.innerHTML='<div class="empty-state">'+esc(err.message)+'</div>';}
 }
 function select(tab){active=tab;tabs.forEach(b=>{const on=b.dataset.profileTab===tab;b.classList.toggle("active",on);b.setAttribute("aria-selected",String(on));});Object.entries(panes).forEach(([k,v])=>{if(v)v.hidden=k!==tab;});update();}
 tabs.forEach(b=>b.addEventListener("click",()=>select(b.dataset.profileTab)));
 profile.addEventListener("click",e=>{const reel=e.target.closest("[data-open-reel]");if(reel){window.nexoraOpenProfileVideo?.(reel.dataset.openReel,reel.dataset.videoOwner);return;}const post=e.target.closest("[data-open-post]");if(post){location.hash="feed";document.querySelector('[data-page="feed"]')?.click();}});
 document.querySelectorAll('[data-page="profile"]').forEach(b=>b.addEventListener("click",()=>{if(active!=="posts")update();}));
 select("posts");
});