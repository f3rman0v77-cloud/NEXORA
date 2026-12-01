
document.addEventListener("DOMContentLoaded", () => {
    const $ = (selector, root = document) => root.querySelector(selector);
    const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
    const toast = $("#toast");
    let toastTimer;
    const showToast = message => {
        toast.textContent = message;
        toast.classList.add("show");
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => toast.classList.remove("show"), 2400);
    };

    // DARK MODE
const themeToggle = $("#themeToggle");
const root = document.documentElement;

function applyTheme(dark) {
    root.dataset.theme = dark ? "dark" : "light";
    localStorage.setItem("nexoraTheme", dark ? "dark" : "light");

    if (themeToggle) {
        themeToggle.setAttribute("aria-pressed", String(dark));
        themeToggle.setAttribute(
            "aria-label",
            dark ? "Açıq rejim" : "Tünd rejim"
        );
    }
}

const savedTheme = localStorage.getItem("nexoraTheme");
applyTheme(savedTheme ? savedTheme === "dark" :
    window.matchMedia("(prefers-color-scheme: dark)").matches
);

themeToggle?.addEventListener("click", () => {
    applyTheme(root.dataset.theme !== "dark");
});


    // Settings: each password field can be revealed independently.
    document.querySelectorAll(".nx-settings-password-toggle").forEach(button => {
        button.addEventListener("click", () => {
            const input = document.getElementById(button.dataset.passwordTarget);
            if (!input) return;
            const reveal = input.type === "password";
            input.type = reveal ? "text" : "password";
            button.setAttribute("aria-pressed", String(reveal));
            button.setAttribute("aria-label", reveal ? "Şifrəni gizlət" : "Şifrəni göstər");
            button.textContent = reveal ? "🙈" : "👁";
        });
    });
    const authGate = $("#authGate");
    const authForm = $("#authForm");
    const authMessage = $("#authMessage");
    let authMode = "login";
    let activeAccount = null;
    let selectedChat = null;
    let postMediaData = "";
    let profileImageData = "";
    let profileImageFile = null;
    let nxRealtimeChannel = null;
    let nxRealtimeUserId = null;
    try { activeAccount = JSON.parse(localStorage.getItem("nexoraActiveAccount")); } catch {}

    const readStored = (key, fallback) => {
        try { return JSON.parse(localStorage.getItem(key)) || fallback; } catch { return fallback; }
    };
    const initials = name => (name || "?").trim().split(/\s+/).slice(0, 2).map(part => part[0]).join("").toLocaleUpperCase("az");
    const getAccounts = () => readStored("nexoraAccounts", []);
    const accountFor = username => getAccounts().find(account => account.username === username);
    function setAvatar(element, account) {
        if (!element) return;
        element.textContent = account?.avatar ? "" : initials(account?.name);
        element.style.backgroundImage = account?.avatar ? `url("${account.avatar}")` : "";
        element.style.backgroundSize = account?.avatar ? "cover" : "";
        element.style.backgroundPosition = account?.avatar ? "center" : "";
        element.setAttribute("aria-label", account?.name || "Profil şəkli");
    }
    const followingKey = username => `nexoraFollowing:${username}`;
    const getFollowing = username => readStored(followingKey(username), []);
    function renderFollowUsers() {
        if (!activeAccount) return;
        const accounts = readStored("nexoraAccounts", []);
        const following = getFollowing(activeAccount.username);
        const followers = accounts.filter(account => getFollowing(account.username).includes(activeAccount.username));
        const followerValue = $("#followerCount strong");
        const followingValue = $("#followingCount strong");
        if (followerValue) followerValue.textContent = String(followers.length);
        if (followingValue) followingValue.textContent = String(following.length);
        const list = $("#followUsers");
        const query = ($("#followSearch")?.value || "").trim().toLocaleLowerCase("az");
        const others = accounts.filter(account => account.username !== activeAccount.username
            && `${account.name} ${account.username}`.toLocaleLowerCase("az").includes(query));
        list.replaceChildren();
        if (!others.length) {
            list.innerHTML = `<div class="empty-state">${accounts.length > 1 ? "Uyğun istifadəçi tapılmadı." : "İzləmək üçün başqa hesab yoxdur."}</div>`;
            return;
        }
        others.forEach(account => {
            const row = document.createElement("div");
            row.className = "follow-user";
            const avatar = document.createElement("span");
            avatar.className = "avatar";
            setAvatar(avatar, account);
            const details = document.createElement("span");
            details.className = "follow-user-details";
            const name = document.createElement("strong");
            name.textContent = account.name;
            const handle = document.createElement("small");
            handle.textContent = `@${account.username}`;
            details.append(name, handle);
            const button = document.createElement("button");
            button.type = "button";
            button.className = "outline-button follow-toggle";
            button.dataset.username = account.username;
            button.textContent = following.includes(account.username) ? "İzləyirsən" : "İzlə";
            button.classList.toggle("following", following.includes(account.username));
            row.append(avatar, details, button);
            list.append(row);
        });
    };
    document.addEventListener("click", event => {
        const button = event.target.closest(".follow-toggle");
        if (!button || !activeAccount) return;
        const following = getFollowing(activeAccount.username);
        const username = button.dataset.username;
        const next = following.includes(username) ? following.filter(item => item !== username) : [...following, username];
        localStorage.setItem(followingKey(activeAccount.username), JSON.stringify(next));
        renderFollowUsers();
        renderFixtures([...fixturesById.values()]);
    });
    const mediaElement = (data, className = "post-media") => {
        if (!data) return null;
        const isVideo = data.startsWith("data:video/") || /\.(mp4|webm|mov|ogg|m4v)(\?|$)/i.test(data);
        const element = document.createElement(isVideo ? "video" : "img");
        element.className = className;
        element.src = data;
        if (element.tagName === "VIDEO") { element.controls = false; element.playsInline = true; element.preload = "metadata"; }
        else element.alt = "Paylaşılan foto";
        return element;
    };

   function setAuthMode(mode) {
    authMode = mode;

    authGate.classList.toggle("register-mode", mode === "register");

    $$(".auth-tab").forEach(tab =>
        tab.classList.toggle("active", tab.dataset.authMode === mode)
    );

    $("#authTitle").textContent =
        mode === "register" ? "Hesabını yarat" : "Xoş gəlmisən";

    $("#authSubtitle").textContent =
        mode === "register"
            ? "NEXORA icmasına qoşulmaq üçün qeydiyyatdan keç."
            : "Hesabına daxil ol və söhbətə qoşul.";

    $("#authSubmit").textContent =
        mode === "register" ? "Qeydiyyatdan keç" : "Daxil ol";

    $("#authName").required = mode === "register";

    $("#authPassword").autocomplete =
        mode === "register" ? "new-password" : "current-password";

    const emailLabel = document.getElementById("nexoraEmailLabel");

    if (emailLabel) {
        emailLabel.style.display =
            mode === "register" ? "block" : "none";

        emailLabel.querySelector("input").required =
            mode === "register";
    }

    authMessage.textContent = "";
}

    // Brauzerlər səsi yalnız istifadəçi toxunuşundan sonra işə sala bilər.
    let nxNotificationAudio=null;
    let nxSoundUnlocked=false;
    function nxUnlockNotificationSound(){
        if(nxSoundUnlocked)return;
        try{
            nxNotificationAudio ||= new (window.AudioContext||window.webkitAudioContext)();
            nxNotificationAudio.resume().then(()=>{nxSoundUnlocked=true;}).catch(()=>{});
        }catch(error){console.warn("Notification audio unavailable:",error);}
    }
    document.addEventListener("pointerdown",nxUnlockNotificationSound,{passive:true});
    document.addEventListener("keydown",nxUnlockNotificationSound);
    function nxPlayNotificationSound(){
        if(!nxSoundUnlocked || !nxNotificationAudio || nxNotificationAudio.state!=="running")return;
        try{
            const now=nxNotificationAudio.currentTime;
            [0,0.15].forEach((offset,index)=>{
                const oscillator=nxNotificationAudio.createOscillator();
                const gain=nxNotificationAudio.createGain();
                oscillator.type="sine";
                oscillator.frequency.value=index?880:660;
                gain.gain.setValueAtTime(0.0001,now+offset);
                gain.gain.exponentialRampToValueAtTime(0.11,now+offset+0.015);
                gain.gain.exponentialRampToValueAtTime(0.0001,now+offset+0.13);
                oscillator.connect(gain).connect(nxNotificationAudio.destination);
                oscillator.start(now+offset);
                oscillator.stop(now+offset+0.14);
            });
        }catch(error){console.warn("Notification sound:",error);}
    }
    // Poll as a fallback when Realtime is disconnected or not enabled for this table.
    let nxNotificationPoll=null, nxPollBusy=false;
    const nxSeenNotificationIds=new Set();
    async function nxPollNewNotifications(userId){
        if(nxPollBusy || !activeAccount || document.hidden)return;
        const sb=window.nexoraSupabase;if(!sb)return;
        nxPollBusy=true;
        try{
            const {data,error}=await sb.from("nexora_notifications")
                .select("id,actor_id,kind,entity_id,message,created_at,read_at")
                .eq("recipient_id",userId).order("created_at",{ascending:false}).limit(40);
            if(error)throw error;
            const key="nexoraNotifications:"+activeAccount.username;
            const items=readStored(key,[]);
            let newCount=0;
            for(const row of (data||[]).reverse()){
                if(nxSeenNotificationIds.has(row.id))continue;
                nxSeenNotificationIds.add(row.id);
                if(items.some(item=>String(item.id)===String(row.id)))continue;
                const title=({follow:"Yeni izləyici",follow_request:"İzləmə istəyi",like:"Yeni bəyənmə",story_like:"Hekayə bəyənildi",comment:"Yeni şərh",story_comment:"Hekayəyə şərh",reply:"Şərhə cavab",poll_vote:"Anketə səs verildi",poll_comment:"Anketə şərh",poll_result:"Anketin nəticəsi"})[row.kind]||"Yeni bildiriş";
                items.push({id:row.id,title,message:row.message||"",actorId:row.actor_id,kind:row.kind,entityId:row.entity_id||"",created:new Date(row.created_at).getTime(),read:!!row.read_at});
                if(!row.read_at)newCount++;
            }
            if(newCount){localStorage.setItem(key,JSON.stringify(items.slice(-150)));renderNotifications();nxPlayNotificationSound();showToast(newCount===1?"Yeni bildiriş":newCount+" yeni bildiriş");}
        }catch(e){console.warn("Notification polling:",e);}
        finally{nxPollBusy=false;}
    }
    function nxStartNotificationPoll(userId){
        if(nxNotificationPoll)clearInterval(nxNotificationPoll);
        nxSeenNotificationIds.clear();
        const key="nexoraNotifications:"+(activeAccount?.username||"");
        for(const item of readStored(key,[]))if(item.id)nxSeenNotificationIds.add(item.id);
        // Baseline current notifications to avoid playing sounds for old items.
        (async()=>{try{const {data}=await window.nexoraSupabase.from("nexora_notifications").select("id").eq("recipient_id",userId).order("created_at",{ascending:false}).limit(100);for(const item of data||[])nxSeenNotificationIds.add(item.id);}catch(e){console.warn(e);}})();
        nxNotificationPoll=setInterval(()=>nxPollNewNotifications(userId),12000);
    }
    function nxStartRealtime(userId) {
        const sb = window.nexoraSupabase;
        if (!sb || !userId || nxRealtimeUserId === userId) return;
        if (nxRealtimeChannel) { try { sb.removeChannel(nxRealtimeChannel); } catch {} }
        nxRealtimeUserId = userId;
        nxStartNotificationPoll(userId);
        nxRealtimeChannel = sb.channel(`nexora-live-${userId}`)
            .on("postgres_changes", { event: "INSERT", schema: "public", table: "nexora_notifications", filter: `recipient_id=eq.${userId}` }, payload => {
                const row = payload.new || {};
                if(row.id)nxSeenNotificationIds.add(row.id);
                const title = ({ follow: "Yeni izləyici", follow_request: "İzləmə istəyi", like: "Yeni bəyənmə", story_like: "Hekayə bəyənildi", comment: "Yeni şərh", story_comment: "Hekayəyə şərh", reply: "Şərhə cavab", poll_vote: "Anketə səs verildi", poll_comment: "Anketə şərh", poll_result: "Anketin nəticəsi" })[row.kind] || "Bildiriş";
                const key = `nexoraNotifications:${activeAccount?.username}`;
                const items = readStored(key, []);
                if (!items.some(item => String(item.id) === String(row.id))) {
                    items.push({ id: row.id, title, message: row.message || "", actorId: row.actor_id, kind: row.kind, entityId: row.entity_id || "", created: new Date(row.created_at || Date.now()).getTime(), read: false });
                    localStorage.setItem(key, JSON.stringify(items.slice(-150)));
                    renderNotifications();
                    nxPlayNotificationSound(); // Every new notification kind, while app is active and audio is unlocked.
                    showToast(title);
                }
            })
            .on("postgres_changes", { event: "UPDATE", schema: "public", table: "nexora_profiles" }, payload => {
                const changed = payload.new || {};
                if (changed.id === userId && activeAccount) {
                    const updated = { ...activeAccount, username: changed.username || activeAccount.username, avatar: changed.avatar_url || activeAccount.avatar, name: changed.name || activeAccount.name, bio: changed.bio ?? activeAccount.bio };
                    activeAccount = updated;
                    localStorage.setItem("nexoraActiveAccount", JSON.stringify(updated));
                    localStorage.setItem("nexoraAccounts", JSON.stringify(getAccounts().map(item => item.supabaseUserId === userId ? updated : item)));
                    $("#sidebarName").textContent = updated.name;
                    $("#sidebarHandle").textContent = "@" + updated.username;
                    $("#profileName").textContent = updated.name;
                    $("#profileBio").textContent = "@" + updated.username + (updated.bio?.trim() ? " · " + updated.bio.trim() : "");
                    setAvatar($("#sidebarAvatar"), updated); setAvatar($("#headerAvatar"), updated); setAvatar($("#profileAvatar"), updated); setAvatar($("#composerAvatar"), updated);
                }
                refreshPosts().catch(error => console.warn("Live profile refresh:", error));
                if (typeof renderStories === "function") renderStories();
            })
            .subscribe(status => { if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") console.warn("NEXORA realtime status:", status); });
    }

    async function ensureSupabaseProfile(account) {
        const sb = window.nexoraSupabase;
        const userId = account?.supabaseUserId || localStorage.getItem("nexoraSupabaseUserId");
        if (!sb || !userId) return;
        // Eyni hesabla bir neçə cihazdan giriş profilə təkrar yazı göndərməməlidir.
        const {data:existing,error:readError}=await sb.from("nexora_profiles")
            .select("id").eq("id",userId).maybeSingle();
        if (readError) throw readError;
        if (existing) return;
        const safeUsername=String(account.username || `user_${userId.slice(0,8)}`)
            .toLowerCase().replace(/[^a-z0-9_.]/g,"_").slice(0,24);
        const {error:insertError}=await sb.from("nexora_profiles").insert({
            id:userId,username:safeUsername,name:account.name||safeUsername,
            bio:account.bio||"",avatar_url:account.avatar||null
        });
        // Başqa cihaz profili eyni anda yaradıbsa, bu normal haldır.
        if (insertError && insertError.code!=="23505") throw insertError;
    }

    // Composer avatar must come from the signed-in user's latest server profile.
    async function nxRefreshComposerAvatar() {
        const sb = window.nexoraSupabase;
        const userId = activeAccount?.supabaseUserId || localStorage.getItem("nexoraSupabaseUserId");
        if (!sb || !userId || !activeAccount) return;
        try {
            const { data, error } = await sb.from("nexora_profiles")
                .select("id, name, avatar_url").eq("id", userId).maybeSingle();
            if (error || !data || (activeAccount?.supabaseUserId || localStorage.getItem("nexoraSupabaseUserId")) !== userId) return;
            const updated = { ...activeAccount, name: data.name || activeAccount.name, avatar: data.avatar_url || "" };
            activeAccount = updated;
            localStorage.setItem("nexoraActiveAccount", JSON.stringify(updated));
            setAvatar($("#composerAvatar"), updated);
            setAvatar($("#headerAvatar"), updated);
            setAvatar($("#profileAvatar"), updated);
            setAvatar($("#sidebarAvatar"), updated);
        } catch (error) { console.warn("Composer avatar refresh:", error); }
    }
    function applyAccount(account) {
        activeAccount = account;
        localStorage.setItem("nexoraActiveAccount", JSON.stringify(account));
        const realtimeUserId = account.supabaseUserId || localStorage.getItem("nexoraSupabaseUserId");
        if (realtimeUserId) nxStartRealtime(realtimeUserId);
        setTimeout(nxHandlePushNavigation, 500);
        authGate.hidden = true;
        nxRememberAccount(account);
        nxArmMobileBack();
        const handle = `@${account.username}`;
        $("#sidebarName").textContent = account.name;
        $("#sidebarHandle").textContent = handle;
        setAvatar($("#sidebarAvatar"), account);
        setAvatar($("#headerAvatar"), account);
        setAvatar($("#profileAvatar"), account);
        setAvatar($("#composerAvatar"), account);
        nxRefreshComposerAvatar();
        $("#profileName").textContent = account.name;
        $("#profileBio").textContent = `${handle}${account.bio?.trim() ? " · " + account.bio.trim() : ""}`;
        renderPosts();
        // Lent yüklənməsi profilin ilkin yaradılmasından asılı deyil.
        refreshPosts().catch(error => console.warn("Posts refresh:", error));
        ensureSupabaseProfile(account).catch(error => {
            console.warn("Supabase profile check:", error);
            // Mövcud sessiyanı pozma; müvəqqəti profil sorğusu xətasını giriş xətası sayma.
        });
        renderContacts();
        renderFollowUsers();
        renderPredictions();
        renderNotifications();
        loadRemoteNotifications();
        renderStories();
        refreshPastPredictionResults();
        $$(".auth-tab").forEach(tab => tab.classList.toggle("active", tab.dataset.authMode === "login"));
    }
    
    window.nexoraApplyAccount =
        applyAccount;
    if(activeAccount) nxArmMobileBack();

    $$(".auth-tab").forEach(tab => tab.addEventListener("click", () => setAuthMode(tab.dataset.authMode)));
   
    const logoutDialog = $("#logoutConfirm");
    const logoutTrigger = $("#logoutButton");
    const logoutCancel = $("#logoutConfirm [data-logout-cancel]");
    const logoutYes = $("#logoutConfirm [data-logout-confirm]");
    let logoutInProgress = false;
    logoutTrigger?.addEventListener("click", () => {
        if (logoutDialog) { logoutDialog.hidden = false;  }
    });
    logoutCancel?.addEventListener("click", () => { if (logoutDialog) logoutDialog.hidden = true; });
    logoutDialog?.addEventListener("click", event => {
        if (event.target === logoutDialog && !logoutInProgress) logoutDialog.hidden = true;
    });
    logoutDialog?.addEventListener("keydown", event => { if (event.key === "Escape" && !logoutInProgress) { event.preventDefault(); logoutDialog.hidden = true; } });
    logoutYes?.addEventListener("click", async () => {
        if (logoutInProgress) return;
        logoutInProgress = true;
        logoutYes.disabled = true;
        logoutYes.textContent = "Çıxış edilir...";
        try {
            const sb = window.nexoraSupabase;
            if (sb) {
                const { error } = await sb.auth.signOut();
                if (error) throw error;
            }
            nxRemoveCachedSession(activeAccount?.supabaseUserId);
            // Explicit logout invalidates only the selected account's remembered slot.
            try {
                const slots = JSON.parse(localStorage.getItem("nexoraAccountSlotsV2") || "{}") || {};
                delete slots[activeAccount?.supabaseUserId];
                localStorage.setItem("nexoraAccountSlotsV2", JSON.stringify(slots));
            } catch {}

            localStorage.removeItem("nexoraActiveAccount");
            localStorage.removeItem("nexoraSupabaseUserId");
            activeAccount = null;
            selectedChat = null;
            resetChat();
            if (logoutDialog) logoutDialog.hidden = true;
            const settings = $("#settingsPanel");
            if (settings?.open) settings.close();
            authGate.hidden = false;
            setAuthMode("login");
            authForm.reset();
            history.replaceState(null, "", "#login");
        } catch (error) {
            console.error("Logout error:", error);
            showToast("Çıxış alınmadı. Yenidən cəhd et.");
        } finally {
            logoutInProgress = false;
            logoutYes.disabled = false;
            logoutYes.textContent = "Bəli, çıxış et";
        }
    });
    // Mobil geri düyməsi: tətbiqdən çıxmaq əvəzinə əvvəlki NEXORA ekranına qayıt.
    // Eyni origin daxilində bir qoruyucu tarixçə addımı saxlanılır.
    function nxArmMobileBack(){
        if(!activeAccount || history.state?.nxBackGuard)return;
        history.replaceState({...history.state,nxBackBase:true},"",location.href);
        history.pushState({nxBackGuard:true},"",location.href);
    }
    window.addEventListener("popstate",event=>{
        if(!activeAccount || history.state?.nxBackGuard)return;
        const dialog=document.getElementById("settingsPanel");
        const share=document.querySelector(".nx-share-overlay:not([hidden])");
        const picker=document.getElementById("chatPicker");
        const story=document.querySelector(".nexora-story-viewer");
        const postOpen=Boolean(nxPostViewPrev);
        const profileOpen=typeof nxProfilePanel!=="undefined" && !nxProfilePanel.hidden;
        const notificationOpen=Boolean(nxNotificationReturn);
        const active=document.querySelector(".page.active");
        // Mövcud modal/səhifə geri davranışını qoruyuruq.
        event.stopImmediatePropagation();
        if(share){closeNexoraShare();}
        else if(story){closeStoryViewer();}
        else if(dialog?.open){if(dialog.querySelector('.settings-view:not([hidden])')?.dataset.view!=="menu")openSettingsView("menu");else dialog.close();}
        else if(picker && !picker.hidden){picker.hidden=true;}
        else if(active?.id==="messages" && document.getElementById("chatLayout")?.classList.contains("in-chat")){document.getElementById("chatBack")?.click();}
        else if(active?.id==="nxGroupsRoot" && active.querySelector(".nx-groups-layout.in-group")){document.getElementById("nxGroupThreadBack")?.click();}
        else if(active?.id==="nxGroupsRoot"){document.getElementById("nxGroupsBack")?.click();}
        else if(postOpen){nxClosePostView();}
        else if(notificationOpen){nxCloseNotifications(true);}
        else if(profileOpen){nxCloseProfile();}
        else if(active?.id && active.id!=="feed"){showPage("feed");}
        else {location.reload();return;}
        history.pushState({nxBackGuard:true},"",location.href);
    },true);
    document.addEventListener("click",event=>{
        if(event.target.closest('[data-page]') && activeAccount)queueMicrotask(nxArmMobileBack);
    });
    const pages = $$(".page");
    let nxNotificationReturn = null;
    let nxNavigationSequence = 0;
    function showPage(id) {
        document.dispatchEvent(new CustomEvent("nexora:page-change", {detail:{page:id}}));
        const page = document.getElementById(id);
        if (!page) return;
        if (id !== "notifications" && nxNotificationReturn) {
            nxNotificationReturn = null;
            if (typeof nxProfilePanel !== "undefined") nxProfilePanel.hidden = true;
        }
        // Group chat is injected after the original page list is captured.
        // Explicitly close it before activating any other page.
        const groupView = document.getElementById("nxGroupsRoot");
        if (groupView && id !== "groups") {
            groupView.classList.remove("active");
            groupView.hidden = true;
            groupView.style.setProperty("display", "none", "important");
        }
        document.querySelectorAll(".page.active").forEach(item => {
            if (item !== page) item.classList.remove("active");
        });
        pages.forEach(item => item.classList.toggle("active", item === page));
        $$(".nav-link").forEach(link => link.classList.toggle("active", link.dataset.page === id));
        // Make the new page visible before potentially expensive data rendering.
        window.scrollTo({ top: 0, behavior: "instant" });
        const navigationId = ++nxNavigationSequence;
        requestAnimationFrame(() => setTimeout(() => {
            if (navigationId !== nxNavigationSequence || !page.classList.contains("active")) return;
            if (id === "profile") { renderMyPosts(); renderFollowUsers(); }
            if (id === "users") renderAllUsers();
            if (id === "notifications") {
                loadRemoteNotifications(true);
                const ns = getNotifications().map(item => ({...item, read:true}));
                localStorage.setItem(`nexoraNotifications:${activeAccount?.username}`, JSON.stringify(ns));
                renderNotifications();
            }
            if (id === "messages") renderContacts();
        }, 0));
    }
    // Yeni paylaşım ayrıca səhifədə yaradılır; ana lentdə composer yoxdur.
    $("#openCreatePost")?.addEventListener("click", () => {
        showPage("createPostPage");
        history.replaceState(null, "", "#create");
        
    });
    $("#cancelCreatePost")?.addEventListener("click", () => {
        showPage("feed");
        history.replaceState(null, "", "#feed");
    });
    $$('[data-page]').forEach(link => link.addEventListener("click", event => {
        event.preventDefault();
        showPage(link.dataset.page);
        history.replaceState(null, "", `#${link.dataset.page}`);
    }));
    const postsList = $("#postsList");
    const myPosts = $("#myPosts");
    function buildPost(postData) {
        const post = document.createElement("article");
        post.className = "post-card";
        post.dataset.likes = String(postData.likes || 0);
        post.dataset.order = String(postData.created || 0);
        post.dataset.postId = postData.id || "";
        const head = document.createElement("div");
        head.className = "post-head";
        const avatar = document.createElement("div");
        avatar.className = "avatar";
        const postAuthor = accountFor(postData.username);
        setAvatar(avatar, { name: postData.name || postAuthor?.name, avatar: postData.avatar || postAuthor?.avatar });
        const author = document.createElement("div");
        author.className = "post-author";
        const name = document.createElement("strong");
        name.textContent = postData.name || postAuthor?.name || "İstifadəçi";
        const handle = document.createElement("small");
        handle.textContent = `@${postData.username} · ${new Date(postData.created).toLocaleString("az-AZ", { dateStyle: "short", timeStyle: "short" })}`;
        author.append(name, handle);
        head.append(avatar, author);
        if (postData.userId && !postData.isOwn) {
            const follow = document.createElement("button");
            follow.type = "button";
            follow.className = `post-follow-button follow-toggle${postData.isFollowing ? " following" : ""}${postData.followPending ? " pending" : ""}`;
            follow.dataset.id = postData.userId;
            follow.dataset.username = postData.username || "";
            follow.textContent = postData.isFollowing ? "İzləyirsən" : postData.followPending ? "İstək göndərildi" : "İzlə";
            follow.disabled = false;
            head.append(follow);
        }
        post.append(head);
        if (postData.text) {
            const copy = document.createElement("p");
            copy.className = "post-copy";
            copy.textContent = postData.text;
            post.append(copy);
        }
        const media = mediaElement(postData.media);
        if (media) {
            media.addEventListener("contextmenu", event => event.preventDefault());
            media.draggable = false;
            if(media.tagName==="VIDEO"){
                media.muted=true;media.defaultMuted=true;media.loop=true;
                media.autoplay=true;media.playsInline=true;
                media.setAttribute("webkit-playsinline","");
                media.setAttribute("controlslist","nodownload noplaybackrate nofullscreen");
                media.setAttribute("disablepictureinpicture","");
                media.setAttribute("disableremoteplayback","");
                media.preload="metadata";
                const frame=document.createElement("div");
                frame.className="nx-post-video-frame";
                const surface=document.createElement("div");
                surface.className="nx-post-video-hit";
                surface.setAttribute("role","button");
                surface.setAttribute("tabindex","0");
                surface.setAttribute("aria-label","Videonu Reels-də aç");
                let holdTimer=null,holding=false,pausedByHold=false,moved=false,x0=0,y0=0;
                const stopHold=()=>{
                    if(holdTimer!==null)clearTimeout(holdTimer);
                    holdTimer=null;
                    delete media.dataset.nxHeld;
                    if(pausedByHold){pausedByHold=false;if(media.isConnected)media.play().catch(()=>{});}
                };
                surface.addEventListener("pointerdown",event=>{
                    if(event.button!==0)return;
                    holding=false;pausedByHold=false;moved=false;x0=event.clientX;y0=event.clientY;
                    holdTimer=setTimeout(()=>{
                        holding=true;media.dataset.nxHeld="true";
                        if(!media.paused){media.pause();pausedByHold=true;}
                    },240);
                },{passive:true});
                surface.addEventListener("pointermove",event=>{
                    if(Math.abs(event.clientX-x0)>12||Math.abs(event.clientY-y0)>12){moved=true;stopHold();}
                },{passive:true});
                surface.addEventListener("pointerup",stopHold,{passive:true});
                surface.addEventListener("pointercancel",stopHold,{passive:true});
                surface.addEventListener("contextmenu",event=>event.preventDefault());
                surface.addEventListener("dragstart",event=>event.preventDefault());
                // Delay single-tap navigation so a double tap can like the post in place.
                let pendingOpen=null,lastTapAt=0,lastTapX=0,lastTapY=0;
                const cancelOpen=()=>{if(pendingOpen!==null){clearTimeout(pendingOpen);pendingOpen=null;}};
                const openReel=()=>{
                    if(postData.id&&surface.isConnected)window.nexoraOpenReel?.(String(postData.id));
                };
                const likeOnDoubleTap=()=>{
                    const like=post.querySelector(".like-button");
                    if(like&&!like.disabled&&!like.classList.contains("liked"))like.click();
                    const flash=document.createElement("span");
                    flash.className="nx-post-double-heart";
                    flash.textContent="♥";
                    post.append(flash);
                    setTimeout(()=>flash.remove(),700);
                };
                surface.addEventListener("pointermove",event=>{
                    if(Math.abs(event.clientX-x0)>12||Math.abs(event.clientY-y0)>12)cancelOpen();
                },{passive:true});
                surface.addEventListener("pointercancel",cancelOpen,{passive:true});
                surface.addEventListener("click",event=>{
                    event.stopPropagation();
                    if(holding||moved){holding=false;moved=false;cancelOpen();return;}
                    const now=Date.now();
                    const closeEnough=Math.abs(event.clientX-lastTapX)<35&&Math.abs(event.clientY-lastTapY)<35;
                    if(pendingOpen!==null&&now-lastTapAt<360&&closeEnough){
                        cancelOpen();
                        lastTapAt=0;
                        likeOnDoubleTap();
                        return;
                    }
                    cancelOpen();
                    lastTapAt=now;lastTapX=event.clientX;lastTapY=event.clientY;
                    pendingOpen=setTimeout(()=>{pendingOpen=null;openReel();},365);
                });
                surface.addEventListener("keydown",event=>{
                    if(event.key==="Enter"||event.key===" "){
                        event.preventDefault();cancelOpen();openReel();
                    }
                });
                const soundButton=document.createElement("button");
                soundButton.type="button";
                soundButton.className="nx-post-sound-toggle";
                soundButton.setAttribute("aria-label","Videonun səsini aç");
                soundButton.setAttribute("aria-pressed","false");
                const offIcon='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9h4l5-4v14l-5-4H4V9Z"/><path d="m17 9 5 6m0-6-5 6"/></svg>';
                const onIcon='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9h4l5-4v14l-5-4H4V9Z"/><path d="M16 9a4 4 0 0 1 0 6m3-9a8 8 0 0 1 0 12"/></svg>';
                const updateSoundButton=()=>{
                    const enabled=media.dataset.nxSoundEnabled==="true"&&!media.muted;
                    soundButton.innerHTML=enabled?onIcon:offIcon;
                    soundButton.setAttribute("aria-pressed",String(enabled));
                    soundButton.setAttribute("aria-label",enabled?"Videonun səsini bağla":"Videonun səsini aç");
                    soundButton.title=enabled?"Səsi bağla":"Səsi aç";
                };
                media.dataset.nxSoundEnabled="false";
                media.muted=true;media.defaultMuted=true;
                updateSoundButton();
                soundButton.addEventListener("click",event=>{
                    event.preventDefault();event.stopPropagation();
                    cancelOpen();
                    const enabled=media.dataset.nxSoundEnabled==="true";
                    media.dataset.nxSoundEnabled=String(!enabled);
                    media.muted=enabled;media.defaultMuted=enabled;
                    if(!enabled)media.volume=1;
                    updateSoundButton();
                    if(!enabled){
                        media.play().catch(error=>{
                            console.warn("Post sound playback:",error);
                            media.dataset.nxSoundEnabled="false";
                            media.muted=true;updateSoundButton();
                        });
                    }
                });
                media.addEventListener("volumechange",updateSoundButton);
                frame.append(media,surface,soundButton);
                post.append(frame);
            }else post.append(media);
        }
        const actions = document.createElement("div");
        actions.className = "post-actions";
        actions.innerHTML = '<button class="like-button" type="button" aria-label="Paylaşımı bəyən"><span class="heart-glyph"><svg class="nx-post-action-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0l-1 1-1-1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z"/></svg></span><span class="like-count"></span></button><button class="comment-toggle" type="button"><svg class="nx-post-action-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.5 11.6a8.5 8.5 0 0 1-8.5 8.4 9 9 0 0 1-3.8-.8L3 21l1.7-5.1A8.5 8.5 0 1 1 20.5 11.6Z"/><path d="M8 11.5h8M8 15h5"/></svg><span>Şərhlər</span></button><button class="share-button" type="button"><svg class="nx-post-action-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m20 4-9 9"/><path d="m20 4-5.3 16-4.2-6.5L4 9.4 20 4Z"/></svg><span>Paylaş</span></button>';
        if (postData.isOwn) {
            const moreWrap = document.createElement("div");
            moreWrap.className = "post-more-wrap";
            moreWrap.innerHTML = '<button class="post-more-button" type="button" aria-label="Paylaşım seçimləri" aria-haspopup="menu" aria-expanded="false">⋯</button><div class="post-more-menu" role="menu" hidden><button class="post-delete-button" type="button" role="menuitem">Sil</button></div>';
            actions.append(moreWrap);
        }
        const likeButton = $(".like-button", actions);
        $(".like-count", likeButton).textContent = String(postData.likes || 0);
        if (postData.isLikedByMe || postData.likedBy?.includes(activeAccount?.username)) likeButton.classList.add("liked");
        post.append(actions);
        const comments = document.createElement("div");
        comments.className = "comments";
        comments.innerHTML = '<button type="button" class="comments-backdrop" aria-label="Şərhləri bağla"></button><section class="comments-sheet" role="dialog" aria-modal="true" aria-label="Paylaşım şərhləri"><div class="comments-sheet-handle" aria-hidden="true"></div><header class="comments-sheet-header"><div class="nx-comments-heading"><small>NEXORA · İCMA</small><strong>Şərhlər</strong></div><button type="button" class="comments-sheet-close" aria-label="Bağla"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg></button></header><div class="comments-list"></div><form class="comment-form"><input type="text" aria-label="Şərh yaz" placeholder="Fikrini paylaş..." maxlength="200"><button type="submit" aria-label="Şərhi göndər"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round" stroke-linecap="round"><path d="m4 11 16-7-5.2 16-3.5-6-7.3-3Z"/><path d="m11.3 14 8.7-10"/></svg><span>Göndər</span></button></form></section>';
        const savedComments = Array.isArray(postData.comments) ? postData.comments : [];
        const list = $(".comments-list", comments);
        const nodes = new Map(savedComments.map(comment => [String(comment.id), makeCommentItem(comment)]));
        savedComments.forEach(comment => {
            const node = nodes.get(String(comment.id));
            const parent = comment.parentId ? nodes.get(String(comment.parentId)) : null;
            (parent && parent !== node ? parent : list).append(node);
        });
        post.append(comments);
        return post;
    }
    // Instagram-style double tap: like only, never unlike on second gesture.
    // Click delegation also supports newly rendered posts in other profiles.
    let nxPostLastTap = {id:"",at:0};
    document.addEventListener("click",event=>{
        const card=event.target.closest(".post-card");
        if(!card || event.target.closest("button,a,input,textarea,form,.comments,.post-actions"))return;
        const media=event.target.closest("img,video,.post-copy,.post-media");
        if(!media)return;
        const now=Date.now(),id=card.dataset.postId;
        if(id && nxPostLastTap.id===id && now-nxPostLastTap.at<340){
            nxPostLastTap={id:"",at:0};
            const like=card.querySelector(".like-button");
            if(like && !like.disabled && !like.classList.contains("liked")){
                like.click();
            }
            const flash=document.createElement("span");
            flash.className="nx-post-double-heart";
            flash.textContent="♥";
            card.append(flash);
            setTimeout(()=>flash.remove(),700);
        }else nxPostLastTap={id,at:now};
    });
    // Şərhin bəyənmə düyməsi: ürək + say (yenilənəndən sonra da bazadan gəlir)
    function nxSetCommentLikeUI(button, liked, count) {
        button.classList.toggle("liked", liked);
        button.setAttribute("aria-pressed", String(liked));
        button.dataset.count = String(count);
        button.replaceChildren();
        const heart = document.createElement("span"); heart.className = "comment-like-heart"; heart.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.6l-1-1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z"/></svg>';
        const num = document.createElement("span"); num.className = "comment-like-count"; num.textContent = String(count);
        button.append(heart, num);
    }
    document.addEventListener("pointerdown", event => {if(event.target.closest(".nx-hold-delete"))return;document.querySelectorAll(".nx-hold-active").forEach(item=>{if(item.contains(event.target))return;item.classList.remove("nx-hold-active");item.querySelectorAll(".nx-hold-delete").forEach(button=>button.hidden=true);});},true);
    // Long-press on touch; right-click or hold on desktop.
    function nxHoldToReveal(element, action) {
        let timer=null, startX=0,startY=0,triggered=false;
        const clear=()=>{if(timer!==null)clearTimeout(timer);timer=null;};
        element.addEventListener("pointerdown",event=>{
            if(event.target.closest("button,input,a,video"))return;
            if(event.pointerType==="mouse"&&event.button!==0)return;
            startX=event.clientX;startY=event.clientY;triggered=false;
            clear();timer=setTimeout(()=>{triggered=true;action();},550);
        });
        element.addEventListener("pointermove",event=>{
            if(Math.abs(event.clientX-startX)>12||Math.abs(event.clientY-startY)>12)clear();
        });
        ["pointerup","pointercancel","pointerleave"].forEach(type=>element.addEventListener(type,clear));
        element.addEventListener("contextmenu",event=>{event.preventDefault();clear();action();});
    }
    function makeCommentItem(comment) {
        const item = document.createElement("div");
        item.className = `comment-item${comment.parentId ? " comment-reply" : ""}`;
        item.dataset.commentId = comment.id || "";
        const avatar = document.createElement("span");
        avatar.className = "nx-comment-avatar";
        avatar.setAttribute("aria-hidden","true");
        const avatarLabel = String(comment.name || comment.username || "İstifadəçi").trim().split(/\s+/).slice(0,2).map(part=>part[0]||"").join("").toLocaleUpperCase("az-AZ");
        const avatarUrl = String(comment.avatar || "").trim();
        if (avatarUrl.startsWith("https://")) {
            const photo = document.createElement("img");
            photo.src = avatarUrl;
            photo.alt = "";
            photo.loading = "lazy";
            photo.decoding = "async";
            photo.onerror = () => { photo.remove(); avatar.textContent = avatarLabel; };
            avatar.append(photo);
        } else avatar.textContent = avatarLabel;
        item.append(avatar);
        const line = document.createElement("p");
        const authorName = document.createElement("strong");
        authorName.textContent = `${comment.name || comment.username || "İstifadəçi"}: `;
        const commentText = document.createElement("span");
        commentText.textContent = comment.text || "";
        line.append(authorName, commentText);
        const controls = document.createElement("div"); controls.className = "comment-controls";
        const reply = document.createElement("button"); reply.type = "button"; reply.className = "comment-reply-button"; reply.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 10-5 4 5 4"/><path d="M4 14h10a6 6 0 0 0 6-6"/></svg><span>Cavabla</span>';
        const like = document.createElement("button"); like.type = "button"; like.className = "comment-like-button";
        like.setAttribute("aria-label", "Şərhi bəyən");
        nxSetCommentLikeUI(like, Boolean(comment.likedByMe), Number(comment.likes) || 0);
        controls.append(reply, like); item.append(line, controls);
        if (comment.id && comment.userId === (activeAccount?.supabaseUserId || localStorage.getItem("nexoraSupabaseUserId") || "")) {
            const del=document.createElement("button");
            del.type="button";del.className="nx-hold-delete";del.textContent="Sil";del.hidden=true;
            del.addEventListener("click",async event=>{
                event.stopPropagation();
                if(!await nexoraConfirm("Şərh silinsin?"))return;
                del.disabled=true;
                try {
                    const {data,error}=await window.nexoraSupabase.from("nexora_post_comments")
                        .delete().eq("id",comment.id).eq("user_id",comment.userId).select("id");
                    if(error)throw error;
                    if(!data?.length)throw Error("Şərhi silmək icazəsi yoxdur.");
                    item.remove();
                    const cachedPost=getPosts().find(post=>post.comments?.some(c=>c.id===comment.id));
                    if(cachedPost)cachedPost.comments=cachedPost.comments.filter(c=>c.id!==comment.id);
                    showToast("Şərh silindi.");
                } catch(error){showToast(error.message||"Şərh silinmədi.");del.disabled=false;}
            });
            controls.append(del);
            nxHoldToReveal(item,()=>{del.hidden=false;item.classList.add("nx-hold-active");});
        }
        return item;
    }
    // Bildirişdən gələn şərhi tapıb ekrana gətirir və vurğulayır
    function nxFocusComment(root, commentId) {
        if (!root || !commentId) return false;
        const el = [...root.querySelectorAll("[data-comment-id]")].find(node => node.dataset.commentId === String(commentId));
        if (!el) return false;
        el.scrollIntoView({ block: "center", behavior: "smooth" });
        el.classList.remove("nx-comment-focus");
        void el.offsetWidth;
        el.classList.add("nx-comment-focus");
        setTimeout(() => el.classList.remove("nx-comment-focus"), 4800);
        return true;
    }
    // ---- Paylaşımlar (Supabase) — hamı görür ----
    let postsCache = [];
    const nxExtraPostIds = new Set();   // bildirişdən açılan paylaşımlar keşdə qalsın
    function getPosts() { return postsCache; }
    document.addEventListener("nexora:render-liked-posts",async event => {
        const pane=document.getElementById("nxProfileLikes");
        if(!pane || pane.hidden)return;
        const ids=event.detail?.ids||[];
        ids.forEach(id=>nxExtraPostIds.add(id));
        try {
            await loadPosts();
            if(pane.hidden)return;
            pane.replaceChildren();
            ids.forEach(id=>{
                const post=getPosts().find(row=>String(row.id)===String(id));
                if(post)pane.append(buildPost(post));
            });
            if(!pane.children.length)pane.innerHTML='<div class="empty-state">Göndərilər əlçatan deyil.</div>';
        } catch(error){console.warn("Liked posts:",error);pane.textContent="Bəyənilən göndərilər yüklənmədi.";}
    });

    const nxUuid = () => (crypto.randomUUID ? crypto.randomUUID() : "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, c => { const r = Math.random() * 16 | 0; return (c === "x" ? r : (r & 3 | 8)).toString(16); }));
    async function loadPosts() {
        const sb = window.nexoraSupabase;
        if (!sb || !activeAccount) return;
        const { data: rows, error } = await sb.from("nexora_posts")
            .select("id, user_id, body, media_url, media_type, created_at")
            .order("created_at", { ascending: false })
            .limit(100);
        if (error) throw error;
        let posts = rows || [];
        // Bildirişdən açılan köhnə paylaşım son 100-ə düşməyibsə, ayrıca gətirilir
        const missingExtra = [...nxExtraPostIds].filter(id => !posts.some(post => String(post.id) === String(id)));
        if (missingExtra.length) {
            const { data: extraRows, error: extraError } = await sb.from("nexora_posts")
                .select("id, user_id, body, media_url, media_type, created_at").in("id", missingExtra);
            if (!extraError) posts = posts.concat(extraRows || []);
        }
        const ids = posts.map(post => post.id);
        let likes = [], comments = [];
        if (ids.length) {
            const [likeRes, commentRes] = await Promise.all([
                sb.from("nexora_post_likes").select("post_id, user_id").in("post_id", ids),
                sb.from("nexora_post_comments").select("id, post_id, user_id, body, parent_comment_id, created_at").in("post_id", ids).order("created_at", { ascending: true })
            ]);
            if (likeRes.error) throw likeRes.error;
            if (commentRes.error) throw commentRes.error;
            likes = likeRes.data || [];
            comments = commentRes.data || [];
        }
        // Şərh bəyənmələri (səhifə yenilənəndən sonra da qalsın). URL uzun olmasın deyə hissə-hissə sorğulanır.
        const commentLikeMap = new Map();
        if (comments.length) {
            const commentIds = comments.map(comment => comment.id);
            const chunks = [];
            for (let i = 0; i < commentIds.length; i += 60) chunks.push(commentIds.slice(i, i + 60));
            const likeResults = await Promise.all(chunks.map(chunk => sb.from("nexora_comment_likes").select("comment_id, user_id").in("comment_id", chunk)));
            likeResults.forEach(result => {
                if (result.error) { console.warn("Comment likes load:", result.error); return; }
                (result.data || []).forEach(row => {
                    if (!commentLikeMap.has(row.comment_id)) commentLikeMap.set(row.comment_id, []);
                    commentLikeMap.get(row.comment_id).push(row.user_id);
                });
            });
        }
        const userIds = [...new Set([...posts.map(post => post.user_id), ...comments.map(comment => comment.user_id), ...likes.map(like => like.user_id)])];
        const profiles = new Map();
        if (userIds.length) {
            const { data: profileRows, error: profileError } = await sb.from("nexora_profiles")
                .select("id, username, name, avatar_url, is_private").in("id", userIds);
            if (profileError) throw profileError;
            (profileRows || []).forEach(profile => profiles.set(profile.id, profile));
        }
        const { data: authData } = await sb.auth.getUser();
        const currentUserId = authData.user?.id || "";
        const {data:myFollowRows, error:myFollowError} = await sb.from("nexora_follows").select("following_id").eq("follower_id", currentUserId);
        if (myFollowError) throw myFollowError;
        const followedIds = new Set((myFollowRows || []).map(row => row.following_id));
        let pendingIds = new Set();
        if (currentUserId && userIds.length) {
            const { data: pendingRows, error: pendingError } = await sb.from("nexora_follow_requests").select("target_id").eq("requester_id", currentUserId).in("target_id", [...new Set(posts.map(post => post.user_id))]);
            if (pendingError && pendingError.code !== "42P01") throw pendingError;
            pendingIds = new Set((pendingRows || []).map(row => row.target_id));
        }
        const visiblePrivateIds = new Set([...followedIds, currentUserId]);
        postsCache = posts.filter(post => { const author = profiles.get(post.user_id) || {}; return !nxIsBlocked(post.user_id) && (!author.is_private || visiblePrivateIds.has(post.user_id)); }).map(post => {
            const author = profiles.get(post.user_id) || {};
            const postLikes = likes.filter(like => like.post_id === post.id);
            return {
                id: post.id,
                userId: post.user_id,
                isOwn: post.user_id === currentUserId,
                isFollowing: followedIds.has(post.user_id),
                followPending: pendingIds.has(post.user_id),
                name: author.name || author.username || "İstifadəçi",
                username: author.username || "",
                avatar: author.avatar_url && author.avatar_url.startsWith("https://") ? author.avatar_url : "",
                text: post.body || "",
                media: post.media_url || "",
                likes: postLikes.length,
                likedBy: postLikes.map(like => profiles.get(like.user_id)?.username).filter(Boolean),
                isLikedByMe: postLikes.some(like => like.user_id === currentUserId),
                comments: comments.filter(comment => comment.post_id === post.id).map(comment => {
                    const commenter = profiles.get(comment.user_id) || {};
                    const likedUsers = commentLikeMap.get(comment.id) || [];
                    return { id:comment.id, parentId:comment.parent_comment_id, userId: comment.user_id, username: commenter.username || "", name: commenter.name || commenter.username || "İstifadəçi", avatar: commenter.avatar_url || "", text: comment.body, created: new Date(comment.created_at).getTime(), likes: likedUsers.length, likedByMe: Boolean(currentUserId) && likedUsers.includes(currentUserId) };
                }),
                created: new Date(post.created_at).getTime()
            };
        });
    }
    document.addEventListener("nexora:reel-stats-changed", () => {
        if (activeAccount) refreshPosts().catch(error => console.warn("Reels shared stats:", error));
    });
    async function refreshPosts() {
        try { await loadPosts(); }
        catch (error) { console.error("Posts load:", error); showToast("Paylaşımları yükləmək mümkün olmadı."); }
        renderPosts();
    }
    setInterval(() => {
        if (activeAccount && !document.hidden) loadRemoteNotifications(false, true);
    }, 7000);
    setInterval(() => {
        if (!activeAccount || document.hidden) return;
        if (document.activeElement?.closest?.("#postsList")) return;
        if ($$("#postsList .comment-form input").some(input => input.value)) return;
        loadPosts().then(renderPosts).catch(error => console.error("Posts poll:", error));
    }, 45000);
    document.addEventListener("visibilitychange", () => { if (!document.hidden && activeAccount) { refreshPosts(); nxRefreshComposerAvatar(); } });
    function renderPosts() {
        if (!activeAccount) return;
        const allPosts = getPosts();
        const currentId = activeAccount.supabaseUserId || localStorage.getItem("nexoraSupabaseUserId");
        const posts = allPosts.filter(post => post.userId !== currentId && !nxIsBlocked(post.userId)).sort((a, b) => b.created - a.created);
        postsList.replaceChildren(...posts.map(buildPost));
        if (!posts.length) postsList.innerHTML = '<div class="empty-state">Başqa istifadəçilər paylaşım etdikcə onlar burada görünəcək.</div>';
        if ($("#postCount")) $("#postCount").textContent = String(allPosts.filter(post => post.userId === currentId).length);
        renderMyPosts();
    }
    function renderMyPosts() {
        if (!activeAccount || !myPosts) return;
        const currentId = activeAccount.supabaseUserId || localStorage.getItem("nexoraSupabaseUserId");
        const posts = getPosts().filter(post => post.userId === currentId).sort((a, b) => b.created - a.created);
        myPosts.replaceChildren(...posts.map(buildPost));
        if (!posts.length) myPosts.innerHTML = '<div class="empty-state">Hələ paylaşım etməmisən.</div>';
    }
    if (["feed", "games", "predictions", "messages", "profile", "users", "notifications"].includes(location.hash.slice(1))) showPage(location.hash.slice(1));

    const fixtureDate = $("#fixtureDate");
    const fixtureDateHeading = $("#fixtureDateHeading");
    const localDateValue = date => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
    let fixtureRequestId = 0;
    let fixtureLoadInProgress = false;
    let fixturesById = new Map();
    const predictionLabels = { home: "1 · Ev sahibi qələbəsi", draw: "X · Heç-heçə", away: "2 · Qonaq qələbəsi" };
    const getPredictions = () => activeAccount ? readStored(`nexoraBets:${activeAccount.username}`, []) : [];
    const getNotifications = () => activeAccount ? readStored(`nexoraNotifications:${activeAccount.username}`, []) : [];
    async function handleFollowRequestNotification(item, accept) {
        try {
            const sb = window.nexoraSupabase;
            const { data: { user } } = await sb.auth.getUser();
            if (!user || !item.actorId) throw new Error("İstifadəçi tapılmadı.");
            const { data: request, error: requestError } = await sb.from("nexora_follow_requests")
                .select("id, requester_id, target_id")
                .eq("requester_id", item.actorId).eq("target_id", user.id).maybeSingle();
            if (requestError) throw requestError;
            if (!request) {
                showToast("Bu izləmə istəyi artıq mövcud deyil.");
            } else if (accept) {
                const { error } = await sb.rpc("nexora_accept_follow_request", { p_request_id: request.id });
                if (error) throw error;
                await sb.from("nexora_follow_requests").delete().eq("id", request.id);
                await sb.from("nexora_notifications").insert({ recipient_id: request.requester_id, actor_id: user.id, kind: "follow", message: `@${activeAccount.username} izləmə istəyini qəbul etdi.` });
                showToast("İzləmə istəyi qəbul edildi.");
            } else {
                const { error } = await sb.from("nexora_follow_requests").delete().eq("id", request.id);
                if (error) throw error;
                showToast("İzləmə istəyi ləğv edildi.");
            }
            if (item.id) await sb.from("nexora_notifications").update({ read_at: new Date().toISOString() }).eq("id", item.id);
            const stored = getNotifications().map(n => n.id === item.id ? {...n, read:true, requestHandled:true} : n);
            localStorage.setItem(`nexoraNotifications:${activeAccount.username}`, JSON.stringify(stored));
            renderNotifications();
            refreshFollowRequests();
        } catch (error) {
            console.error("Follow request action:", error);
            showToast(error.message || "Əməliyyat zamanı xəta baş verdi.");
        }
    }
    // ---- Bildirişə klik → uyğun səhifə ----
    const NX_UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    const NX_ID = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";
    function nxNotificationHasTarget(item) {
        return ["follow", "follow_request", "like", "comment", "reply", "story_like", "story_comment", "prediction"].includes(item.kind)
            || Boolean(item.entityId) || /^Proqnoz/.test(item.title || "");
    }
    async function nxResolveNotificationTarget(item) {
        const sb = window.nexoraSupabase;
        const kind = item.kind || "";
        if (kind === "message" && item.actorId) return { type: "direct_message", actorId: item.actorId };
        if (kind === "group_message") {
            const groupId = String(item.entityId || "").replace(/^group:/, "").split("|")[0];
            if (NX_UUID_RE.test(groupId)) return { type: "group_message", groupId };
        }
        if (kind === "prediction" || (!kind && /^Proqnoz/.test(item.title || ""))) return { type: "page", page: "predictions" };
        if ((kind === "follow" || kind === "follow_request") && item.actorId) return { type: "profile", actorId: item.actorId };
        const raw = String(item.entityId || (NX_UUID_RE.test(String(item.id)) ? "" : item.id) || "");
        const parts = {};
        raw.split("|").forEach(part => { const i = part.indexOf(":"); if (i > 0) parts[part.slice(0, i)] = part.slice(i + 1); });
        if (parts.poll && NX_UUID_RE.test(parts.poll)) return { type: "poll", pollId: parts.poll };
        if (parts.story && NX_UUID_RE.test(parts.story)) {
            return { type: "story", storyId: parts.story, commentId: parts.comment || null, openComments: kind !== "story_like" };
        }
        if (parts.post && NX_UUID_RE.test(parts.post)) {
            return { type: "post", postId: parts.post, commentId: parts.comment || null, openComments: kind !== "like" || Boolean(parts.comment), actorId: item.actorId, kind };
        }
        // Köhnə formatda yazılmış bildirişlər (entity_id strukturlu deyil)
        let m = raw.match(new RegExp(`^post-(?:like|comment):(${NX_ID})`, "i"));
        if (m) return { type: "post", postId: m[1], commentId: null, openComments: kind !== "like", actorId: item.actorId, kind };
        m = raw.match(new RegExp(`^comment-reply:(${NX_ID})`, "i"));
        if (m && sb) {
            const { data } = await sb.from("nexora_post_comments").select("post_id").eq("id", m[1]).maybeSingle();
            if (data?.post_id) return { type: "post", postId: data.post_id, commentId: null, openComments: true, actorId: item.actorId, parentId: m[1], kind };
        }
        if (NX_UUID_RE.test(raw)) {
            if (kind === "story_like" || kind === "story_comment" || kind === "reply") return { type: "story", storyId: raw, commentId: null, openComments: kind !== "story_like" };
            if (kind === "like" && sb) {   // köhnə "şərhini bəyəndi" bildirişi: entity_id = şərhin ID-si
                const { data } = await sb.from("nexora_post_comments").select("post_id").eq("id", raw).maybeSingle();
                if (data?.post_id) return { type: "post", postId: data.post_id, commentId: raw, openComments: true, actorId: item.actorId, kind };
            }
        }
        return null;
    }
    let nxNotificationNavBusy = false;
    async function nxOpenNotificationTarget(item) {
        if (nxNotificationNavBusy) return;
        nxNotificationNavBusy = true;
        try {
            const target = await nxResolveNotificationTarget(item);
            if (!target) { showToast("Bu bildiriş üçün açılacaq səhifə tapılmadı."); return; }
            if (target.type === "page") {
                nxNotificationReturn = null;
                showPage(target.page);
                history.replaceState(null, "", `#${target.page}`);
            } else if (target.type === "poll") {
                nxNotificationReturn = null;
                showPage("predictions");
                history.replaceState(null, "", "#predictions");
                document.dispatchEvent(new CustomEvent("nexora:open-poll", { detail: { id: target.pollId } }));
            } else if (target.type === "direct_message") {
                showPage("messages");
                history.replaceState(null, "", "#messages");
                document.dispatchEvent(new CustomEvent("nexora:open-direct-chat", { detail: { userId: target.actorId } }));
            } else if (target.type === "group_message") {
                document.dispatchEvent(new CustomEvent("nexora:open-group-chat", { detail: { groupId: target.groupId } }));
            } else if (target.type === "profile") {
                const username = await nxUsernameById(target.actorId);
                if (!username) { showToast("İstifadəçi tapılmadı."); return; }
                await nxOpenProfile(username);
            } else if (target.type === "story") {
                await nxOpenStoryById(target.storyId, target.commentId, target.openComments);
            } else if (target.type === "post") {
                await nxOpenPostView(target);
            }
        } catch (error) {
            console.error("Notification open:", error);
            showToast("Bildirişi açmaq mümkün olmadı.");
        } finally {
            nxNotificationNavBusy = false;
        }
    }

    // Resolve Android system-notification clicks after auth is ready.
    let nxPendingPushBusy = false;
    async function nxHandlePushNavigation() {
        if (nxPendingPushBusy || !activeAccount) return;
        const match = location.hash.match(/^#push-notification=([0-9a-f-]{36})$/i);
        if (!match) return;
        const sb = window.nexoraSupabase;
        if (!sb) return;
        nxPendingPushBusy = true;
        try {
            const {data:{user}} = await sb.auth.getUser();
            if (!user) return;
            const {data:row,error} = await sb.from("nexora_notifications")
                .select("id,recipient_id,actor_id,kind,entity_id,message,created_at")
                .eq("id",match[1]).eq("recipient_id",user.id).maybeSingle();
            if (error || !row) return;
            history.replaceState(null,"",location.pathname+location.search);
            await nxOpenNotificationTarget({
                id:row.id,actorId:row.actor_id,kind:row.kind,
                entityId:row.entity_id||"",message:row.message||""
            });
        } catch (error) { console.warn("Push notification navigation:",error); }
        finally { nxPendingPushBusy = false; }
    }
    window.addEventListener("hashchange",nxHandlePushNavigation);
    window.addEventListener("focus",nxHandlePushNavigation);
    function renderNotifications() {
        const list = $("#notificationList");
        const fullList = $("#fullNotificationList");
        if (!list) return;
        const notifications = getNotifications().filter(item => !nxIsBlocked(item.actorId || item.actor_id || item.userId || item.sender_id)).sort((a, b) => b.created - a.created);
        const unread = notifications.filter(item => !item.read).length;
        const badge = $("#notificationBadge");
        badge.hidden = unread === 0;
        badge.textContent = unread > 9 ? "9+" : String(unread);
        list.replaceChildren();
        if (fullList) fullList.replaceChildren();
        if (!notifications.length) {
            list.innerHTML = '<p class="empty-state">Hələ bildiriş yoxdur.</p>';
            if (fullList) fullList.innerHTML = '<p class="empty-state">Hələ bildiriş yoxdur.</p>';
            return;
        }
        const makeCard = item => {
            const card = document.createElement("article");
            card.className = `notification-item${item.read ? "" : " unread"}`;
            const title = document.createElement("strong");
            title.textContent = item.title;
            const text = document.createElement("p");
            text.textContent = item.message;
            const time = document.createElement("small");
            time.textContent = new Date(item.created).toLocaleString("az-AZ", { dateStyle: "short", timeStyle: "short" });
            card.append(title, text, time);
            if (nxNotificationHasTarget(item)) {
                card.classList.add("is-clickable");
                card.tabIndex = 0;
                card.setAttribute("role", "link");
                card.addEventListener("click", event => {
                    if (event.target.closest(".notification-actions")) return;   // Qəbul et / Ləğv et düymələri öz işini görür
                    nxOpenNotificationTarget(item);
                });
                card.addEventListener("keydown", event => {
                    if ((event.key === "Enter" || event.key === " ") && event.target === card) { event.preventDefault(); nxOpenNotificationTarget(item); }
                });
            }
            if (item.kind === "follow_request" && item.actorId && !item.requestHandled) {
                const actions = document.createElement("div");
                actions.className = "notification-actions";
                const accept = document.createElement("button");
                accept.type = "button"; accept.className = "primary-button"; accept.textContent = "Qəbul et";
                const reject = document.createElement("button");
                reject.type = "button"; reject.className = "outline-button"; reject.textContent = "Ləğv et";
                accept.addEventListener("click", () => handleFollowRequestNotification(item, true));
                reject.addEventListener("click", () => handleFollowRequestNotification(item, false));
                actions.append(accept, reject); card.append(actions);
            }
            return card;
        };
        notifications.forEach(item => {
            list.append(makeCard(item));
            if (fullList) fullList.append(makeCard(item));
        });
    }
    async function loadRemoteNotifications(markRead = false, notifyNew = false) {
        try {
            const sb = window.nexoraSupabase; const {data:{user}} = await sb.auth.getUser(); if (!user) return;
            const {data, error} = await sb.from("nexora_notifications").select("id, actor_id, message, kind, entity_id, created_at, read_at").eq("recipient_id", user.id).order("created_at", {ascending:false}).limit(100);
            if (error) throw error;
            if (markRead) await sb.from("nexora_notifications").update({read_at:new Date().toISOString()}).eq("recipient_id",user.id).is("read_at",null);
            const local = getNotifications().map(item => markRead ? {...item, read:true} : item);
            (data || []).forEach(row => {
                const remoteItem = {id:row.id,title:({follow:"Yeni izləyici",follow_request:"İzləmə istəyi",like:"Yeni bəyənmə",story_like:"Hekayə bəyənildi",comment:"Yeni şərh",story_comment:"Hekayəyə şərh",reply:"Şərhə cavab",poll_vote:"Anketə səs verildi",poll_comment:"Anketə şərh",poll_result:"Anketin nəticəsi"})[row.kind] || "Bildiriş",message:row.message,actorId:row.actor_id,kind:row.kind,entityId:row.entity_id||"",created:new Date(row.created_at).getTime(),read:markRead || Boolean(row.read_at)};
                const existingIndex = local.findIndex(item => item.id === row.id);
                if (existingIndex >= 0) local[existingIndex] = {...local[existingIndex], ...remoteItem, requestHandled:local[existingIndex].requestHandled};
                else { local.push(remoteItem); if (notifyNew && !row.read_at) { nxPlayNotificationSound(); showToast(remoteItem.title); } }
            });
            localStorage.setItem(`nexoraNotifications:${activeAccount.username}`, JSON.stringify(local.slice(-150)));
            renderNotifications();
        } catch (error) { console.warn("Notifications load:", error); }
    }
    function addPredictionNotification(prediction) {
        const notifications = getNotifications();
        const id = `${prediction.fixtureId}:${prediction.created}`;
        if (notifications.some(item => item.id === id)) return;
        const won = prediction.status === "won";
        notifications.push({
            id,
            kind: "prediction",
            title: won ? "Proqnoz uğurlu oldu" : "Proqnoz uğursuz oldu",
            message: `${prediction.home} – ${prediction.away} · Nəticə ${prediction.score} · Seçimin: ${predictionLabels[prediction.pick] || `${prediction.marketName}: ${prediction.marketValue}`}`,
            created: Date.now(),
            read: false
        });
        localStorage.setItem(`nexoraNotifications:${activeAccount.username}`, JSON.stringify(notifications));
        renderNotifications();
    }
    // Bildirişi alana yazır. `entity` hədəfi göstərir: "post:<id>", "post:<id>|comment:<id>", "story:<id>|comment:<id>"
    const nxUsernameCache = new Map();
    async function nxUsernameById(userId) {
        if (!userId) return "";
        if (nxUsernameCache.has(userId)) return nxUsernameCache.get(userId);
        const sb = window.nexoraSupabase;
        const { data } = await sb.from("nexora_profiles").select("username").eq("id", userId).maybeSingle();
        const username = data?.username || "";
        if (username) nxUsernameCache.set(userId, username);
        return username;
    }
    function addSocialNotification(username, title, message, id, entity) {
        if (!activeAccount || !username || username === activeAccount.username) return;
        const rowId = nxUuid();   // eyni ID həm bazada, həm yerli nüsxədə → təkrar bildiriş olmur
        const kind = title.includes("bəyənmə") ? "like" : title.includes("cavab") ? "reply" : "comment";
        const notifications = readStored(`nexoraNotifications:${username}`, []);
        if (notifications.some(item => item.id === id || item.id === rowId)) return;
        notifications.push({ id: rowId, title, message, kind, entityId: entity || id, created: Date.now(), read: false });
        localStorage.setItem(`nexoraNotifications:${username}`, JSON.stringify(notifications.slice(-150)));
        (async () => {
            try {
                const sb = window.nexoraSupabase; const { data: { user } } = await sb.auth.getUser(); if (!user) return;
                const { data: recipient } = await sb.from("nexora_profiles").select("id").eq("username", username).maybeSingle();
                if (recipient?.id) {
                    const { error } = await sb.from("nexora_notifications").insert({ id: rowId, recipient_id: recipient.id, actor_id: user.id, kind, entity_id: entity || id, message });
                    if (error) throw error;
                }
            } catch (error) { console.warn("Notification sync:", error); }
        })();
    }
    let predictionFilter = "all";
    function renderPredictions() {
        const container = $("#myPredictions");
        if (!container) return;
        const predictions = getPredictions().sort((a, b) => b.created - a.created);
        const visible = predictionFilter === "all" ? predictions : predictions.filter(item => (item.status || "pending") === predictionFilter);
        if (!visible.length) {
            container.innerHTML = `<div class="empty-state">${predictions.length ? "Bu bölmədə proqnoz yoxdur." : "Hələ proqnoz etməmisən. Oyun mərkəzindən pulsuz seçim et."}</div>`;
            return;
        }
        const list = document.createElement("div");
        list.className = "prediction-list";
        visible.forEach(prediction => {
            const item = document.createElement("article");
            item.className = "prediction-item";
            const details = document.createElement("div");
            const teams = document.createElement("strong");
            teams.textContent = `${prediction.home} – ${prediction.away}`;
            const pick = document.createElement("small");
            const selection = prediction.marketName
                ? `${prediction.marketName}: ${prediction.marketValue}${prediction.odd ? ` · Əmsal ${prediction.odd}` : ""}`
                : (predictionLabels[prediction.pick] || "Nəticə seçimi");
            pick.textContent = `${prediction.league} · ${selection}`;
            details.append(teams, pick);
            const result = document.createElement("span");
            result.className = `prediction-status ${prediction.status || "pending"}`;
            result.textContent = prediction.status === "won" ? `Uğurlu · ${prediction.score}`
                : prediction.status === "lost" ? `Uğursuz · ${prediction.score}` : "Gözlənilən";
            item.append(details, result);
            list.append(item);
        });
        container.replaceChildren(list);
    }
    $$(".prediction-tab").forEach(button => button.addEventListener("click", () => {
        predictionFilter = button.dataset.predictionFilter;
        $$(".prediction-tab").forEach(tab => tab.classList.toggle("active", tab === button));
        renderPredictions();
    }));
    function predictionGroup(league) {
        const name = league.name || "";
        const country = league.country || "";
        const normalized = `${name} ${country}`.toLocaleLowerCase("en");
        if (/uefa|fifa|world cup|european championship|euro championship/.test(normalized)) return 0;
        const topFive = [
            ["england", /premier league/], ["spain", /la liga/], ["germany", /bundesliga/],
            ["italy", /serie a/], ["france", /ligue 1/]
        ];
        const topIndex = topFive.findIndex(([nation, pattern]) => country.toLocaleLowerCase("en").includes(nation) && pattern.test(name.toLocaleLowerCase("en")));
        if (topIndex !== -1) return topIndex + 1;
        if (/azerbaijan|azərbaycan/.test(`${country} ${name}`.toLocaleLowerCase("en"))) return 6;
        return 7;
    }
    function resolvePrediction(prediction, home, away, events = []) {
        const market = `${prediction.marketName || ""} ${prediction.marketValue || ""}`.toLocaleLowerCase("en");
        if (/1st half|first half|half time|home team|away team|team total/.test(market)) return null;
        if (!prediction.marketName) {
            const result = home > away ? "home" : home < away ? "away" : "draw";
            return result === prediction.pick;
        }
        if (/both teams.*(score|to score)|both teams score/.test(market)) {
            const yes = home > 0 && away > 0;
            return /\bno\b/.test(prediction.marketValue.toLocaleLowerCase("en")) ? !yes : yes;
        }
        if (/over\/under|total goals|goals over|goals under/.test(market)) {
            const match = prediction.marketValue.match(/(over|under)\s*(\d+(?:\.\d+)?)/i);
            if (!match) return null;
            const line = Number(match[2]);
            return match[1].toLowerCase() === "over" ? home + away > line : home + away < line;
        }
        if (/match winner|1x2|full time result|winner/.test(market)) {
            const value = prediction.marketValue.toLocaleLowerCase("en");
            const result = home > away ? "home" : home < away ? "away" : "draw";
            const selected = /^(home|1)$/.test(value) ? "home" : /^(away|2)$/.test(value) ? "away" : /^(draw|x)$/.test(value) ? "draw" : null;
            return selected ? selected === result : null;
        }
        if (/scorer|to score|score a goal/.test(market)) {
            const value = prediction.marketValue.toLocaleLowerCase("en");
            const scorers = events.filter(item => /goal/i.test(item.type || "") && item.player?.name).map(item => item.player.name.toLocaleLowerCase("en"));
            if (!events.length && home + away > 0) return null;
            if (/no goalscorer|no goal scorer/.test(value)) return scorers.length === 0 && home + away === 0;
            const selectedName = prediction.marketValue.split(/\s*\(|\s*[-–]\s*/)[0].trim().toLocaleLowerCase("en");
            return scorers.length ? scorers.some(name => name === selectedName || name.includes(selectedName) || selectedName.includes(name)) : false;
        }
        return null;
    }
    async function settlePredictions(fixtures) {
        if (!activeAccount) return;
        const predictions = getPredictions();
        let changed = false;
        for (const match of fixtures) {
            const status = match.fixture.status.short;
            if (!["FT", "AET", "PEN"].includes(status) || match.goals.home == null || match.goals.away == null) continue;
            const pending = predictions.filter(item => String(item.fixtureId) === String(match.fixture.id) && (item.status || "pending") === "pending");
            const events = [];
            pending.forEach(prediction => {
                const outcome = resolvePrediction(prediction, match.goals.home, match.goals.away, events);
                if (outcome === null) return;
                prediction.status = outcome ? "won" : "lost";
                prediction.score = `${match.goals.home}–${match.goals.away}`;
                addPredictionNotification(prediction);
                changed = true;
            });
        }
        if (changed) {
            localStorage.setItem(`nexoraBets:${activeAccount.username}`, JSON.stringify(predictions));
            renderPredictions();
        }
    }
    function updateFixtureDate(value) {
        const selected = new Date(`${value}T12:00:00`);
        if (Number.isNaN(selected.getTime())) return;
        fixtureDate.value = localDateValue(selected);
        fixtureDateHeading.textContent = selected.toLocaleDateString("az-AZ", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
        $$(".fixture-day").forEach(button => {
            if (button.dataset.day === "live") {
                button.classList.remove("active");
                return;
            }
            const offset = button.dataset.day === "tomorrow" ? 1 : 0;
            const target = new Date();
            target.setDate(target.getDate() + offset);
            button.classList.toggle("active", localDateValue(target) === fixtureDate.value);
        });
        filterFixtures();
    }
    function filterFixtures() {
        const query = ($("#fixtureSearch")?.value || "").trim().toLocaleLowerCase("az");
        const league = $("#leagueFilter")?.value || "";
        $$(".game-card", $("#gamesList")).forEach(card => {
            const searchable = (card.dataset.search || card.textContent).toLocaleLowerCase("az");
            card.classList.toggle("is-hidden", (query && !searchable.includes(query)) || (league && card.dataset.league !== league));
        });
    }
    // ESPN-in ingiliscə dövr mətnini (məs. "5:42 - 3rd Quarter", "2nd Set") azərbaycancaya çevirir.
    function periodTextAz(text) {
        return String(text || "")
            .replace(/(\d)(?:st|nd|rd|th)\s+Quarter/i, "$1-ci rüb")
            .replace(/(\d)(?:st|nd|rd|th)\s+Set/i, "$1-ci set")
            .replace(/End of\s+/i, "Sonu: ")
            .replace(/Halftime/i, "Fasilə")
            .replace(/Overtime|\bOT\b/i, "Əlavə vaxt")
            .replace(/Final/i, "Bitib");
    }
    window.nxPeriodTextAz = periodTextAz;
    function loadFixtureExtras(match, target) {
        target.textContent = "Heyət və əmsal məlumatı açıq mənbədə təqdim edilmir.";
    }
    function renderFixtures(fixtures, liveOnly = false) {
        const gamesList = $("#gamesList");
        const leagueFilter = $("#leagueFilter");
        const selectedLeague = leagueFilter.value;
        gamesList.replaceChildren();
        fixturesById = new Map(fixtures.map(match => [String(match.fixture.id), match]));
        const leagues = [...new Map(fixtures.map(match => [String(match.league.id), match.league])).values()]
            .sort((a, b) => predictionGroup(a) - predictionGroup(b) || a.name.localeCompare(b.name, "az"));
        leagueFilter.replaceChildren(new Option("Bütün liqalar", ""));
        leagues.forEach(league => leagueFilter.add(new Option(`${league.name}${league.country ? ` · ${league.country}` : ""}`, String(league.id))));
        if (leagues.some(league => String(league.id) === selectedLeague)) leagueFilter.value = selectedLeague;

        if (!fixtures.length) {
            const empty = document.createElement("div");
            empty.className = "empty-state";
            empty.textContent = liveOnly ? "Hazırda canlı oyun yoxdur." : "Bu tarix üçün oyun tapılmadı.";
            gamesList.replaceChildren(empty);
            return;
        }
        fixtures.forEach(match => {
            const card = document.createElement("article");
            card.className = "game-card";
            card.dataset.fixtureId = String(match.fixture.id);
            card.dataset.league = String(match.league.id);
            card.dataset.search = `${match.league.name} ${match.league.country || ""} ${match.teams.home.name} ${match.teams.away.name}`;

            const meta = document.createElement("div");
            meta.className = "game-meta";
            const leagueLogo = document.createElement("img");
            leagueLogo.className = "fixture-league-logo";
            leagueLogo.alt = "";
            leagueLogo.loading = "lazy";
            if (match.league.logo) leagueLogo.src = match.league.logo;
            leagueLogo.addEventListener("error", () => leagueLogo.remove());
            const league = document.createElement("strong");
            league.textContent = `${match.league.name}${match.league.country ? ` · ${match.league.country}` : ""}`;
            const time = document.createElement("time");
            { const dt = new Date(match.fixture.date); const hm = dt.toLocaleTimeString("az-AZ", { hour: "2-digit", minute: "2-digit" });
                time.textContent = (fixtureDate && localDateValue(dt) !== fixtureDate.value) ? `${dt.toLocaleDateString("az-AZ", { day: "numeric", month: "short" })} · ${hm}` : hm; }
            const status = document.createElement("span");
            const liveCodes = ["1H", "2H", "HT", "ET", "BT", "P", "LIVE", "INT"];
            const isLiveMatch = liveCodes.includes(match.fixture.status.short);
            status.className = isLiveMatch ? "live-label" : "upcoming-label";
            status.textContent = isLiveMatch
                ? `${match.fixture.status.short === "HT" ? "FASİLƏ" : "CANLI"}${match.fixture.status.elapsed != null ? ` · ${match.fixture.status.elapsed}′` : (match.fixture.status.text ? ` · ${periodTextAz(match.fixture.status.text)}` : "")}`
                : (["FT", "AET", "PEN"].includes(match.fixture.status.short) ? "BAŞA ÇATIB" : match.fixture.status.long);
            meta.append(...(match.league.logo ? [leagueLogo] : []), league, time, status);

            const score = document.createElement("div");
            score.className = "game-score api-game-score";
            const makeTeam = team => {
                const wrapper = document.createElement("div");
                if (team.logo) {
                    const logo = document.createElement("img");
                    logo.className = "fixture-team-logo";
                    logo.alt = "";
                    logo.loading = "lazy";
                    logo.src = team.logo;
                    logo.addEventListener("error", () => logo.remove());
                    wrapper.append(logo);
                }
                const name = document.createElement("strong");
                name.textContent = team.name;
                wrapper.append(name);
                return wrapper;
            };
            const scoreText = document.createElement("strong");
            scoreText.className = "score";
            scoreText.textContent = match.goals.home == null && match.goals.away == null
                ? time.textContent
                : `${match.goals.home ?? 0} - ${match.goals.away ?? 0}`;
            const makeFollowTeam = team => {
                const wrap = document.createElement("div"); wrap.className = "nx-team-follow";
                wrap.append(makeTeam(team));
                if (team.id) {
                    const star = document.createElement("button"); star.type = "button"; star.className = "nx-follow-star";
                    const sport = sportOfLeagueId(match.league.id);
                    star.textContent = nxIsFavorite("team",sport,team.id) ? "★" : "☆";
                    star.setAttribute("aria-label",team.name + " klubunu izlə");
                    star.addEventListener("click",event => { event.stopPropagation(); nxToggleFavorite({type:"team",sport,id:team.id,leagueId:match.league.id,name:team.name}); star.textContent=nxIsFavorite("team",sport,team.id)?"★":"☆"; });
                    wrap.append(star);
                }
                return wrap;
            };
            score.append(makeFollowTeam(match.teams.home), scoreText, makeFollowTeam(match.teams.away));
            // Basketbol: rüb-rüb hesab; voleybol: set-set hesab.
            const fixtureSport = sportOfLeagueId(match.league.id);
            let periodLine = null;
            if (fixtureSport !== "football" && match.sets && match.sets.home.length && match.sets.home.length === match.sets.away.length) {
                periodLine = document.createElement("div");
                periodLine.className = "game-setline";
                periodLine.textContent = `${SPORTS[fixtureSport].period}: ${match.sets.home.map((v, i) => `${v}-${match.sets.away[i]}`).join(" · ")}`;
            }

            const details = document.createElement("div");
            details.className = "fixture-details is-hidden";
            const detailRows = [
                ["Turnir", match.league.round || "Məlumat yoxdur"],
                ["Məkan", match.fixture.venue?.name || "Məlumat yoxdur"],
                ["Şəhər", match.fixture.venue?.city || "Məlumat yoxdur"],
                ["Hakim", match.fixture.referee || "Məlumat yoxdur"],
                ["Matç statusu", match.fixture.status.long || "Məlumat yoxdur"]
            ];
            detailRows.forEach(([label, value]) => {
                const row = document.createElement("p");
                const strong = document.createElement("strong");
                strong.textContent = `${label}: `;
                row.append(strong, document.createTextNode(value));
                details.append(row);
            });
            const extras = document.createElement("div");
            extras.className = "fixture-extras";
            details.append(extras);
            const toggle = document.createElement("button");
            toggle.type = "button";
            toggle.className = "outline-button fixture-detail-toggle";
            toggle.textContent = "Oyun detalları və mərc →";
            toggle.addEventListener("click", () => { if (window.nxOpenMatch) window.nxOpenMatch(match); });
            card.append(meta, score, ...(periodLine ? [periodLine] : []), toggle);
            gamesList.append(card);
        });
        filterFixtures();
    }
    // SportScore: liqalar kataloqu axtarışla qurulur; oyunlar yalnız seçilmiş turnir üçün alınır;
    // oyunlar və cədvəl yalnız istifadəçinin seçdiyi liqa üçün sorğulanır.
    const FOOTBALL_API = "/api/football";
    const SPORTS = {
        football: { label: "Futbol", icon: "⚽", eyebrow: "DÜNYA FUTBOLU", dirTitle: "ESPN-də mövcud futbol turnirləri", search: "Ölkə, liqa və ya turnir axtar…", period: "" },
        volleyball: { label: "Voleybol", icon: "🏐", eyebrow: "DÜNYA VOLEYBOLU", dirTitle: "ESPN-də mövcud voleybol turnirləri", search: "Ölkə, liqa və ya turnir axtar…", period: "Setlər" },
        basketball: { label: "Basketbol", icon: "🏀", eyebrow: "DÜNYA BASKETBOLU", dirTitle: "ESPN-də mövcud basketbol turnirləri", search: "Ölkə, liqa və ya turnir axtar…", period: "Rüblər" }
    };
    // Liqa id-sindən idman növü: "basketball/nba" → basketball; "eng.1" → football.
    const sportOfLeagueId = id => { const head = String(id || "").split("/")[0]; return String(id || "").includes("/") && SPORTS[head] ? head : "football"; };
    window.nxSports = SPORTS; window.nxSportOf = sportOfLeagueId;
    let activeSport = "football";
    const footballLeaguesPromises = {};
    const fixtureResponseCache = new Map();
    const FIXTURE_CACHE_TTL = 45_000;
    function footballDirect(params) {
        return new Promise((resolve, reject) => {
            if (!window.nxFootballHandler) return reject(new Error("football-direct.js yüklənməyib."));
            const res = { code: 200, setHeader() {}, status(c) { this.code = c; return this; },
                json(body) { if (this.code >= 400 || (body && body.error)) reject(new Error((body && body.error) || "Xəta " + this.code)); else resolve(body); } };
            Promise.resolve(window.nxFootballHandler({ method: "GET", query: Object.fromEntries(Object.entries(params).map(([k, v]) => [k, String(v)])) }, res)).catch(reject);
        });
    }
    // Voleybol və basketbol (id-si "basketball/nba" formatında) birbaşa ESPN-dən oxunur; yalnız futbol köhnə /api/football yolunu da sınayır.
    const isOtherSportParams = params => String(params.leagueId || "").includes("/") || (params.sport && params.sport !== "football");
    async function footballRequest(params = {}) {
        if (isOtherSportParams(params)) return footballDirect(params);
        try {
            const url = new URL(FOOTBALL_API, window.location.origin);
            Object.entries(params).forEach(([key, value]) => {
                if (value !== undefined && value !== null && value !== "") url.searchParams.set(key, String(value));
            });
            const response = await fetch(url.toString(), { headers: { "Accept": "application/json" }, cache: "no-store" });
            const data = await response.json().catch(() => null);
            if (!response.ok || !data || typeof data !== "object" || Array.isArray(data) || data.error) throw new Error("backend");
            return data;
        } catch (backendError) {
            // Backend (/api/football) işləmirsə, məlumat birbaşa brauzerdən alınır.
            return footballDirect(params);
        }
    }
    window.nxFootballRequest = footballRequest;
    async function getLeagues(sport = "football", force = false) {
        if (force) footballLeaguesPromises[sport] = null;
        if (!footballLeaguesPromises[sport]) {
            const cacheKey = sport === "football" ? "nxLeagues5" : `nxLeagues5-${sport}`;
            footballLeaguesPromises[sport] = (async () => {
                try { const c = JSON.parse(localStorage.getItem(cacheKey) || "null"); if (c && Date.now() - c.t < 6 * 3600 * 1000 && c.d.leagues?.length) return c.d; } catch (e) {}
                const d = await footballRequest({ action: "leagues", sport });
                try { localStorage.setItem(cacheKey, JSON.stringify({ t: Date.now(), d })); } catch (e) {}
                return d;
            })().then(data => (data.leagues || []).map(item => ({
                id: item.id, name: item.name, country: item.country || "Beynəlxalq", logo: item.logo || "",
                season: Number(item.season) || new Date().getFullYear(), type: item.type || "League",
                countryCode: item.countryCode || "", sport
            }))).catch(error => { footballLeaguesPromises[sport] = null; throw error; });
        }
        return footballLeaguesPromises[sport];
    }
    async function fetchLeagueFixtures(leagueId, dateCode, force = false, liveOnly = false) {
        const cacheKey = `${liveOnly ? "live" : dateCode}|${leagueId}|${selectedLeagueSeason}`;
        const cached = fixtureResponseCache.get(cacheKey);
        if (!force && cached && Date.now() - cached.time < FIXTURE_CACHE_TTL) return cached.matches;
        const params = { action: "fixtures", leagueId, tz: new Date().getTimezoneOffset(), season: selectedLeagueSeason, leagueName: selectedLeagueName, country: selectedLeagueCountry };
        if (liveOnly) params.live = "all";
        else params.date = `${dateCode.slice(0,4)}-${dateCode.slice(4,6)}-${dateCode.slice(6,8)}`;
        const data = await footballRequest(params);
        const matches = data.matches || [];
        fixtureResponseCache.set(cacheKey, { time: Date.now(), matches });
        return matches;
    }
    async function loadFixtures(date, liveOnly = false, force = false) {
        renderLeagueDirectory();
    }
    async function refreshPastPredictionResults() {
        // Köhnə lokal proqnozların API provayderi dəyişdiyi üçün avtomatik hesablanması dayandırılıb.
    }
    let selectedLeagueId = null;
    let selectedLeagueName = "";
    let selectedLeagueCountry = "";
    let selectedLeagueSeason = new Date().getFullYear();
    let selectedLiveOnly = false;
    let cachedLeagueCatalog = [];
    // Per-account favorites, separated by sport and ESPN league/team identifiers.
    const nxFavoriteKey = () => "nexoraSportFavorites:" + (activeAccount?.supabaseUserId || activeAccount?.username || "guest");
    const nxFavorites = () => { try { return JSON.parse(localStorage.getItem(nxFavoriteKey()) || "[]"); } catch { return []; } };
    const nxIsFavorite = (type, sport, id) => nxFavorites().some(f => f.type === type && f.sport === sport && String(f.id) === String(id));
    function nxToggleFavorite(item) {
        const favorites = nxFavorites();
        const idx = favorites.findIndex(f => f.type === item.type && f.sport === item.sport && String(f.id) === String(item.id));
        if (idx >= 0) favorites.splice(idx, 1); else favorites.push(item);
        localStorage.setItem(nxFavoriteKey(), JSON.stringify(favorites));
        renderLeagueTiles($("#leagueCatalogSearch")?.value || "");
        if (!$("#nxFollowedGames")?.hidden) nxRenderFollowedGames();
    }
    const nxFollowedExpanded = { league: false, team: false };
    let nxFollowedRenderId = 0;
    async function nxRenderFollowedGames() {
        const box = $("#nxFollowedGames");
        if (!box || box.hidden) return;
        const requestId = ++nxFollowedRenderId;
        const favorites = nxFavorites().filter(f => f.sport === activeSport);
        box.replaceChildren();
        const header = document.createElement("div"); header.className = "nx-fav-header";
        const titleWrap = document.createElement("div");
        const eyebrow = document.createElement("span"); eyebrow.className = "nx-fav-eyebrow"; eyebrow.textContent = "SƏNİN SEÇİMLƏRİN";
        const title = document.createElement("h3"); title.textContent = "İzlədiklərim";
        const summary = document.createElement("p"); summary.textContent = favorites.length + " favorit · " + (SPORTS[activeSport]?.eyebrow || "İdman");
        titleWrap.append(eyebrow,title,summary);
        const browse = document.createElement("button"); browse.type = "button"; browse.className = "nx-fav-browse"; browse.textContent = "+ Əlavə et";
        browse.addEventListener("click", () => nxSetFollowedView(false));
        header.append(titleWrap,browse); box.append(header);
        if (!favorites.length) {
            const empty = document.createElement("div"); empty.className = "nx-fav-empty";
            empty.innerHTML = '<span aria-hidden="true">☆</span><strong>Hələ heç nə izləmirsən</strong><p>Sevdiyin liqaları və klubları ulduzla işarələ. Onların oyunları burada görünəcək.</p>';
            const action = document.createElement("button"); action.type = "button"; action.textContent = "Liqalara bax"; action.addEventListener("click", () => nxSetFollowedView(false));
            empty.append(action); box.append(empty); return;
        }
        const collection = document.createElement("div"); collection.className = "nx-fav-collection";
        for (const [type, headingText, icon] of [["league","İzlədiyin liqalar","🏆"],["team","İzlədiyin klublar","⚽"]]) {
            const items = favorites.filter(f => f.type === type);
            if (!items.length) continue;
            const section = document.createElement("details"); section.className = "nx-fav-section nx-fav-collapsible";
            section.open = nxFollowedExpanded[type];
            section.addEventListener("toggle", () => { nxFollowedExpanded[type] = section.open; });
            const sectionHeading = document.createElement("summary"); sectionHeading.className = "nx-fav-section-heading";
            const label = document.createElement("strong"); label.textContent = icon + " " + headingText;
            const right = document.createElement("span"); right.className = "nx-fav-section-right";
            const count = document.createElement("span"); count.className = "nx-fav-count"; count.textContent = items.length;
            const arrow = document.createElement("span"); arrow.className = "nx-fav-chevron"; arrow.textContent = "⌄"; arrow.setAttribute("aria-hidden","true");
            right.append(count,arrow);
            sectionHeading.append(label,right); section.append(sectionHeading);
            const list = document.createElement("div"); list.className = "nx-fav-list";
            items.forEach(f => {
                const item = document.createElement("div"); item.className = "nx-fav-item";
                const mark = document.createElement("span"); mark.className = "nx-fav-item-icon"; mark.textContent = type === "league" ? "🏆" : "⚽";
                const name = document.createElement("span"); name.className = "nx-fav-item-name"; name.textContent = f.name;
                const remove = document.createElement("button"); remove.type = "button"; remove.className = "nx-fav-remove"; remove.textContent = "★";
                remove.setAttribute("aria-label",f.name + " izləmədən çıxar"); remove.title = "İzləmədən çıxar";
                remove.addEventListener("click", () => nxToggleFavorite(f));
                item.append(mark,name,remove); list.append(item);
            });
            section.append(list); collection.append(section);
        }
        box.append(collection);
        const gamesSection = document.createElement("section"); gamesSection.className = "nx-fav-section nx-fav-games";
        const gamesHeading = document.createElement("div"); gamesHeading.className = "nx-fav-section-heading";
        const gamesTitle = document.createElement("strong"); gamesTitle.textContent = "📅 Seçilmiş oyunlar";
        const gameCount = document.createElement("span"); gameCount.textContent = "Yüklənir…";
        gamesHeading.append(gamesTitle,gameCount); gamesSection.append(gamesHeading);
        const info = document.createElement("p"); info.className = "nx-fav-loading"; info.textContent = "Oyunlar yoxlanılır…"; gamesSection.append(info);
        box.append(gamesSection);
        const leagueIds = [...new Set(favorites.map(f => f.leagueId || (f.type === "league" ? f.id : "")).filter(Boolean))];
        const today = localDateValue(new Date());
        const results = await Promise.allSettled(leagueIds.map(async id => {
            const league = favorites.find(f => String(f.leagueId || f.id) === String(id));
            const response = await footballRequest({ action:"fixtures", leagueId:id, date:today, near:1, tz:new Date().getTimezoneOffset(), leagueName:league?.name || "" });
            return response.matches || [];
        }));
        if (box.hidden || requestId !== nxFollowedRenderId) return;
        const unique = new Map();
        results.forEach(result => { if (result.status !== "fulfilled") return; (result.value || []).forEach(match => {
            const sport = sportOfLeagueId(match.league.id);
            if (favorites.some(f => f.sport === sport && (
                (f.type === "league" && String(f.id) === String(match.league.id)) ||
                (f.type === "team" && [match.teams.home, match.teams.away].some(team => String(team.id) === String(f.id)))
            ))) unique.set(String(match.fixture.id),match);
        }); });
        const matches = [...unique.values()].sort((a,b) => new Date(a.fixture.date) - new Date(b.fixture.date));
        info.remove(); gameCount.textContent = matches.length + " oyun";
        if (!matches.length) {
            const empty = document.createElement("p"); empty.className = "nx-fav-no-games";
            empty.textContent = "Yaxın tarixlər üçün uyğun oyun tapılmadı."; gamesSection.append(empty);
        }
        matches.forEach(match => {
            const card = document.createElement("button"); card.type = "button"; card.className = "nx-fav-match";
            const leagueName = document.createElement("span"); leagueName.className = "nx-fav-match-league"; leagueName.textContent = match.league.name;
            const main = document.createElement("div"); main.className = "nx-fav-match-main";
            const home = document.createElement("strong"); home.textContent = match.teams.home.name;
            const score = document.createElement("span"); score.className = "nx-fav-match-score";
            score.textContent = match.goals.home == null && match.goals.away == null ? "–" : (match.goals.home ?? 0) + " : " + (match.goals.away ?? 0);
            const away = document.createElement("strong"); away.textContent = match.teams.away.name;
            main.append(home,score,away);
            const footer = document.createElement("small"); footer.textContent = new Date(match.fixture.date).toLocaleString("az-AZ",{day:"numeric",month:"short",hour:"2-digit",minute:"2-digit"}) + " · Oyuna bax ›";
            card.append(leagueName,main,footer);
            card.addEventListener("click", () => { nxSetFollowedView(false); openLeague(match.league.id,match.league.name,match.league.country); });
            gamesSection.append(card);
        });
        if (results.some(result => result.status === "rejected")) {
            const warning = document.createElement("p"); warning.className = "nx-fav-no-games"; warning.textContent = "Bəzi oyun məlumatları yüklənmədi."; gamesSection.append(warning);
        }
    }
    function nxSetFollowedView(on) {
        $("#nxFollowedGames").hidden = !on;
        $("#leagueDirectory").hidden = on;
        $("#leagueDetail").hidden = true;
        $("#nxFollowedToggle")?.classList.toggle("active",on);
        $("#nxAllLeaguesToggle")?.classList.toggle("active",!on);
        if (on) nxRenderFollowedGames(); else renderLeagueDirectory();
    }
    $("#nxFollowedToggle")?.addEventListener("click", () => nxSetFollowedView(true));
    $("#nxAllLeaguesToggle")?.addEventListener("click", () => nxSetFollowedView(false));
    function renderLeagueTiles(filter = "") {
        const grid = $("#leagueGrid");
        if (!grid) return;
        const query = filter.trim().toLocaleLowerCase("az");
        const visible = cachedLeagueCatalog.filter(league =>
            !query || `${league.name} ${league.country} ${league.type}`.toLocaleLowerCase("az").includes(query)
        );
        grid.replaceChildren();
        visible.forEach(league => {
            const button = document.createElement("button");
            button.type = "button"; button.className = "league-tile";
            button.innerHTML = '<span class="league-tile-mark"><img alt="" loading="lazy"></span><span><strong></strong><small></small></span><span class="league-tile-arrow">›</span>';
            const mark = button.querySelector("img");
            const sportIcon = (SPORTS[league.sport] || SPORTS.football).icon;
            if (league.logo) { mark.src = league.logo; mark.onerror = () => { mark.replaceWith(document.createTextNode(sportIcon)); }; } else mark.replaceWith(document.createTextNode(sportIcon));
            button.querySelector("strong").textContent = league.name;
            button.querySelector("small").textContent = `${league.country} · ${league.type === "Cup" ? "Kubok" : "Liqa"}`;
            if (/azərbaycan/i.test(league.country)) button.classList.add("is-az");
            button.addEventListener("click", () => openLeague(league.id, league.name, league.country, league.season));
            const star = document.createElement("button"); star.type = "button"; star.className = "nx-follow-star";
            star.textContent = nxIsFavorite("league", activeSport, league.id) ? "★" : "☆";
            star.setAttribute("aria-label", league.name + " liqasını izlə");
            star.addEventListener("click", () => nxToggleFavorite({type:"league",sport:activeSport,id:league.id,leagueId:league.id,name:league.name}));
            const tile = document.createElement("div"); tile.className = "nx-league-follow-row"; tile.append(button,star);
            grid.append(tile);
        });
        if (!visible.length) grid.innerHTML = '<div class="empty-state">Axtarışa uyğun turnir tapılmadı.</div>';
        const count = $("#leagueCatalogCount");
        if (count) count.textContent = `${visible.length} turnir göstərilir`;
    }
    async function renderLeagueDirectory(force = false) {
        const grid = $("#leagueGrid");
        if (!grid) return;
        grid.innerHTML = '<div class="empty-state">Bütün liqalar və turnirlər yüklənir…</div>';
        try {
            const sportAtStart = activeSport;
            const leagues = await getLeagues(sportAtStart, force);
            if (sportAtStart !== activeSport) return;   // istifadəçi arada başqa idman növünə keçib
            cachedLeagueCatalog = leagues;
            // Azərbaycan turnirləri siyahının əvvəlində göstərilir (futbol). Voleybol və basketbolda
            // sıra əsas turnirlər (məs. NBA) birinci olmaqla serverdəki sıra ilə qalır.
            if (activeSport === "football") cachedLeagueCatalog.sort((a, b) => {
                const azA = /azerbaijan|azərbaycan/i.test(`${a.country} ${a.name}`) ? 0 : 1;
                const azB = /azerbaijan|azərbaycan/i.test(`${b.country} ${b.name}`) ? 0 : 1;
                return azA - azB || a.country.localeCompare(b.country) || a.name.localeCompare(b.name);
            });
            renderLeagueTiles($("#leagueCatalogSearch")?.value || "");
        } catch (error) {
            console.error("Liqa kataloqu yüklənmədi:", error);
            grid.replaceChildren();
            const message = document.createElement("p");
            message.className = "empty-state";
            message.textContent = String(error?.message || "Liqaları yükləmək mümkün olmadı.");
            const retry = document.createElement("button");
            retry.type = "button"; retry.className = "outline-button"; retry.textContent = "Yenidən yoxla";
            retry.addEventListener("click", () => renderLeagueDirectory(true));
            grid.append(message, retry);
        }
    }
    async function loadSelectedLeague(date, liveOnly = false, force = false) {
        if (!selectedLeagueId) return;
        const requestId = ++fixtureRequestId;
        fixtureLoadInProgress = true;
        const gamesList = $("#gamesList");
        const heading = $("#fixtureDateHeading");
        heading.textContent = liveOnly ? "Canlı oyunlar yoxlanılır…" : "Oyunlar yüklənir…";
        gamesList.innerHTML = '<div class="empty-state">Seçilmiş turnirin oyunları yüklənir…</div>';
        try {
            const matches = await fetchLeagueFixtures(selectedLeagueId, date.replaceAll("-", ""), force, liveOnly);
            if (requestId !== fixtureRequestId) return;
            const visible = matches.filter(match => !liveOnly || ["1H","2H","HT","ET","BT","P","LIVE","INT"].includes(match.fixture.status.short))
                .sort((a,b) => new Date(a.fixture.date) - new Date(b.fixture.date));
            renderFixtures(visible, liveOnly);
            heading.textContent = `${visible.length} oyun · ${selectedLeagueName}`;
            if (!visible.length && !liveOnly) {
                const near = await footballRequest({ action: "fixtures", leagueId: selectedLeagueId, near: 1, date: date, tz: new Date().getTimezoneOffset() });
                if (requestId !== fixtureRequestId) return;
                const nearList = (near.matches || []).sort((a,b) => new Date(a.fixture.date) - new Date(b.fixture.date));
                if (nearList.length) { renderFixtures(nearList, false); heading.textContent = `Bu gün oyun yoxdur · ən yaxın ${nearList.length} oyun`; return; }
            }
            if (!visible.length) gamesList.innerHTML = `<div class="empty-state">${liveOnly ? "Bu turnirdə hazırda canlı oyun yoxdur." : "Bu tarix üçün oyun tapılmadı."}</div>`;
        } catch (error) {
            console.error("Futbol oyunları yüklənmədi:", error);
            if (requestId === fixtureRequestId) gamesList.innerHTML = `<div class="empty-state">${error.message || "Oyunları yükləmək mümkün olmadı. Yenidən yoxla."}</div>`;
        } finally { if (requestId === fixtureRequestId) fixtureLoadInProgress = false; }
    }
    async function loadLeagueStandings(leagueId, country, leagueName) {
        const target = $("#leagueStandings");
        target.innerHTML = '<div class="empty-state">Turnir cədvəli yüklənir…</div>';
        try {
            const data = await footballRequest({ action: "standings", leagueId, season: selectedLeagueSeason, leagueName, country });
            const groups = (data.groups && data.groups.length) ? data.groups : (data.standings && data.standings.length ? [{ name: "", rows: data.standings }] : []);
            if (!groups.length) throw new Error("Bu turnir üçün turnir cədvəli təqdim edilmir (kuboklarda qrup cədvəli olmaya bilər).");
            const wrap = document.createElement("div");
            wrap.className = "standings-wrap";
            groups.forEach(group => {
                if (group.name) { const h = document.createElement("h4"); h.className = "standings-group"; h.textContent = group.name; wrap.append(h); }
                const scroller = document.createElement("div"); scroller.className = "standings-scroll";
                const table = document.createElement("table");
                table.className = "standings-table";
                const standSport = sportOfLeagueId(leagueId);
                table.innerHTML = standSport === "football"
                    ? "<thead><tr><th>#</th><th>Komanda</th><th>O</th><th>Q</th><th>H</th><th>M</th><th>QF</th><th>AV</th><th>Xal</th></tr></thead>"
                    : `<thead><tr><th>#</th><th>Komanda</th><th>O</th><th>Q</th><th>M</th><th>Q%</th>${standSport === "basketball" ? "<th>±</th>" : ""}</tr></thead>`;
                const body = document.createElement("tbody");
                const total = group.rows.length;
                group.rows.forEach((entry, index) => {
                    const tr = document.createElement("tr");
                    if (standSport === "football") { if (index < 3) tr.className = "zone-top"; else if (index >= total - 3 && total > 8) tr.className = "zone-bottom"; }
                    const rankTd = document.createElement("td"); rankTd.className = "st-rank"; rankTd.textContent = entry.rank ?? index + 1; tr.append(rankTd);
                    const teamTd = document.createElement("td"); teamTd.className = "st-team";
                    if (entry.logo) { const img = document.createElement("img"); img.src = entry.logo; img.alt = ""; img.loading = "lazy"; img.onerror = () => img.remove(); teamTd.append(img); }
                    const nm = document.createElement("span"); nm.textContent = entry.team || "Komanda"; teamTd.append(nm); tr.append(teamTd);
                    const cells = standSport === "football"
                        ? [entry.played, entry.win, entry.draw, entry.lose, entry.goals, entry.goal_difference, entry.points]
                        : [entry.played, entry.win, entry.lose, entry.pct == null ? null : `${Math.round(entry.pct * 100)}%`, ...(standSport === "basketball" ? [entry.diff == null ? null : (entry.diff > 0 ? `+${entry.diff}` : String(entry.diff))] : [])];
                    const ptsIndex = standSport === "football" ? 6 : 3;
                    cells.forEach((v, i) => {
                        const td = document.createElement("td"); td.textContent = v ?? "—"; if (i === ptsIndex) td.className = "st-pts"; tr.append(td);
                    });
                    body.append(tr);
                });
                table.append(body); scroller.append(table); wrap.append(scroller);
            });
            if (data.season) { const note = document.createElement("p"); note.className = "prediction-note"; note.textContent = `Mövsüm ${data.season}`; wrap.append(note); }
            target.replaceChildren(wrap);
        } catch (error) {
            console.warn("Turnir cədvəli əlçatan deyil:", error);
            // ESPN bəzi turnirlər (kuboklar, voleybol və s.) üçün cədvəl vermir: bu halda anlaşıqlı mesaj göstərilir.
            const standingsMsg = /HTTP 4\d\d/.test(String(error?.message || "")) || !error?.message ? "Bu turnir üçün turnir cədvəli mövcud deyil." : error.message;
            target.innerHTML = `<div class="empty-state">${standingsMsg}</div>`;
        }
    }
    function openLeague(id, name, country = "", season = new Date().getFullYear()) {
        selectedLeagueId = id; selectedLeagueName = name; selectedLeagueCountry = country; selectedLeagueSeason = Number(season) || new Date().getFullYear(); selectedLiveOnly = false;
        $("#leagueDirectory").hidden = true; $("#leagueDetail").hidden = false;
        $("#selectedLeagueTitle").textContent = name;
        const today = localDateValue(new Date());
        updateFixtureDate(today);
        $$(".fixture-day").forEach(button => button.classList.toggle("active", button.dataset.day === "today"));
        loadSelectedLeague(today);
        loadLeagueStandings(id, country, name);
    }
    function setSport(sport) {
        if (!SPORTS[sport]) return;
        const changed = sport !== activeSport;
        activeSport = sport;
        $$(".sport-tab").forEach(button => {
            const on = button.dataset.sport === sport;
            button.classList.toggle("active", on);
            button.setAttribute("aria-selected", String(on));
        });
        const cfg = SPORTS[sport];
        const eyebrow = $("#sportEyebrow"); if (eyebrow) eyebrow.textContent = cfg.eyebrow;
        const dirHeading = $("#leagueDirHeading"); if (dirHeading) dirHeading.textContent = cfg.dirTitle;
        const searchBox = $("#leagueCatalogSearch"); if (searchBox) { searchBox.placeholder = cfg.search; if (changed) searchBox.value = ""; }
        if (!$("#nxFollowedGames")?.hidden) nxRenderFollowedGames();
        if (changed) {
            ++fixtureRequestId; selectedLeagueId = null; selectedLiveOnly = false;
            $("#leagueDetail").hidden = true; $("#leagueDirectory").hidden = !$("#nxFollowedGames")?.hidden;
            cachedLeagueCatalog = [];
            renderLeagueDirectory();
        }
    }
    $$(".sport-tab").forEach(button => button.addEventListener("click", () => setSport(button.dataset.sport)));
    $("#backToLeagues")?.addEventListener("click", () => {
        ++fixtureRequestId; selectedLeagueId = null;
        $("#leagueDetail").hidden = true; $("#leagueDirectory").hidden = false;
    });
    if (fixtureDate) {
        renderLeagueDirectory();
        $$(".fixture-day").forEach(button => button.addEventListener("click", () => {
            if (!selectedLeagueId) return;
            const date = new Date();
            if (button.dataset.day === "tomorrow") date.setDate(date.getDate() + 1);
            if (button.dataset.day === "live") {
                selectedLiveOnly = true;
                $$(".fixture-day").forEach(day => day.classList.toggle("active", day === button));
                loadSelectedLeague(fixtureDate.value, true);
                return;
            }
            selectedLiveOnly = false;
            $$(".fixture-day").forEach(day => day.classList.toggle("active", day === button));
            updateFixtureDate(localDateValue(date));
            loadSelectedLeague(fixtureDate.value);
        }));
        fixtureDate.addEventListener("change", () => {
            updateFixtureDate(fixtureDate.value);
            selectedLiveOnly = false;
            loadSelectedLeague(fixtureDate.value);
        });
        $("#fixtureSearch")?.addEventListener("input", filterFixtures);
        $("#leagueFilter")?.addEventListener("change", filterFixtures);
        $("#refreshFixtures")?.addEventListener("click", () => selectedLeagueId && loadSelectedLeague(fixtureDate.value, selectedLiveOnly, true));
        $("#leagueCatalogSearch")?.addEventListener("input", event => renderLeagueTiles(event.target.value));
        setInterval(() => {
            if (selectedLeagueId && $("#games")?.classList.contains("active") && !fixtureLoadInProgress)
                loadSelectedLeague(fixtureDate.value, selectedLiveOnly);
        }, 30000);
    }

    let postPreviewObjectUrl = "";
    function loadFile(file, done) {
        if (postPreviewObjectUrl) { URL.revokeObjectURL(postPreviewObjectUrl); postPreviewObjectUrl = ""; }
        if (!file) { done(""); return; }
        if (!file.type.startsWith("image/") && !file.type.startsWith("video/")) { showToast("Yalnız foto və video əlavə etmək olar."); return; }
        // Faylın özünü Storage-a göndəririk, böyük faylı base64-ə çevirmirik.
        postPreviewObjectUrl = URL.createObjectURL(file);
        done(postPreviewObjectUrl);
    }
    $("#postMedia").addEventListener("change", event => { const pickedFile = event.target.files[0]; loadFile(pickedFile, data => {
        postMediaData = data;
        postMediaFile = pickedFile || null;
        const preview = $("#postMediaPreview");
        preview.replaceChildren();
        const media = mediaElement(data, "post-media");
        if (media) preview.append(media);
    }); });
    let postMediaFile = null;
    let postSending = false;
    $("#postForm").addEventListener("submit", async event => {
        event.preventDefault();
        if (postSending) return;
        const text = $("#postText").value.trim();
        if (!text && !postMediaData) return showToast("Mətn və ya foto/video əlavə et.");
        const sb = window.nexoraSupabase;
        postSending = true;
        try {
            const { data: { user } } = await sb.auth.getUser();
            if (!user) throw new Error("Paylaşım üçün hesaba daxil ol.");
            let mediaUrl = null, mediaType = null;
            if (postMediaFile) {
                mediaType = postMediaFile.type.startsWith("video/") ? "video" : "image";
                const ext = ((postMediaFile.name.split(".").pop() || "").toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 5)) || (mediaType === "video" ? "mp4" : "jpg");
                const fileId = window.crypto?.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
                const path = `${user.id}/${fileId}.${ext}`;
                const upload = await sb.storage.from("post-media").upload(path, postMediaFile, { contentType: postMediaFile.type, cacheControl: "3600" });
                if (upload.error) throw upload.error;
                mediaUrl = sb.storage.from("post-media").getPublicUrl(path).data.publicUrl;
            }
            const { error } = await sb.from("nexora_posts").insert({ user_id: user.id, body: text, media_url: mediaUrl, media_type: mediaUrl ? mediaType : null });
            if (error) throw error;
            $("#postText").value = "";
            $("#postMedia").value = "";
            $("#postMediaPreview").replaceChildren();
            postMediaData = "";
            postMediaFile = null;
            if (postPreviewObjectUrl) { URL.revokeObjectURL(postPreviewObjectUrl); postPreviewObjectUrl = ""; }
            await refreshPosts();
            showPage("feed");
            history.replaceState(null, "", "#feed");
            showToast("Paylaşım dərc olundu.");
        } catch (error) {
            console.error("Post error:", error);
            showToast(error.message || "Paylaşım dərc olunmadı.");
        } finally {
            postSending = false;
        }
    });

    // Shared blocking state. Database is authoritative; cache is only for immediate UI filtering.
    let nxBlockedIds = new Set();
    let nxBlockedByIds = new Set();
    const nxIsBlocked = id => Boolean(id && (nxBlockedIds.has(id) || nxBlockedByIds.has(id)));
    async function nxLoadBlocks() {
        const sb = window.nexoraSupabase;
        const {data:{user},error:authError} = await sb.auth.getUser();
        if(authError) throw authError;
        if(!user) return;
        const {data,error} = await sb.from("nexora_blocks")
            .select("blocker_id,blocked_id")
            .or(`blocker_id.eq.${user.id},blocked_id.eq.${user.id}`);
        if(error) throw error;
        nxBlockedIds = new Set((data||[]).filter(row=>row.blocker_id===user.id).map(row=>row.blocked_id));
        nxBlockedByIds = new Set((data||[]).filter(row=>row.blocked_id===user.id).map(row=>row.blocker_id));
    }
    async function nxBlockUser(person) {
        if(!await nexoraConfirm(`@${person.username} hesabını bloklamaq istəyirsən? Bu hesabın məzmunu sənə görünməyəcək.`))return;
        try {
            const sb=window.nexoraSupabase;
            const {data:{user}}=await sb.auth.getUser();
            if(!user || user.id===person.id) return;
            const {error}=await sb.from("nexora_blocks").insert({blocker_id:user.id,blocked_id:person.id});
            if(error && error.code!=="23505")throw error;
            nxBlockedIds.add(person.id);
            if(!nxProfilePanel.hidden) nxCloseProfile();
            await nxRefreshBlockedUI();
            showToast("İstifadəçi bloklandı.");
        }catch(error){showToast(error.message||"Bloklama alınmadı.");}
    }
    async function nxUnblockUser(id) {
        try {
            const sb=window.nexoraSupabase;
            const {data:{user}}=await sb.auth.getUser();
            if(!user)return;
            const {error}=await sb.from("nexora_blocks").delete().eq("blocker_id",user.id).eq("blocked_id",id);
            if(error)throw error;
            nxBlockedIds.delete(id);
            await nxRefreshBlockedUI();
            await nxRenderBlockedUsers();
            showToast("İstifadəçi blokdan çıxarıldı.");
        }catch(error){showToast(error.message||"Blokdan çıxarma alınmadı.");}
    }
    async function nxRenderBlockedUsers(){
        const box=$("#nxBlockedUsers");if(!box)return;
        box.innerHTML='<p class="empty-state">Yüklənir...</p>';
        try {
            await nxLoadBlocks();
            if(!nxBlockedIds.size){box.innerHTML='<p class="empty-state">Hələ heç kimi bloklamamısan.</p>';return;}
            const {data,error}=await window.nexoraSupabase.from("nexora_profiles")
                .select("id,username,name,avatar_url").in("id",[...nxBlockedIds]);
            if(error)throw error;
            box.replaceChildren();
            (data||[]).forEach(person=>{
                const row=document.createElement("div");row.className="nx-blocked-user";
                const avatar=chatAvatar(person);
                const label=document.createElement("div");label.className="nx-blocked-user-name";
                const name=document.createElement("strong");name.textContent=person.name||person.username;
                const handle=document.createElement("small");handle.textContent="@"+person.username;
                label.append(name,handle);
                const button=document.createElement("button");button.type="button";button.className="outline-button";
                button.textContent="Blokdan çıxar";button.addEventListener("click",()=>nxUnblockUser(person.id));
                row.append(avatar,label,button);box.append(row);
            });
        }catch(error){box.textContent="Bloklananlar yüklənmədi. Supabase bloklama cədvəlini yoxla.";}
    }
    async function nxRefreshBlockedUI(){
        await Promise.allSettled([renderAllUsers(),refreshPosts(),renderStories(),renderContacts()]);
    }
    nxLoadBlocks().then(nxRefreshBlockedUI).catch(error=>{console.warn("Blocks unavailable:",error);});
    // ================= MESAJLAŞMA (Supabase) =================
    const chatState = {
        me: null, people: new Map(), peopleAt: 0, convos: [],
        active: null, thread: [], channel: null, poll: null,
        file: null, previewUrl: "", sending: false
    };
    const chatEl = {
        layout: $("#chatLayout"),
        contacts: $("#chatContacts"),
        picker: $("#chatPicker"),
        pickerList: $("#chatPickerList"),
        pickerSearch: $("#chatPickerSearch"),
        messages: $("#chatMessages"),
        title: $("#chatTitleInfo"),
        form: $("#chatForm"),
        input: $("#chatInput"),
        send: $("#chatSend"),
        preview: $("#chatMediaPreview")
    };
    const chatClient = () => window.nexoraSupabase;
    const chatEmptyHint = "Mesaj yazmaq üçün sol yuxarıdakı ＋ düyməsinə bas və istifadəçi seç.";
    const chatName = person => person?.name || person?.username || "İstifadəçi";
    const chatPerson = id => chatState.people.get(id) || { id, username: "istifadeci", name: "İstifadəçi" };
    const chatIsViewing = otherId => chatState.active?.id === otherId
        && $("#messages")?.classList.contains("active") && !document.hidden;

    function chatAvatar(person) {
        const el = document.createElement("span");
        el.className = "avatar";
        const label = initials(chatName(person));
        if (person?.avatar_url && person.avatar_url.startsWith("https://")) {
            const img = document.createElement("img");
            img.alt = "";
            img.src = person.avatar_url;
            img.onerror = () => { img.remove(); el.textContent = label; };
            el.append(img);
        } else {
            el.textContent = label;
        }
        return el;
    }
    function chatTime(iso) {
        const date = new Date(iso);
        const now = new Date();
        if (date.toDateString() === now.toDateString()) {
            return date.toLocaleTimeString("az-AZ", { hour: "2-digit", minute: "2-digit" });
        }
        if ((now - date) / 864e5 < 7) return date.toLocaleDateString("az-AZ", { weekday: "short" });
        return date.toLocaleDateString("az-AZ", { day: "2-digit", month: "2-digit" });
    }
    function chatPreviewText(message) {
        const own = message.sender_id === chatState.me ? "Sən: " : "";
        const body = message.body || (message.media_type === "video" ? "🎬 Video" : "📷 Foto");
        return own + body;
    }

    function showChatEmpty() {
        if (chatEl.title) chatEl.title.textContent = "Söhbət seçilməyib";
        if (chatEl.messages) chatEl.messages.innerHTML = `<div class="empty-state">${chatEmptyHint}</div>`;
    }
    function resetChat() {
        try { chatState.channel?.unsubscribe(); } catch {}
        clearInterval(chatState.poll);
        Object.assign(chatState, {
            me: null, people: new Map(), peopleAt: 0, convos: [], active: null,
            thread: [], channel: null, poll: null
        });
        selectedChat = null;
        clearChatMedia();
        showChatEmpty();
        chatEl.layout?.classList.remove("in-chat");
        if (chatEl.picker) chatEl.picker.hidden = true;
        if (chatEl.contacts) chatEl.contacts.replaceChildren();
        updateChatBadge();
    }

    async function chatGetMe() {
        const sb = chatClient();
        if (!sb) return null;
        const { data } = await sb.auth.getSession();
        const id = data?.session?.user?.id || null;
        if (id !== chatState.me) {
            if (chatState.me) resetChat();
            chatState.me = id;
        }
        if (id) chatStart(id);
        return id;
    }
    async function chatLoadPeople(force) {
        if (!force && chatState.people.size && Date.now() - chatState.peopleAt < 60000) return;
        const { data, error } = await chatClient()
            .from("nexora_profiles").select("id, username, name, avatar_url");
        if (error) throw error;
        chatState.people = new Map((data || []).map(person => [person.id, person]));
        chatState.peopleAt = Date.now();
    }

    // ---- Söhbətlər siyahısı (＋ düyməsinin altında) ----
    async function chatLoadConversations() {
        const me = await chatGetMe();
        if (!me) { chatState.convos = []; return; }
        await chatLoadPeople();
        const { data, error } = await chatClient().from("nexora_messages")
            .select("id, sender_id, receiver_id, body, media_type, created_at, read_at")
            .or(`sender_id.eq.${me},receiver_id.eq.${me}`)
            .order("created_at", { ascending: false })
            .limit(500);
        if (error) throw error;
        const byUser = new Map();
        (data || []).forEach(message => {
            const otherId = message.sender_id === me ? message.receiver_id : message.sender_id;
            let convo = byUser.get(otherId);
            if (!convo) { convo = { otherId, last: message, unread: 0 }; byUser.set(otherId, convo); }
            if (message.receiver_id === me && !message.read_at) convo.unread++;
        });
        chatState.convos = [...byUser.values()].filter(convo=>!nxIsBlocked(convo.otherId));
        updateChatBadge();
    }
    function updateChatBadge() {
        const link = $('.nav-link[data-page="messages"]');
        if (!link) return;
        let badge = $("em", link);
        const total = chatState.convos.reduce((sum, convo) => sum + convo.unread, 0);
        if (!total) { badge?.remove(); return; }
        if (!badge) { badge = document.createElement("em"); link.append(badge); }
        badge.textContent = total > 99 ? "99+" : String(total);
    }
    function drawContacts() {
        const box = chatEl.contacts;
        if (!box) return;
        box.replaceChildren();
        if (!chatState.convos.length) {
            box.innerHTML = '<div class="empty-state chat-empty">Hələ söhbət yoxdur.<br>Başlamaq üçün yuxarıdakı ＋ düyməsinə bas.</div>';
            return;
        }
        chatState.convos.forEach(convo => {
            const person = chatPerson(convo.otherId);
            const button = document.createElement("button");
            button.type = "button";
            button.className = "chat-person" + (chatState.active?.id === convo.otherId ? " selected" : "");
            const details = document.createElement("span");
            details.className = "chat-person-details";
            const name = document.createElement("strong");
            name.textContent = chatName(person);
            const preview = document.createElement("small");
            preview.className = "nx-convo-preview";
            if (convo.last.sender_id === chatState.me) {
                const receipt = document.createElement("span");
                receipt.className = "nx-convo-receipt" + (convo.last.read_at ? " is-read" : "");
                receipt.textContent = convo.last.read_at ? "✓✓" : "✓";
                receipt.title = convo.last.read_at ? "Oxundu" : "Göndərildi";
                receipt.setAttribute("aria-label", receipt.title);
                preview.append(receipt);
            }
            const previewBody = document.createElement("span");
            previewBody.className = "nx-convo-preview-text";
            previewBody.textContent = convo.last.body || (convo.last.media_type === "video" ? "🎬 Video" : "📷 Foto");
            preview.append(previewBody);
            details.append(name, preview);
            const meta = document.createElement("span");
            meta.className = "chat-person-meta";
            const time = document.createElement("time");
            time.textContent = chatTime(convo.last.created_at);
            meta.append(time);
            if (convo.unread) {
                const badge = document.createElement("b");
                badge.textContent = convo.unread > 99 ? "99+" : String(convo.unread);
                meta.append(badge);
            }
            button.append(chatAvatar(person), details, meta);
            button.addEventListener("click", () => { void openChat(person); });
            box.append(button);
        });
    }
    async function renderContacts() {
        if (!activeAccount || !chatEl.contacts) return;
        try {
            await chatLoadConversations();
            drawContacts();
        } catch (error) {
            console.error("Chat list error:", error);
            chatEl.contacts.innerHTML = '<div class="empty-state chat-empty">Söhbətlər yüklənmədi. Supabase mesaj cədvəlinin (supabase-messages-migration.sql) yaradıldığını yoxla.</div>';
        }
    }
    function chatTouchConvo(message, countUnread) {
        const me = chatState.me;
        const otherId = message.sender_id === me ? message.receiver_id : message.sender_id;
        let convo = chatState.convos.find(item => item.otherId === otherId);
        if (!convo) { convo = { otherId, last: message, unread: 0 }; chatState.convos.unshift(convo); }
        if (new Date(message.created_at) >= new Date(convo.last.created_at)) convo.last = message;
        if (countUnread && message.receiver_id === me) convo.unread++;
        chatState.convos.sort((a, b) => new Date(b.last.created_at) - new Date(a.last.created_at));
        if (!chatState.people.has(otherId)) chatLoadPeople(true).then(drawContacts).catch(() => {});
        updateChatBadge();
        drawContacts();
    }

    // ---- Söhbət pəncərəsi ----
    async function chatLoadThread(otherId) {
        const me = chatState.me;
        const { data, error } = await chatClient().from("nexora_messages")
            .select("id, sender_id, receiver_id, body, media_url, media_type, created_at, read_at")
            .or(`and(sender_id.eq.${me},receiver_id.eq.${otherId}),and(sender_id.eq.${otherId},receiver_id.eq.${me})`)
            .order("created_at", { ascending: false })
            .limit(200);
        if (error) throw error;
        return (data || []).reverse();
    }
    // Mesajda paylaşılan şəkil və videolar üçün daxili tam ekran baxış.
    const chatMediaViewer=document.createElement("div");
    chatMediaViewer.hidden=true;
    chatMediaViewer.style.cssText="position:fixed;inset:0;z-index:20000;background:rgba(0,0,0,.96);align-items:center;justify-content:center;padding:45px 12px 16px";
    chatMediaViewer.innerHTML='<button type="button" aria-label="Bağla" style="position:absolute;right:15px;top:12px;background:#303030;color:white;border:0;border-radius:50%;width:38px;height:38px;font-size:25px;cursor:pointer">×</button>';
    chatMediaViewer.querySelector("button").addEventListener("click",closeChatMediaViewer);
    chatMediaViewer.addEventListener("click",e=>{if(e.target===chatMediaViewer)closeChatMediaViewer();});
    document.addEventListener("keydown",e=>{if(e.key==="Escape"&&!chatMediaViewer.hidden)closeChatMediaViewer();});
    document.body.append(chatMediaViewer);
    chatMediaViewer.style.display="none";
    function closeChatMediaViewer(){
        chatMediaViewer.querySelector("video,img")?.remove();
        chatMediaViewer.hidden=true;
        chatMediaViewer.style.display="none";
        document.body.style.removeProperty("overflow");
    }
    function openChatMediaViewer(url,isVideo){
        if(!url?.startsWith("https://"))return;
        closeChatMediaViewer();
        const media=document.createElement(isVideo?"video":"img");
        media.src=url;
        media.style.cssText="max-width:100%;max-height:100%;object-fit:contain;border-radius:6px";
        if(isVideo){media.controls=true;media.autoplay=true;media.playsInline=true;media.play().catch(()=>{});}
        else media.alt="Tam ekran şəkil";
        chatMediaViewer.append(media);
        chatMediaViewer.hidden=false;
        chatMediaViewer.style.display="flex";
        document.body.style.overflow="hidden";
    }
    function renderChat(forceScroll) {
        const box = chatEl.messages;
        if (!chatState.active) return showChatEmpty();
        const nearBottom = box.scrollHeight - box.scrollTop - box.clientHeight < 90;
        box.replaceChildren();
        if (!chatState.thread.length) {
            box.innerHTML = '<div class="empty-state">Söhbət boşdur. İlk mesajı sən göndər.</div>';
            return;
        }
        chatState.thread.forEach(item => {
            const message = document.createElement("p");
            message.className = `message ${item.sender_id === chatState.me ? "sent" : "received"}`;
            // Hekayə istinadı yalnız mesajın içində saxlanır, ekranda URL görünmür.
            const storyMatch = String(item.body || "").match(/\[NEXORA_STORY:([0-9a-f-]{36})\]/i);
            const displayBody = storyMatch ? String(item.body).replace(storyMatch[0], "").trim() : item.body;
            if (displayBody) message.append(document.createTextNode(displayBody));
            if (storyMatch) {
                const storyId = storyMatch[1];
                message.style.cursor = "pointer";
                message.title = "Hekayəni aç";
                message.tabIndex = 0;
                message.setAttribute("role", "button");
                const openSharedStory = async () => {
                    const sb = window.nexoraSupabase;
                    if (!sb) return showToast("Hekayə mövcud deyil.");
                    try {
                        const { data: story, error } = await sb.from("nexora_stories")
                            .select("id,expires_at").eq("id", storyId).maybeSingle();
                        if (error || !story || !story.expires_at || Date.parse(story.expires_at) <= Date.now()) {
                            showToast("Hekayə mövcud deyil.");
                            return;
                        }
                        await nxOpenStoryById(storyId);
                    } catch (error) {
                        console.error("Shared story:", error);
                        showToast("Hekayə mövcud deyil.");
                    }
                };
                message.addEventListener("click", event => {
                    if (!event.target.closest("button,a")) openSharedStory();
                });
                message.addEventListener("keydown", event => {
                    if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        openSharedStory();
                    }
                });
            }
            // Yalnız anket linki olan mesajlara keçid əlavə et; adi mesajlara toxunma.
            const pollLinkMatch = String(item.body || "").match(/#predictions[?]poll=([0-9a-f]{8}-[0-9a-f-]{27,})/i);
            if (pollLinkMatch) {
                const pollId = pollLinkMatch[1];
                message.classList.add("nx-linked-poll-message");
                message.style.cursor = "pointer";
                message.title = "Anketi aç";
                message.setAttribute("role", "button");
                message.tabIndex = 0;
                const openLinkedPoll = () => {
                    showPage("predictions");
                    history.replaceState(null, "", "#predictions");
                    document.dispatchEvent(new CustomEvent("nexora:open-poll", { detail: { id: pollId } }));
                };
                message.addEventListener("click", event => {
                    if (event.target.closest("a, button, video")) return;
                    openLinkedPoll();
                });
                message.addEventListener("keydown", event => {
                    if (event.key === "Enter" || event.key === " ") { event.preventDefault(); openLinkedPoll(); }
                });
            }
            if (item.media_url && item.media_url.startsWith("https://")) {
                const isVideo = item.media_type === "video";
                const media = document.createElement(isVideo ? "video" : "img");
                media.className = "message-media";
                media.src = item.media_url;
                if (isVideo) { media.controls = false; media.playsInline = true; }
                else { media.alt = "Paylaşılan şəkil"; media.loading = "lazy"; }
                media.style.cursor = "pointer";
                media.addEventListener("click", event => { event.stopPropagation(); openChatMediaViewer(item.media_url,isVideo); });
                message.append(media);
            }
            const time = document.createElement("small");
            time.textContent = new Date(item.created_at).toLocaleTimeString("az-AZ", { hour: "2-digit", minute: "2-digit" });
            message.append(time);
            if (item.sender_id === chatState.me) {
                const receipt = document.createElement("span");
                receipt.className = "nx-message-receipt" + (item.read_at ? " is-read" : "");
                receipt.textContent = item.read_at ? "✓✓ Oxundu" : "✓ Göndərildi";
                receipt.setAttribute("aria-label", item.read_at ? "Qarşı tərəf mesajı oxuyub" : "Mesaj serverə göndərilib");
                if (item.read_at) receipt.title = "Oxunma vaxtı: " + new Date(item.read_at).toLocaleString("az-AZ");
                message.append(receipt);

                const del = document.createElement("button");
                del.type = "button";
                del.className = "nx-hold-delete";
                del.textContent = "Sil";
                del.hidden = true;
                nxHoldToReveal(message,()=>{del.hidden=false;message.classList.add("nx-hold-active");});
                del.title = "Mesajı hər iki tərəfdən sil";
                del.addEventListener("click", async event => {
                    event.stopPropagation();
                    if (!await nexoraConfirm("Bu mesaj hər iki tərəfdən silinsin?")) return;
                    del.disabled = true;
                    try {
                        const {data,error} = await chatClient().from("nexora_messages")
                            .delete().eq("id",item.id).eq("sender_id",chatState.me).select("id");
                        if (error) throw error;
                        if (!data?.length) throw Error("Mesaj silinmədi. Supabase silmə icazəsini yoxla.");
                        chatState.thread = chatState.thread.filter(row => row.id !== item.id);
                        renderChat();
                        await chatLoadConversations();
                        drawContacts();
                    } catch (error) { showToast(error.message || "Mesaj silinmədi."); del.disabled = false; }
                });
                message.append(del);
            }
            box.append(message);
        });
        if (forceScroll || nearBottom) box.scrollTop = box.scrollHeight;
    }
    function chatAddToThread(row) {
        const active = chatState.active;
        if (!active || ![row.sender_id, row.receiver_id].includes(active.id)) return;
        if (chatState.thread.some(item => item.id === row.id)) return;
        chatState.thread.push(row);
        renderChat(true);
    }
    async function chatMarkRead(otherId) {
        const me = chatState.me;
        if (!me || !chatIsViewing(otherId)) return;
        try {
            const { data, error } = await chatClient().from("nexora_messages")
                .update({ read_at: new Date().toISOString() })
                .eq("receiver_id", me).eq("sender_id", otherId).is("read_at", null)
                .select("id");
            if (error) throw error;
            const convo = chatState.convos.find(item => item.otherId === otherId);
            if (convo && (data?.length || !convo.unread)) {
                convo.unread = 0;
                updateChatBadge();
                drawContacts();
            }
        } catch (error) { console.error("Read receipt error:", error); }
    }
    // Open a selected DM immediately, before waiting for Supabase.
    // Both the conversation list and the + user picker use this same route.
    let nxChatOpenSequence = 0;
    async function openChat(person) {
        if (!person?.id) return showToast("İstifadəçi seçilmədi.");
        const sequence = ++nxChatOpenSequence;
        const showSelected = () => {
            chatState.active = person;
            selectedChat = person;
            nxBlockedNotice.hidden = true;
            const details = document.createElement("span");
            const name = document.createElement("strong");
            name.textContent = chatName(person);
            const handle = document.createElement("small");
            handle.textContent = "@" + (person.username || "");
            details.append(name, handle);
            chatEl.title.replaceChildren(chatAvatar(person), details);
            chatEl.title.dataset.username = person.username || "";
            chatEl.picker.hidden = true;
            chatEl.layout.classList.add("in-chat");
            chatEl.messages.innerHTML = '<div class="empty-state">Yüklənir...</div>';
            drawContacts();
        };
        showSelected();
        try {
            const me = await chatGetMe();
            if (sequence !== nxChatOpenSequence) return;
            if (!me) {
                chatEl.messages.innerHTML = '<div class="empty-state">Hesaba yenidən daxil ol.</div>';
                return showToast("Hesaba yenidən daxil ol.");
            }
            if (nxIsBlocked(person.id)) {
                chatEl.layout.classList.remove("in-chat");
                return showToast("Bu istifadəçi əlçatan deyil.");
            }
            // chatGetMe may reset the UI after a session change; preserve selection.
            if (chatState.active?.id !== person.id || !chatEl.layout.classList.contains("in-chat")) showSelected();
            document.dispatchEvent(new CustomEvent('nexora:direct-selected',{detail:{userId:person.id,name:chatName(person)}}));
            chatState.thread = [];
            const thread = await chatLoadThread(person.id);
            if (sequence !== nxChatOpenSequence || chatState.active?.id !== person.id) return;
            chatState.thread = thread;
            renderChat(true);
            chatMarkRead(person.id);
        } catch (error) {
            if (sequence !== nxChatOpenSequence) return;
            console.error("Open direct chat:",error);
            chatEl.messages.innerHTML = '<div class="empty-state">Mesajlar yüklənmədi. Yenidən cəhd et.</div>';
            showToast("Söhbət açıla bilmədi. Yenidən cəhd et.");
        }
    }

    document.addEventListener("nexora:open-direct-chat", async event => {
        const userId = event.detail?.userId;
        if (!userId) return;
        try {
            await chatGetMe();
            await chatLoadPeople(true);
            const person = chatState.people.get(userId);
            if (!person) { showToast("Söhbət istifadəçisi tapılmadı."); return; }
            await openChat(person);
        } catch (error) { console.error("Direct chat notification:", error); showToast("Söhbət açıla bilmədi."); }
    });

    // ---- ＋ : bütün istifadəçilər ----
    function drawPicker() {
        const query = chatEl.pickerSearch.value.trim().toLocaleLowerCase("az");
        const people = [...chatState.people.values()]
            .filter(person => person.id !== chatState.me && !nxIsBlocked(person.id))
            .filter(person => `${person.name || ""} ${person.username || ""}`.toLocaleLowerCase("az").includes(query))
            .sort((a, b) => chatName(a).localeCompare(chatName(b), "az"));
        chatEl.pickerList.replaceChildren();
        if (!people.length) {
            chatEl.pickerList.innerHTML = '<div class="empty-state chat-empty">İstifadəçi tapılmadı.</div>';
            return;
        }
        people.forEach(person => {
            const button = document.createElement("button");
            button.type = "button";
            button.className = "chat-person";
            const details = document.createElement("span");
            details.className = "chat-person-details";
            const name = document.createElement("strong");
            name.textContent = chatName(person);
            const handle = document.createElement("small");
            handle.textContent = "@" + (person.username || "");
            details.append(name, handle);
            button.append(chatAvatar(person), details);
            button.addEventListener("click", () => { closePicker(); void openChat(person); });
            chatEl.pickerList.append(button);
        });
    }
    async function openPicker() {
        chatEl.picker.hidden = false;
        chatEl.pickerSearch.value = "";
        chatEl.pickerList.innerHTML = '<div class="empty-state chat-empty">Yüklənir...</div>';
        try {
            await chatGetMe();
            await chatLoadPeople(true);
            drawPicker();
        } catch (error) {
            console.error("Picker error:", error);
            chatEl.pickerList.innerHTML = '<div class="empty-state chat-empty">İstifadəçilər yüklənmədi.</div>';
        }
        
    }
    function closePicker() { chatEl.picker.hidden = true; }
    $("#newChatButton").addEventListener("click", openPicker);
    $("#chatPickerClose").addEventListener("click", closePicker);
    chatEl.pickerSearch.addEventListener("input", drawPicker);
    $("#chatBack").addEventListener("click", () => chatEl.layout.classList.remove("in-chat"));
    chatEl.title.addEventListener("click", event => {
        if (chatEl.title.dataset.username && !event.target.closest(".chat-back")) nxOpenProfile(chatEl.title.dataset.username);
    });

    // ---- Göndərmə ----
    function clearChatMedia() {
        if (chatState.previewUrl) URL.revokeObjectURL(chatState.previewUrl);
        chatState.file = null;
        chatState.previewUrl = "";
        if (chatEl.preview) chatEl.preview.replaceChildren();
        const input = $("#chatMedia");
        if (input) input.value = "";
    }
    $("#chatMedia").addEventListener("change", event => {
        const file = event.target.files[0];
        if (!file) return;
        if (!file.type.startsWith("image/") && !file.type.startsWith("video/")) {
            event.target.value = "";
            return showToast("Yalnız foto və video əlavə etmək olar.");
        }
        if (file.size > 20 * 1024 * 1024) {
            event.target.value = "";
            return showToast("Fayl 20 MB-dan kiçik olmalıdır.");
        }
        clearChatMedia();
        chatState.file = file;
        chatState.previewUrl = URL.createObjectURL(file);
        const chip = document.createElement("div");
        chip.className = "chat-media-chip";
        const thumb = document.createElement(file.type.startsWith("video/") ? "video" : "img");
        thumb.src = chatState.previewUrl;
        if (file.type.startsWith("video/")) thumb.muted = true;
        const label = document.createElement("span");
        label.textContent = file.name;
        const remove = document.createElement("button");
        remove.type = "button";
        remove.textContent = "×";
        remove.setAttribute("aria-label", "Əlavəni sil");
        remove.addEventListener("click", clearChatMedia);
        chip.append(thumb, label, remove);
        chatEl.preview.append(chip);
    });
    // Private recipients allow one introductory message until the sender follows them.
    async function chatPrivateLimit(me, receiverId) {
        const sb = chatClient();
        const {data:profile,error:profileError} = await sb.from("nexora_profiles")
            .select("is_private").eq("id",receiverId).single();
        if (profileError) throw profileError;
        if (!profile?.is_private) return false;
        const {data:following,error:followError} = await sb.from("nexora_follows")
            .select("follower_id").eq("follower_id",me).eq("following_id",receiverId).limit(1);
        if (followError) throw followError;
        if (following?.length) return false;
        const {data:prior,error:priorError} = await sb.from("nexora_messages")
            .select("id").eq("sender_id",me).eq("receiver_id",receiverId).limit(1);
        if (priorError) throw priorError;
        return Boolean(prior?.length);
    }
    function chatPrivateError() {
        const error = new Error("Göndərilmir — gizli hesaba yalnız 1 mesaj göndərə bilərsən. Davam etmək üçün hesabı izlə.");
        error.code = "NX_PRIVATE_LIMIT";
        return error;
    }
    async function chatSend({ text = "", file = null, mediaUrl = null, mediaType = null }) {
        const me = await chatGetMe();
        const target = chatState.active;
        if (!me || !target) throw new Error("Əvvəlcə söhbət seç.");
        if(nxIsBlocked(target.id))throw new Error("Bu hesaba mesaj göndərmək mümkün deyil.");
        const sb = chatClient();
        if (await chatPrivateLimit(me,target.id)) throw chatPrivateError();
        if (file) {
            mediaType = file.type.startsWith("video/") ? "video" : "image";
            const ext = ((file.name.split(".").pop() || "").toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 5)) || (mediaType === "video" ? "mp4" : "jpg");
            const id = window.crypto?.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
            const path = `${me}/${id}.${ext}`;
            const upload = await sb.storage.from("chat-media").upload(path, file, { contentType: file.type, cacheControl: "3600" });
            if (upload.error) throw upload.error;
            mediaUrl = sb.storage.from("chat-media").getPublicUrl(path).data.publicUrl;
        }
        const { data, error } = await sb.from("nexora_messages")
            .insert({ sender_id: me, receiver_id: target.id, body: text, media_url: mediaUrl, media_type: mediaUrl ? mediaType : null })
            .select("id, sender_id, receiver_id, body, media_url, media_type, created_at, read_at")
            .single();
        if (error) {
            if (error.code === "42501" || error.code === "23514") {
                if (await chatPrivateLimit(me,target.id)) throw chatPrivateError();
            }
            throw error;
        }
        return data;
    }
    // Lightweight text stickers; sent through the existing authenticated message flow.
    const nxStickerToggle = $("#nxStickerToggle");
    const nxStickerPanel = $("#nxStickerPanel");
    const nxStickers = ["😀","😂","😍","🥳","😎","🤩","😭","😡","❤️","💜","🔥","👍","👏","🎉","✨","💯","🐱","🐼","🌹","⚽","🏆","🚀","💬","💌"];
    if (nxStickerPanel) {
        nxStickers.forEach(sticker => {
            const b = document.createElement("button");
            b.type = "button";
            b.className = "nx-sticker-item";
            b.textContent = sticker;
            b.addEventListener("click", () => {
                if (!chatState.active) return showToast("Əvvəlcə istifadəçi seç.");
                const input = chatEl.input;
                const start = input.selectionStart ?? input.value.length;
                const end = input.selectionEnd ?? start;
                input.setRangeText(sticker,start,end,"end");
                input.dispatchEvent(new Event("input",{bubbles:true}));
                nxStickerPanel.hidden = true;
                nxStickerToggle?.setAttribute("aria-expanded","false");
            });
            nxStickerPanel.append(b);
        });
    }
    nxStickerToggle?.addEventListener("click", () => {
        nxStickerPanel.hidden = !nxStickerPanel.hidden;
        nxStickerToggle.setAttribute("aria-expanded",String(!nxStickerPanel.hidden));
    });
    const nxBlockedNotice = document.createElement("div");
    nxBlockedNotice.className = "nx-chat-blocked-notice";
    nxBlockedNotice.hidden = true;
    nxBlockedNotice.setAttribute("role","status");
    nxBlockedNotice.textContent = "Göndərilmir — gizli hesab üçün mesaj limiti";
    chatEl.form?.before(nxBlockedNotice);
    chatEl.input?.addEventListener("input", () => { nxBlockedNotice.hidden = true; });
    chatEl.form.addEventListener("submit", async event => {
        event.preventDefault();
        if (!chatState.active) return showToast("Əvvəlcə ＋ düyməsi ilə istifadəçi seç.");
        const text = chatEl.input.value.trim();
        const file = chatState.file;
        if ((!text && !file) || chatState.sending) return;
        chatState.sending = true;
        chatEl.send.disabled = true;
        try {
            const row = await chatSend({ text, file });
            chatEl.input.value = "";
            clearChatMedia();
            chatAddToThread(row);
            chatTouchConvo(row, false);   // söhbət dərhal ＋ düyməsinin altında görünür
        } catch (error) {
            console.error("Send error:", error);
            if (error.code === "NX_PRIVATE_LIMIT") {
                nxBlockedNotice.hidden = false;
                showToast(error.message);
            } else showToast(error.message || "Mesaj göndərilmədi.");
        } finally {
            chatState.sending = false;
            chatEl.send.disabled = false;
            
        }
    });

    // ---- Real vaxt + ehtiyat yoxlama ----
    function chatIncoming(message) {
        if (!message || message.receiver_id !== chatState.me || nxIsBlocked(message.sender_id)) return;
        const viewing = chatIsViewing(message.sender_id);
        chatAddToThread(message);
        chatTouchConvo(message, !viewing);
        if (viewing) chatMarkRead(message.sender_id);
        else showToast(`Yeni mesaj: ${chatName(chatPerson(message.sender_id))}`);
    }
    function chatStart(me) {
        const sb = chatClient();
        if (!chatState.channel) {
            try {
                chatState.channel = sb.channel(`nexora-messages-${me}`)
                    .on("postgres_changes",
                        { event: "INSERT", schema: "public", table: "nexora_messages", filter: `receiver_id=eq.${me}` },
                        payload => chatIncoming(payload.new))
                    .subscribe();
            } catch (error) { console.error("Realtime:", error); }
        }
        if (!chatState.poll) chatState.poll = setInterval(chatPoll, 8000);
    }
    async function chatPoll() {
        if (!activeAccount || document.hidden || !chatState.me) return;
        try {
            await chatLoadConversations();
            drawContacts();
            const active = chatState.active;
            if (active && chatIsViewing(active.id)) {
                const fresh = await chatLoadThread(active.id);
                if (chatState.active?.id !== active.id) return;
                const previous = new Map(chatState.thread.map(item => [item.id, item]));
                const changed = fresh.length !== chatState.thread.length
                    || fresh.some(item => {
                        const old = previous.get(item.id);
                        return !old || old.read_at !== item.read_at;
                    });
                if (changed) { chatState.thread = fresh; renderChat(false); }
                if (chatState.convos.find(item => item.otherId === active.id)?.unread) chatMarkRead(active.id);
            }
        } catch (error) { console.error("Chat poll:", error); }
    }
    document.addEventListener("visibilitychange", () => { if (!document.hidden && chatState.me) chatPoll(); });

    let pendingDeletePostId = null;
    const deletePostDialog = document.getElementById("deletePostConfirm");
    const deletePostCancel = deletePostDialog?.querySelector("[data-delete-cancel]");
    const deletePostConfirm = deletePostDialog?.querySelector("[data-delete-confirm]");
    deletePostCancel?.addEventListener("click", () => { pendingDeletePostId = null; deletePostDialog.close(); });
    deletePostDialog?.addEventListener("click", event => {
        if (event.target === deletePostDialog) { pendingDeletePostId = null; deletePostDialog.close(); }
    });
    deletePostDialog?.addEventListener("cancel", () => { pendingDeletePostId = null; });
    deletePostConfirm?.addEventListener("click", async () => {
        if (!pendingDeletePostId) return;
        const postId = pendingDeletePostId;
        deletePostConfirm.disabled = true;
        deletePostConfirm.textContent = "Silinir...";
        try {
            const sb = window.nexoraSupabase;
            const { data: { user } } = await sb.auth.getUser();
            if (!user) throw new Error("Hesaba yenidən daxil ol.");
            const post = getPosts().find(item => String(item.id) === String(postId));
            if (!post || !post.isOwn || post.userId !== user.id) throw new Error("Bu paylaşımı silmək icazən yoxdur.");
            const { error } = await sb.from("nexora_posts").delete().eq("id", postId).eq("user_id", user.id);
            if (error) throw error;
            postsCache = postsCache.filter(item => String(item.id) !== String(postId));
            $$(`.post-card[data-post-id="${CSS.escape(String(postId))}"]`).forEach(card => card.remove());
            renderPosts();
            deletePostDialog.close();
            pendingDeletePostId = null;
            showToast("Paylaşım silindi.");
            if (post?.media) {
                try {
                    const marker = "/storage/v1/object/public/post-media/";
                    const at = post.media.indexOf(marker);
                    if (at >= 0) {
                        const objectPath = decodeURIComponent(post.media.slice(at + marker.length).split(/[?#]/)[0]);
                        const { error: storageError } = await sb.storage.from("post-media").remove([objectPath]);
                        if (storageError) console.warn("Post media cleanup:", storageError);
                    }
                } catch (cleanupError) { console.warn("Post media cleanup:", cleanupError); }
            }
        } catch (error) {
            console.error("Post delete:", error);
            showToast(error.message || "Paylaşımı silmək mümkün olmadı.");
        } finally {
            deletePostConfirm.disabled = false;
            deletePostConfirm.textContent = "Bəli, sil";
        }
    });

    document.addEventListener("click", async event => {
        const moreButton = event.target.closest(".post-more-button");
        if (moreButton) {
            const wrap = moreButton.closest(".post-more-wrap");
            const menu = wrap.querySelector(".post-more-menu");
            const willOpen = menu.hidden;
            $$(".post-more-menu").forEach(item => { item.hidden = true; item.closest(".post-more-wrap")?.querySelector(".post-more-button")?.setAttribute("aria-expanded", "false"); });
            menu.hidden = !willOpen;
            moreButton.setAttribute("aria-expanded", String(willOpen));
            return;
        }
        const deleteButton = event.target.closest(".post-delete-button");
        if (deleteButton) {
            const card = deleteButton.closest(".post-card");
            const postId = card?.dataset.postId;
            const post = getPosts().find(item => String(item.id) === String(postId));
            if (!post?.isOwn) return showToast("Yalnız öz paylaşımını silə bilərsən.");
            pendingDeletePostId = postId;
            deleteButton.closest(".post-more-menu").hidden = true;
            deleteButton.closest(".post-more-wrap")?.querySelector(".post-more-button")?.setAttribute("aria-expanded", "false");
            deletePostDialog?.showModal();
            return;
        }
        if (!event.target.closest(".post-more-wrap")) {
            $$(".post-more-menu").forEach(item => { item.hidden = true; item.closest(".post-more-wrap")?.querySelector(".post-more-button")?.setAttribute("aria-expanded", "false"); });
        }
        const like = event.target.closest(".like-button");
        if (like) {
            const card = like.closest(".post-card");
            const postId = card?.dataset.postId;
            const post = getPosts().find(item => String(item.id) === String(postId));
            if (!postId || like.disabled) return;
            const sb = window.nexoraSupabase;
            const wasLiked = like.classList.contains("liked");
            const count = $(".like-count", like);
            const previousCount = Number(count.textContent) || 0;
            const liked = !wasLiked;
            like.disabled = true;
            like.classList.add("is-saving");
            like.classList.toggle("liked", liked);
            count.textContent = String(Math.max(0, previousCount + (liked ? 1 : -1)));
            card.dataset.likes = count.textContent;
            if (post) {
                post.likes = Math.max(0, previousCount + (liked ? 1 : -1));
                post.likedBy ||= [];
                post.likedBy = liked
                    ? [...new Set([...post.likedBy, activeAccount.username])]
                    : post.likedBy.filter(username => username !== activeAccount.username);
                post.isLikedByMe = liked;
            }
            try {
                const { data: { user }, error: authError } = await sb.auth.getUser();
                if (authError) throw authError;
                if (!user) throw new Error("Hesaba daxil ol.");
                if (liked) {
                    const result = await sb.from("nexora_post_likes")
                        .upsert({ post_id: postId, user_id: user.id }, { onConflict: "post_id,user_id", ignoreDuplicates: true });
                    if (result.error) throw result.error;
                } else {
                    const result = await sb.from("nexora_post_likes")
                        .delete().eq("post_id", postId).eq("user_id", user.id);
                    if (result.error) throw result.error;
                }
                await loadPosts();
                renderPosts();
                const updatedPost = getPosts().find(item => String(item.id) === String(postId));
                if (liked && updatedPost?.userId) {
                    const { data: owner } = await sb.from("nexora_profiles").select("username").eq("id", updatedPost.userId).maybeSingle();
                    if (owner?.username) addSocialNotification(owner.username, "Yeni bəyənmə", `@${activeAccount.username} paylaşımını bəyəndi.`, `post-like:${postId}:${user.id}`, `post:${postId}`);
                }
            } catch (error) {
                console.error("Like error:", error);
                like.classList.toggle("liked", wasLiked);
                count.textContent = String(previousCount);
                card.dataset.likes = String(previousCount);
                if (post) {
                    post.likes = previousCount;
                    post.likedBy = (post.likedBy || []).filter(username => username !== activeAccount.username);
                    if (wasLiked) post.likedBy.push(activeAccount.username);
                    post.isLikedByMe = wasLiked;
                }
                showToast(error.message || "Bəyənməni yadda saxlamaq mümkün olmadı.");
            } finally {
                like.disabled = false;
                like.classList.remove("is-saving");
            }
            return;
        }
        const toggle = event.target.closest(".comment-toggle");
        if (toggle) {
            const comments = $(".comments", toggle.closest(".post-card"));
            const willOpen = !comments.classList.contains("open");
            $$(".post-card .comments.open").forEach(panel => panel.classList.remove("open"));
            comments.classList.toggle("open", willOpen);
            document.body.classList.toggle("comments-sheet-open", willOpen);
            
            return;
        }
        if (event.target.closest(".comments-sheet-close, .comments-backdrop")) {
            const panel = event.target.closest(".comments");
            panel?.classList.remove("open");
            document.body.classList.remove("comments-sheet-open");
            return;
        }
        const replyButton = event.target.closest(".comment-reply-button");
        if (replyButton) {
            const comment = replyButton.closest(".comment-item"); const form = replyButton.closest(".comments").querySelector(".comment-form");
            form.dataset.parentCommentId = comment.dataset.commentId || "";
            const input = form.querySelector("input");
            let indicator = form.querySelector(".nx-reply-indicator");
            if (!indicator) {
                indicator = document.createElement("div");
                indicator.className = "nx-reply-indicator";
                indicator.style.cssText = "width:100%;display:flex;justify-content:space-between;align-items:center;padding:6px 10px;font-size:12px";
                form.prepend(indicator);
            }
            indicator.replaceChildren();
            const label = document.createElement("span");
            label.textContent = (comment.querySelector("strong")?.textContent || "İstifadəçi") + " şərhinə cavab";
            const cancel = document.createElement("button");
            cancel.type = "button";
            cancel.textContent = "×";
            cancel.setAttribute("aria-label", "Cavabı ləğv et");
            cancel.onclick = () => { form.dataset.parentCommentId = ""; indicator.remove(); input.placeholder = "Şərh əlavə et..."; };
            indicator.append(label, cancel);
            form.style.flexWrap = "wrap";
            input.placeholder = "Cavabını yaz...";
            input.focus();
            return;
        }
        const commentLike = event.target.closest(".comment-like-button");
        if (commentLike) {
            const commentId = commentLike.closest(".comment-item")?.dataset.commentId;
            if (!commentId || commentLike.disabled) return;
            const postId = commentLike.closest(".post-card")?.dataset.postId;
            const wasLiked = commentLike.classList.contains("liked");
            const previousCount = Number(commentLike.dataset.count) || 0;
            const liked = !wasLiked;
            const nextCount = Math.max(0, previousCount + (liked ? 1 : -1));
            // Keşi də yenilə: səhifə yenidən çəkiləndə (profilə keçid, poll) bəyənmə itməsin
            const patchCache = (isLiked, count) => {
                const cached = getPosts().find(item => String(item.id) === String(postId))?.comments?.find(item => String(item.id) === String(commentId));
                if (cached) { cached.likedByMe = isLiked; cached.likes = count; }
            };
            nxSetCommentLikeUI(commentLike, liked, nextCount);
            patchCache(liked, nextCount);
            commentLike.disabled = true;
            (async () => {
                const sb = window.nexoraSupabase;
                const { data: { user } } = await sb.auth.getUser();
                if (!user) throw new Error("Hesaba daxil ol.");
                if (liked) {
                    const { error } = await sb.from("nexora_comment_likes").insert({ comment_id: commentId, user_id: user.id });
                    if (error && error.code !== "23505") throw error;
                    if (!error) {
                        const { data: comment } = await sb.from("nexora_post_comments").select("user_id").eq("id", commentId).maybeSingle();
                        if (comment?.user_id && comment.user_id !== user.id) {
                            await sb.from("nexora_notifications").insert({ id: nxUuid(), recipient_id: comment.user_id, actor_id: user.id, kind: "like", entity_id: `post:${postId}|comment:${commentId}`, message: `@${activeAccount.username} şərhini bəyəndi.` });
                        }
                    }
                } else {
                    const { error } = await sb.from("nexora_comment_likes").delete().eq("comment_id", commentId).eq("user_id", user.id);
                    if (error) throw error;
                }
            })().catch(error => {
                console.error("Comment like error:", error);
                nxSetCommentLikeUI(commentLike, wasLiked, previousCount);
                patchCache(wasLiked, previousCount);
                showToast("Şərh bəyənməsi yadda saxlanmadı.");
            }).finally(() => { commentLike.disabled = false; });
            return;
        }
        const share = event.target.closest(".share-button");
        if (share) {
            const card = share.closest(".post-card");
            const postId = card?.dataset.postId || card?.dataset.id || "";
            const text = $(".post-copy",card)?.textContent || "Foto/video paylaşımı";
            const mediaEl = $(".post-media",card);
            const media = mediaEl?.currentSrc || mediaEl?.src || "";
            openNexoraShare({type:"post",id:postId,text,mediaUrl:media.startsWith("https://")?media:null,mediaType:mediaEl?.tagName==="VIDEO"?"video":"image"});
        }
    });
    // NEXORA daxilində paylaşım: alıcını seç, sonra ayrıca Göndər düyməsini bas.
    let sharePayload=null,shareRecipient=null,shareBusy=false;
    const shareOverlay=document.createElement("div");
    shareOverlay.className="nx-share-overlay";shareOverlay.hidden=true;
    shareOverlay.innerHTML='<section class="nx-share-dialog" role="dialog" aria-modal="true" aria-label="NEXORA-da paylaş"><div class="nx-share-heading"><h2>NEXORA-da paylaş</h2><button type="button" data-share-close aria-label="Bağla">✕</button></div><p class="nx-share-preview"></p><input type="search" class="nx-share-search" placeholder="İstifadəçi axtar..." aria-label="İstifadəçi axtar"><div class="nx-share-people"></div><div class="nx-share-footer"><span class="nx-share-selected">İstifadəçi seç</span><button type="button" class="nx-share-send" disabled>Göndər</button></div></section>';
    document.body.append(shareOverlay);
    const shareList=shareOverlay.querySelector(".nx-share-people");
    const shareSearch=shareOverlay.querySelector(".nx-share-search");
    const shareSend=shareOverlay.querySelector(".nx-share-send");
    let storyShareResume=null;
    function closeNexoraShare(){if(shareBusy)return;shareOverlay.hidden=true;sharePayload=null;shareRecipient=null;document.body.classList.remove("nx-share-open");const resume=storyShareResume;storyShareResume=null;if(resume)resume();}
    function drawSharePeople(){
        const query=shareSearch.value.trim().toLocaleLowerCase("az");
        const people=[...chatState.people.values()].filter(p=>p.id!==chatState.me)
          .filter(p=>(p.username+" "+(p.name||"")).toLocaleLowerCase("az").includes(query))
          .sort((a,b)=>chatName(a).localeCompare(chatName(b),"az"));
        shareList.replaceChildren();
        if(!people.length){shareList.innerHTML='<p class="empty-state">İstifadəçi tapılmadı.</p>';return;}
        people.forEach(person=>{
            const button=document.createElement("button");button.type="button";
            button.className="nx-share-person"+(shareRecipient?.id===person.id?" selected":"");
            const detail=document.createElement("span");
            const name=document.createElement("strong");name.textContent=chatName(person);
            const handle=document.createElement("small");handle.textContent="@"+person.username;
            detail.append(name,handle);button.append(chatAvatar(person),detail);
            button.addEventListener("click",()=>{
                shareRecipient=person;shareSend.disabled=false;
                shareOverlay.querySelector(".nx-share-selected").textContent="@"+person.username;
                drawSharePeople();
            });
            shareList.append(button);
        });
    }
    async function openNexoraShare(payload){
        if(sharePayload?.type==="story" && storyShareResume){const resume=storyShareResume;storyShareResume=null;resume();}
        sharePayload=payload;shareRecipient=null;shareSend.disabled=true;
        shareOverlay.querySelector(".nx-share-selected").textContent="İstifadəçi seç";
        shareOverlay.querySelector(".nx-share-preview").textContent=(payload.type==="poll"?"🗳️ Anket: ":payload.type==="story"?"◉ Hekayə: ":"📰 Göndəri: ")+(payload.text||"").slice(0,180);
        shareSearch.value="";shareList.innerHTML='<p class="empty-state">İstifadəçilər yüklənir...</p>';
        shareOverlay.hidden=false;document.body.classList.add("nx-share-open");
        try{await chatGetMe();await chatLoadPeople(true);if(!shareOverlay.hidden)drawSharePeople();}
        catch(error){shareList.textContent="İstifadəçilər yüklənmədi: "+error.message;}
        
    }
    shareSearch.addEventListener("input",drawSharePeople);
    shareOverlay.querySelector("[data-share-close]").addEventListener("click",closeNexoraShare);
    shareOverlay.addEventListener("click",e=>{if(e.target===shareOverlay)closeNexoraShare();});
    document.addEventListener("keydown",e=>{if(e.key==="Escape"&&!shareOverlay.hidden)closeNexoraShare();});
    shareSend.addEventListener("click",async()=>{
        if(!sharePayload||!shareRecipient||shareBusy)return;
        shareBusy=true;shareSend.disabled=true;shareSend.textContent="Göndərilir...";
        try{
            const me=await chatGetMe();if(!me)throw Error("Hesaba daxil ol.");
            const target=shareRecipient,payload=sharePayload;
            const body=payload.type==="poll"
              ?"🗳️ NEXORA ANKETİ\n"+payload.text+"\n"+(payload.options||[]).map((x,i)=>(i+1)+". "+x).join("\n")+"\n"+location.origin+location.pathname+"#predictions?poll="+encodeURIComponent(payload.id)
              :payload.type==="story"
              ?"◉ NEXORA HEKAYƏSİ\n"+(payload.text||"Hekayəyə bax")+"\n[NEXORA_STORY:"+payload.id+"]"
              :"📰 NEXORA GÖNDƏRİSİ\n"+(payload.text||"Foto/video paylaşımı");
            const {data:row,error}=await chatClient().from("nexora_messages")
                .insert({sender_id:me,receiver_id:target.id,body,
                    media_url:payload.type==="post"?payload.mediaUrl:null,
                    media_type:payload.type==="post"&&payload.mediaUrl?payload.mediaType:null})
                .select("id,sender_id,receiver_id,body,media_url,media_type,created_at,read_at").single();
            if(error)throw error;
            if(chatState.active?.id===target.id){chatAddToThread(row);chatTouchConvo(row,false);}
            shareBusy=false;closeNexoraShare();
            showToast("Paylaşım @"+target.username+" istifadəçisinə göndərildi.");
        }catch(error){showToast(error.message||"Göndərmək mümkün olmadı.");}
        finally{shareBusy=false;shareSend.textContent="Göndər";shareSend.disabled=!shareRecipient;}
    });
    document.addEventListener("nexora:share-poll",event=>{
        const poll=event.detail;if(!poll?.id)return;
        openNexoraShare({type:"poll",id:poll.id,text:poll.question,options:poll.options||[]});
    });
    document.addEventListener("keydown", event => {
        if (event.key !== "Escape") return;
        const openComments = $(".post-card .comments.open");
        if (openComments) {
            openComments.classList.remove("open");
            document.body.classList.remove("comments-sheet-open");
        }
    });
    document.addEventListener("submit", event => {
        if (!event.target.matches(".comment-form")) return;
        event.preventDefault();
        const input = $("input", event.target);
        const value = input.value.trim();
        if (!value) return;
        const parentCommentId = event.target.dataset.parentCommentId || null;
        const card = event.target.closest(".post-card");
        const postId = card?.dataset.postId;
        const post = getPosts().find(entry => entry.id && String(entry.id) === String(postId));
        // ID əvvəlcədən yaradılır ki, bildiriş dəqiq həmin şərhə yönləndirsin və şərh dərhal bəyənilə/cavablana bilsin
        const commentId = nxUuid();
        const newComment = { id: commentId, parentId: parentCommentId, userId: activeAccount.supabaseUserId || "", username: activeAccount.username, name: activeAccount.name, avatar: activeAccount.avatar || "", text: value, created: Date.now(), likes: 0, likedByMe: false };
        const item = makeCommentItem(newComment);
        const commentsList = $(".comments-list", event.target.parentElement);
        const parentNode = parentCommentId ? [...commentsList.querySelectorAll(".comment-item")].find(node => node.dataset.commentId === String(parentCommentId)) : null;
        (parentNode || commentsList).append(item);
        item.scrollIntoView({ block: "nearest" });
        event.target.querySelector(".nx-reply-indicator")?.remove();
        input.value = ""; event.target.dataset.parentCommentId = ""; input.placeholder = "Şərh əlavə et...";
        (async () => {
            const sb = window.nexoraSupabase;
            const { data: { user } } = await sb.auth.getUser();
            if (!user) throw new Error("Hesaba daxil ol.");
            const { error } = await sb.from("nexora_post_comments").insert({ id: commentId, post_id: postId, user_id: user.id, body: value, parent_comment_id: parentCommentId });
            if (error) throw error;
            newComment.userId = user.id;
            if (post) { post.comments ||= []; post.comments.push(newComment); }
            const entity = `post:${postId}|comment:${commentId}`;
            let parentAuthorId = null;
            if (parentCommentId) {
                const { data: parent } = await sb.from("nexora_post_comments").select("user_id").eq("id", parentCommentId).maybeSingle();
                parentAuthorId = parent?.user_id || null;
            }
            // Paylaşım sahibinə bildiriş (şərh sahibi eyni adamdırsa, ona aşağıda ayrıca "Şərhinə cavab" gedəcək)
            if (post?.userId && post.userId !== parentAuthorId) {
                const ownerName = await nxUsernameById(post.userId);
                if (ownerName) addSocialNotification(ownerName, parentCommentId ? "Şərhə cavab" : "Yeni şərh", parentCommentId ? `@${activeAccount.username} paylaşımda cavab yazdı: ${value}` : `@${activeAccount.username} paylaşımına şərh yazdı: ${value}`, `post-comment:${postId}:${user.id}:${commentId}`, entity);
            }
            if (parentAuthorId && parentAuthorId !== user.id) {
                const parentName = await nxUsernameById(parentAuthorId);
                if (parentName) addSocialNotification(parentName, "Şərhinə cavab", `@${activeAccount.username} şərhinə cavab yazdı: ${value}`, `comment-reply:${parentCommentId}:${user.id}:${commentId}`, entity);
            }
        })().catch(error => {
            console.error("Comment error:", error);
            item.remove();
            showToast("Şərh göndərilmədi.");
        });
    });

    // Only public account identities are remembered on this browser, never passwords or tokens.
    const nxKnownAccountsKey = "nexoraKnownAccounts";
    const nxPendingSwitchKey = "nexoraPendingAccountSwitch";
    const nxSessionCacheKey = "nexoraAccountSessionsV1";
    function nxSessionCache() {
        try { const value = JSON.parse(localStorage.getItem(nxSessionCacheKey) || "{}"); return value && typeof value === "object" && !Array.isArray(value) ? value : {}; }
        catch { return {}; }
    }
    function nxRemoveCachedSession(userId) {
        if (!userId) return;
        const cache = nxSessionCache();
        delete cache[userId];
        localStorage.setItem(nxSessionCacheKey, JSON.stringify(cache));
    }
    let nxSwitchBusy = false;
    function nxReadKnownAccounts() {
        try {
            const value = JSON.parse(localStorage.getItem(nxKnownAccountsKey) || "[]");
            return Array.isArray(value) ? value.filter(item => item && typeof item.username === "string" && /^[a-z0-9_.]{3,24}$/i.test(item.username)) : [];
        } catch { return []; }
    }
    function nxRememberAccount(account) {
        if (!account?.username) return;
        const id = account.supabaseUserId || account.username.toLowerCase();
        const known = nxReadKnownAccounts().filter(item => item.id !== id && item.username.toLowerCase() !== account.username.toLowerCase());
        known.unshift({id, username: account.username, name: account.name || account.username});
        localStorage.setItem(nxKnownAccountsKey, JSON.stringify(known.slice(0, 12)));
    }
    function nxShowKnownAccounts() {
        const list = document.getElementById("nxKnownAccounts");
        if (!list) return;
        list.replaceChildren();
        if (activeAccount) nxRememberAccount(activeAccount);
        const known = nxReadKnownAccounts();
        const currentId = activeAccount?.supabaseUserId || activeAccount?.username?.toLowerCase();
        for (const account of known) {
            const current = account.id === currentId || account.username.toLowerCase() === activeAccount?.username?.toLowerCase();
            const row = document.createElement("div");
            row.className = "nx-account-row" + (current ? " nx-account-current" : "");
            const avatar = document.createElement("span");
            avatar.className = "nx-account-avatar";
            avatar.textContent = initials(account.name || account.username);
            avatar.setAttribute("aria-hidden", "true");
            const details = document.createElement("span");
            details.className = "nx-account-details";
            const name = document.createElement("strong");
            name.textContent = account.name || account.username;
            const handle = document.createElement("small");
            handle.textContent = "@" + account.username + (current ? " · Cari hesab" : "");
            details.append(name, handle);
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = "outline-button";
            btn.textContent = current ? "Aktiv" : "Keç";
            btn.disabled = current;
            if (!current) btn.addEventListener("click", () => nxSwitchAccount(account.username));
            row.append(avatar, details, btn);
            list.append(row);
        }
        if (!known.length) list.textContent = "Bu brauzerdə yadda qalan NEXORA hesabı yoxdur.";

    }
    // Each account uses its own Supabase storage key. Never sign out when switching.
    async function nxSwitchAccount(username = "") {
        if (nxSwitchBusy) return;
        nxSwitchBusy = true;
        try {
            const target = nxReadKnownAccounts().find(item => item.username.toLowerCase() === username.toLowerCase());
            let slots = {};
            try { slots = JSON.parse(localStorage.getItem("nexoraAccountSlotsV2") || "{}") || {}; } catch {}
            const currentId = activeAccount?.supabaseUserId;
            if (currentId && !slots[currentId]) {
                slots[currentId] = localStorage.getItem("nexoraSelectedSlotV2") || "default";
            }
            let slot = target?.id && slots[target.id];
            if (!slot) slot = "account-" + crypto.randomUUID();
            localStorage.setItem("nexoraAccountSlotsV2", JSON.stringify(slots));
            localStorage.setItem("nexoraSelectedSlotV2", slot);
            if (username) sessionStorage.setItem(nxPendingSwitchKey, username);
            else sessionStorage.removeItem(nxPendingSwitchKey);
            location.reload();
        } catch (error) {
            console.error("Account switching:", error);
            showToast("Hesab dəyişmək alınmadı.");
            nxSwitchBusy = false;
        }
    }
    document.getElementById("nxAddAccount")?.addEventListener("click", () => nxSwitchAccount());
    const settingsPanel = $("#settingsPanel");
    const profileEditForm = $("#profileEditForm");
    const profileEditPreview = $("#profileEditPreview");
    const SUPPORT_EMAIL = "nexorateam330@gmail.com";
    const LANGUAGES = { az: "Azərbaycan dili", en: "English", ru: "Русский", tr: "Türkçe" };
    const getLanguage = () => localStorage.getItem("nexoraLanguage") || "az";
    function applyLanguage(code) {
        $("#languageSummary").textContent = LANGUAGES[code] || LANGUAGES.az;
        window.nexoraI18n?.setLanguage(code);
    }
    applyLanguage(getLanguage());

    const viewSetup = {
        accounts() { nxShowKnownAccounts(); },
        blocked() { nxRenderBlockedUsers(); },
        info() {
            setAvatar($("#infoAvatar"), activeAccount);
            $("#infoName").textContent = activeAccount.name || "-";
            $("#infoUsername").textContent = `@${activeAccount.username}`;
            $("#infoBio").textContent = activeAccount.bio || "";
            $("#infoPosts").textContent = $("#postCount").textContent;
            $("#infoFollowers").textContent = $("#followerCount strong")?.textContent?.trim() || "0";
            $("#infoFollowing").textContent = $("#followingCount strong")?.textContent?.trim() || "0";
        },
        edit() {
            $("#editFullName").value = activeAccount.name || "";
            $("#editUsername").value = activeAccount.username;
            $("#editBio").value = activeAccount.bio || "";
            profileImageData = activeAccount.avatar || "";
            profileImageFile = null;
            setAvatar(profileEditPreview, activeAccount);
            $("#editAvatar").value = "";
        },
        password() {
            $("#passwordForm").reset();
            $("#passwordMessage").textContent = "";
            syncPasswordSettings().catch(error => console.warn("Password settings:",error));
        },
        language() {
            const current = $(`#languageForm input[value="${getLanguage()}"]`);
            if (current) current.checked = true;
        },
        contact() {
            $("#contactForm").reset();
        },
        privacy() {
            const toggle = $("#privateAccountToggle");
            if (toggle) toggle.checked = Boolean(activeAccount?.isPrivate || readStored(`nexoraPrivacy:${activeAccount?.username}`, false));
            refreshFollowRequests();
        }
    };
    function openSettingsView(name) {
        $$(".settings-view", settingsPanel).forEach(view => { view.hidden = view.dataset.view !== name; });
        const view = $(`.settings-view[data-view="${name}"]`, settingsPanel);
        $("#settingsTitle").textContent = view.dataset.title || "Ayarlar";
        $("#settingsBack").hidden = name === "menu";
        settingsPanel.classList.toggle("is-detail", name !== "menu");
        viewSetup[name]?.();
        settingsPanel.scrollTop = 0;
        $(".settings-shell", settingsPanel).scrollTop = 0;
    }
    $("#openSettings").addEventListener("click", () => {
        if (!activeAccount) return;
        openSettingsView("menu");
        settingsPanel.showModal();
    });
    $("#settingsClose").addEventListener("click", () => settingsPanel.close());
    async function refreshFollowRequests() {
        const list = $("#followRequestList"); if (!list) return;
        try {
            const sb = window.nexoraSupabase; const {data:{user}} = await sb.auth.getUser(); if (!user) return;
            const {data:requests,error} = await sb.from("nexora_follow_requests").select("id, requester_id, created_at").eq("target_id",user.id).order("created_at",{ascending:false});
            if (error) throw error;
            list.replaceChildren();
            if (!requests?.length) { list.innerHTML = '<p class="empty-state">İzləmə istəyi yoxdur.</p>'; return; }
            const {data:profiles} = await sb.from("nexora_profiles").select("id,username,name").in("id",requests.map(r=>r.requester_id));
            const map = new Map((profiles||[]).map(p=>[p.id,p]));
            requests.forEach(request => { const profile=map.get(request.requester_id)||{}; const row=document.createElement("div"); row.className="follow-user"; const label=document.createElement("strong"); label.textContent=profile.name||profile.username||"İstifadəçi"; const accept=document.createElement("button"); accept.className="primary-button"; accept.textContent="Qəbul et"; const reject=document.createElement("button"); reject.className="outline-button"; reject.textContent="Sil"; accept.onclick=async()=>{ const {error}=await sb.rpc("nexora_accept_follow_request",{p_request_id:request.id}); if(error){console.error(error);showToast("İstək qəbul edilmədi.");return;} await sb.from("nexora_notifications").insert({recipient_id:request.requester_id,actor_id:user.id,kind:"follow",message:`@${activeAccount.username} izləmə istəyini qəbul etdi.`}); refreshFollowRequests(); showToast("İzləmə istəyi qəbul edildi."); }; reject.onclick=async()=>{await sb.from("nexora_follow_requests").delete().eq("id",request.id);refreshFollowRequests();}; row.append(label,accept,reject);list.append(row); });
        } catch(error) { console.warn("Follow requests:",error); }
    }
    const privateToggle = $("#privateAccountToggle");
    if (privateToggle) {
        privateToggle.checked = Boolean(activeAccount?.isPrivate || readStored(`nexoraPrivacy:${activeAccount?.username}`, false));
        privateToggle.addEventListener("change", async () => {
            if (!activeAccount) return;
            const enabled = privateToggle.checked;
            localStorage.setItem(`nexoraPrivacy:${activeAccount.username}`, JSON.stringify(enabled));
            const accounts = getAccounts().map(account => account.username === activeAccount.username ? {...account, isPrivate: enabled} : account);
            localStorage.setItem("nexoraAccounts", JSON.stringify(accounts));
            activeAccount = {...activeAccount, isPrivate: enabled};
            localStorage.setItem("nexoraActiveAccount", JSON.stringify(activeAccount));
            try {
                const sb = window.nexoraSupabase; const { data: { user } } = await sb.auth.getUser();
                if (user) { const { error } = await sb.from("nexora_profiles").update({is_private: enabled}).eq("id", user.id); if (error) throw error; }
                $("#privacyMessage").textContent = enabled ? "Gizli hesab aktivdir." : "Hesab artıq açıqdır.";
            } catch (error) { console.error(error); showToast("Gizlilik ayarı serverdə yadda saxlanmadı. SQL yenilənməsini tətbiq et."); }
        });
    }
    $("#settingsBack").addEventListener("click", () => openSettingsView("menu"));
    $$("[data-open-view]", settingsPanel).forEach(button => button.addEventListener("click", () => openSettingsView(button.dataset.openView)));
    $$("[data-back]", settingsPanel).forEach(button => button.addEventListener("click", () => openSettingsView("menu")));

    // Şifrələr yalnız Supabase Auth-da idarə olunur; localStorage-a yazılmır.
    async function syncPasswordSettings() {
        const sb = window.nexoraSupabase;
        if (!sb) return;
        const {data:{user}} = await sb.auth.getUser();
        if (!user) return;
        const providers = user.app_metadata?.providers || [];
        const googleOnly = providers.includes("google") && !providers.includes("email");
        const currentInput = $("#currentPassword");
        const currentLabel = currentInput?.closest("label");
        if (currentLabel) currentLabel.hidden = googleOnly;
        if (currentInput) currentInput.required = !googleOnly;
        const submit = $("#passwordForm button[type=submit]");
        if (submit) submit.textContent = googleOnly ? "NEXORA şifrəsi yarat" : "Şifrəni yenilə";
        $("#passwordMessage").textContent = googleOnly
            ? "Google şifrən deyil, NEXORA üçün ayrıca şifrə yarat. Google ilə girişin işləməyə davam edəcək."
            : "";
    }
    $("#passwordForm").addEventListener("submit", async event => {
        event.preventDefault();
        const message = $("#passwordMessage");
        const sb = window.nexoraSupabase;
        if (!sb) { message.textContent = "Giriş xidməti mövcud deyil."; return; }
        const submit = $("#passwordForm button[type=submit]");
        const current = $("#currentPassword").value;
        const next = $("#newPassword").value;
        const confirm = $("#confirmPassword").value;
        if (next.length < 8) { message.textContent = "Yeni şifrə ən azı 8 simvol olmalıdır."; return; }
        if (next !== confirm) { message.textContent = "Yeni şifrələr eyni deyil."; return; }
        if (next === current) { message.textContent = "Yeni şifrə əvvəlkindən fərqli olmalıdır."; return; }
        submit.disabled = true;
        try {
            const {data:{user},error:userError} = await sb.auth.getUser();
            if (userError || !user?.email) throw new Error("Hesabın təsdiqlənmədi.");
            const providers = user.app_metadata?.providers || [];
            const googleOnly = providers.includes("google") && !providers.includes("email");
            if (!googleOnly) {
                if (!current) throw new Error("Hazırkı şifrəni daxil et.");
                const {error:loginError} = await sb.auth.signInWithPassword({email:user.email,password:current});
                if (loginError) throw new Error("Hazırkı şifrə yanlışdır.");
            }
            const {error} = await sb.auth.updateUser({password:next});
            if (error) throw error;
            // Əvvəlki demo versiyadan qalan şifrələri brauzerdən təmizlə.
            const accounts = getAccounts().map(account => {
                const {password, ...safeAccount} = account;
                return safeAccount;
            });
            localStorage.setItem("nexoraAccounts",JSON.stringify(accounts));
            if (activeAccount) {
                const {password, ...safeActive} = activeAccount;
                activeAccount = safeActive;
                localStorage.setItem("nexoraActiveAccount",JSON.stringify(safeActive));
            }
            $("#passwordForm").reset();
            showToast("NEXORA şifrəsi uğurla yadda saxlanıldı.");
            openSettingsView("menu");
        } catch (error) {
            message.textContent = error.message || "Şifrə yenilənmədi.";
        } finally { submit.disabled = false; }
    });

    $("#languageForm").addEventListener("submit", event => {
        event.preventDefault();
        const selected = $("#languageForm input[name=language]:checked")?.value || "az";
        localStorage.setItem("nexoraLanguage", selected);
        applyLanguage(selected);
        showToast(`Dil seçildi: ${LANGUAGES[selected]}`);
        openSettingsView("menu");
    });

    $("#contactForm").addEventListener("submit", event => {
        event.preventDefault();
        const subject = $("#contactSubject").value.trim();
        const body = `${$("#contactMessage").value.trim()}\n\n— @${activeAccount?.username || ""}`;
        window.location.href = `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
        showToast("E-poçt tətbiqi açılır...");
    });
    $("#editAvatar").addEventListener("change", event => {
        const file = event.target.files[0];
        if (!file) return;
        if (!file.type.startsWith("image/")) { showToast("Profil şəkli üçün foto faylı seç."); event.target.value = ""; return; }
        const reader = new FileReader();
        profileImageFile = file;
        reader.onload = () => {
            profileImageData = String(reader.result);
            setAvatar(profileEditPreview, { name: activeAccount.name, avatar: profileImageData });
        };
        reader.onerror = () => { profileImageFile = null; showToast("Şəkli oxumaq mümkün olmadı."); };
        reader.readAsDataURL(file);
    });
    function migrateUsername(oldUsername, newUsername) {
        if (oldUsername === newUsername) return;
        const accounts = getAccounts();
        const ownFollowing = readStored(followingKey(oldUsername), []);
        localStorage.setItem(followingKey(newUsername), JSON.stringify(ownFollowing));
        localStorage.removeItem(followingKey(oldUsername));
        accounts.forEach(account => {
            if (account.username === oldUsername) return;
            const key = followingKey(account.username);
            const following = readStored(key, []);
            if (following.includes(oldUsername)) {
                localStorage.setItem(key, JSON.stringify(following.map(name => name === oldUsername ? newUsername : name)));
            }
        });
        ["nexoraBets", "nexoraNotifications"].forEach(prefix => {
            const oldKey = `${prefix}:${oldUsername}`;
            const newKey = `${prefix}:${newUsername}`;
            const oldValue = localStorage.getItem(oldKey);
            if (oldValue !== null) {
                localStorage.setItem(newKey, oldValue);
                localStorage.removeItem(oldKey);
            }
        });
        const chatKeys = Array.from({ length: localStorage.length }, (_, index) => localStorage.key(index))
            .filter(key => key?.startsWith("nexoraChat:"));
        chatKeys.forEach(key => {
            const participants = key.slice("nexoraChat:".length).split("::");
            if (!participants.includes(oldUsername)) return;
            const nextKey = `nexoraChat:${participants.map(name => name === oldUsername ? newUsername : name).sort().join("::")}`;
            if (nextKey === key) return;
            const existing = readStored(nextKey, []);
            const migrated = readStored(key, []);
            localStorage.setItem(nextKey, JSON.stringify([...existing, ...migrated].sort((a, b) => a.created - b.created)));
            localStorage.removeItem(key);
        });
    }
    profileEditForm.addEventListener("submit", async event => {
        event.preventDefault();
        if (!activeAccount) return;
        const oldUsername = activeAccount.username;
        const name = $("#editFullName").value.trim().replace(/\s+/g, " ");
        if (!name || name.length > 100) return showToast("Ad və soyad 1–100 simvol olmalıdır.");
        const username = $("#editUsername").value.trim().replace(/^@/, "").toLocaleLowerCase("az");
        const bio = $("#editBio").value.trim();
        const accounts = getAccounts();
        if (!/^[a-z0-9_.]{3,24}$/.test(username)) return showToast("İstifadəçi adı 3–24 simvol olmalı, yalnız hərf, rəqəm, nöqtə və _ istifadə etməlidir.");
        if (accounts.some(account => account.username === username && account.username !== oldUsername)) return showToast("Bu istifadəçi adı artıq istifadə olunur.");
        let updated = { ...activeAccount, name, username, bio, avatar: profileImageData || activeAccount.avatar || "" };
        const saveButton = profileEditForm.querySelector('button[type="submit"]');
        if (saveButton.disabled) return;
        saveButton.disabled = true;
        saveButton.textContent = "Yadda saxlanılır...";
        try {
            const sb = window.nexoraSupabase;
            const { data: sessionData } = await sb?.auth?.getSession?.() || { data: { session: null } };
            const user = sessionData?.session?.user;
            if (!user) throw new Error("Sessiya tapılmadı. Hesabına yenidən daxil ol.");
            if (profileImageFile && user) {
                const extension = (profileImageFile.name.split(".").pop() || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "") || "jpg";
                const path = `${user.id}/${Date.now()}-${Math.random().toString(36).slice(2, 10)}.${extension}`;
                const { error: uploadError } = await sb.storage.from("avatars").upload(path, profileImageFile, { upsert: false, contentType: profileImageFile.type, cacheControl: "3600" });
                if (uploadError) throw new Error(`Şəkil yüklənmədi: ${uploadError.message || "Storage icazəsi və ya fayl limiti problemi"}`);
                const { data: publicUrlData } = sb.storage.from("avatars").getPublicUrl(path);
                updated.avatar = publicUrlData.publicUrl;
                const { error: profileError } = await sb.from("nexora_profiles").update({ name, username, bio, avatar_url: updated.avatar }).eq("id", user.id);
                if (profileError) throw profileError;
            } else if (user) {
                const { error: profileError } = await sb.from("nexora_profiles").update({ name, username, bio }).eq("id", user.id);
                if (profileError) throw profileError;
            }
            if (username !== oldUsername) migrateUsername(oldUsername, username);
            localStorage.setItem("nexoraAccounts", JSON.stringify(accounts.map(account => account.username === oldUsername ? updated : account)));
            profileImageData = updated.avatar;
            profileImageFile = null;
            applyAccount(updated);
        } catch (error) {
            console.error("NEXORA profil yeniləmə xətası:", error);
            showToast(error?.message || "Dəyişiklikləri yadda saxlamaq mümkün olmadı.");
            return;
        } finally {
            saveButton.disabled = false;
            saveButton.textContent = "Yadda saxla";
        }
        profileEditForm.reset();
        openSettingsView("menu");
        showToast("Profil məlumatların yeniləndi.");
    });
// STORY VIEWER
let storyViewer = null;
let storyObjectUrl = null;
let storyTimer = null;
let storyRemaining = 10000;
let storyStartedAt = 0;
let storyPaused = false;
let storyHeld = false;
let storyQueue = [];
let storyGroups = [];
let storyIndex = -1;
let storyOnEnd = null;
let storyNavigating = false;

function closeStoryViewer() {
    clearTimeout(storyTimer);

    if (storyViewer) {
        const video = storyViewer.querySelector("video");
        video?.pause();
        storyViewer.remove();
        storyViewer = null;
    }

    if (storyObjectUrl) {
        URL.revokeObjectURL(storyObjectUrl);
        storyObjectUrl = null;
    }

    storyPaused = false;
    storyHeld = false;
    storyOnEnd = null;
}

function openStoryViewer(file) {
    closeStoryViewer();

    storyObjectUrl = URL.createObjectURL(file);
    storyRemaining = 10000;

    const isVideo = file.type.startsWith("video/");

    storyViewer = document.createElement("div");
    storyViewer.className = "nexora-story-viewer";

    storyViewer.innerHTML = `
        <div class="nexora-story-progress">
            <div class="nexora-story-progress-fill"></div>
        </div>
        <button class="nexora-story-close" type="button">×</button>
        <div class="nexora-story-content"></div>
    `;

    document.body.appendChild(storyViewer);

    const content = storyViewer.querySelector(".nexora-story-content");

    if (isVideo) {
        const video = document.createElement("video");
        video.src = storyObjectUrl;
        video.autoplay = true;
        video.playsInline = true;
        video.controls = false;
        content.appendChild(video);

        video.addEventListener("ended", closeStoryViewer);
        video.addEventListener("error", () => {
            showToast("Video açıla bilmədi.");
            closeStoryViewer();
        });
    } else {
        const img = document.createElement("img");
        img.src = storyObjectUrl;
        img.alt = "Hekayə";
        content.appendChild(img);

        startStoryTimer();
    }

    storyViewer.querySelector(".nexora-story-close")
        .addEventListener("click", closeStoryViewer);

    const progress = storyViewer.querySelector(
        ".nexora-story-progress-fill"
    );

    if (!isVideo) {
        progress.style.transition = "width 10s linear";
        requestAnimationFrame(() => {
            progress.style.width = "100%";
        });
    }

    storyViewer.addEventListener("pointerdown", event => {
        if (event.target.closest("button")) return;

        storyHeld = false;
        storyPaused = true;

        clearTimeout(storyTimer);

        if (!isVideo) {
            storyRemaining -= Date.now() - storyStartedAt;
        }

        const video = storyViewer.querySelector("video");
        video?.pause();
    });

    storyViewer.addEventListener("pointerup", event => {
        if (event.target.closest("button")) return;

        if (!storyPaused) return;

        storyPaused = false;

        const video = storyViewer.querySelector("video");

        if (video) {
            video.play();
        } else {
            startStoryTimer();
        }
    });

    storyViewer.addEventListener("pointercancel", () => {
        if (!storyPaused) return;

        storyPaused = false;
        const video = storyViewer.querySelector("video");

        if (video) {
            video.play();
        } else {
            startStoryTimer();
        }
    });
}

function startStoryTimer() {
    clearTimeout(storyTimer);

    storyStartedAt = Date.now();

    storyTimer = setTimeout(() => {
        (storyOnEnd || closeStoryViewer)();
    }, Math.max(0, storyRemaining));
}

    // RENDER STORIES
async function renderStories() {
    const supabaseClient = window.nexoraSupabase;
    if (!supabaseClient) return;

    const { data: { user } } = await supabaseClient.auth.getUser();
    if (!user) return;

    const { data: stories, error } = await supabaseClient
        .from("nexora_stories")
        .select("*")
        .gt("expires_at", new Date().toISOString())
        .order("created_at", { ascending: false });

    if (error) {
        console.error("Stories error:", error);
        return;
    }
    // Hekayəni yalnız sahibi və onu izləyənlər görür
    const { data: followedRows, error: followError } = await supabaseClient
        .from("nexora_follows").select("following_id").eq("follower_id", user.id);
    if (followError) { console.error("Story follow filter:", followError); return; }
    const visibleIds = new Set([user.id, ...(followedRows || []).map(row => row.following_id)]);
    const visibleStories = (stories || []).filter(story => visibleIds.has(story.user_id) && !nxIsBlocked(story.user_id));

    // Hər istifadəçinin hekayələri bir yerdə (Instagram kimi): bir dairə, içində bir neçə hekayə
    const byUser = new Map();
    [...visibleStories].reverse().forEach(story => {   // köhnədən yeniyə
        if (!byUser.has(story.user_id)) byUser.set(story.user_id, []);
        byUser.get(story.user_id).push(story);
    });
    const groups = [...byUser.entries()]
        .map(([userId, list]) => ({ userId, list, latest: new Date(list[list.length - 1].created_at).getTime() }))
        .sort((a, b) => (a.userId === user.id ? -1 : b.userId === user.id ? 1 : b.latest - a.latest));

    const profileMap = new Map();
    if (groups.length) {
        const { data: profileRows } = await supabaseClient.from("nexora_profiles")
            .select("id, username, name, avatar_url").in("id", groups.map(group => group.userId));
        (profileRows || []).forEach(profile => profileMap.set(profile.id, profile));
    }

    const nextQueue = [];
    const nextGroups = groups.map(group => {
        const profile = profileMap.get(group.userId) || {};
        const info = {
            userId: group.userId,
            start: nextQueue.length,
            count: group.list.length,
            name: profile.name || profile.username || "İstifadəçi",
            username: profile.username || "",
            avatar: profile.avatar_url && profile.avatar_url.startsWith("https://") ? profile.avatar_url : ""
        };
        nextQueue.push(...group.list);
        return info;
    });
    storyQueue = nextQueue;
    storyGroups = nextGroups;

    const strip = document.querySelector(".story-strip");
    if (!strip) return;

    strip.querySelectorAll(".published-story").forEach(item => item.remove());

    nextGroups.forEach(group => {
        const button = document.createElement("button");
        button.className = "story published-story";
        button.type = "button";

        const ring = document.createElement("span");
        ring.className = "story-ring";
        if (group.avatar) {
            const avatarImg = document.createElement("img");
            avatarImg.src = group.avatar;
            avatarImg.alt = group.name;
            avatarImg.style.cssText = "width:100%;height:100%;border-radius:50%;object-fit:cover";
            ring.append(avatarImg);
        } else {
            const initialsBadge = document.createElement("b");
            initialsBadge.textContent = initials(group.name);
            ring.append(initialsBadge);
        }
        const label = document.createElement("small");
        label.textContent = group.userId === user.id ? "Sənin hekayən" : (group.username || group.name);
        label.style.cssText = "max-width:64px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap";
        button.append(ring, label);

        strip.appendChild(button);
        button.addEventListener("click", () => openStoryAt(group.start));
    });
}

// Qısa müddətli signed URL keşi: eyni hekayəyə təkrar keçid sürətli olsun.
const nxStoryUrlCache = new Map();
// Növbədə verilən sıradakı hekayəni aç
async function openStoryAt(index) {
    const sb = window.nexoraSupabase;
    const story = storyQueue[index];
    if (!sb || !story) { closeStoryViewer(); return; }
    if (storyNavigating) return;
    storyNavigating = true;
    try {
        const cacheKey = story.media_path;
        let cached = nxStoryUrlCache.get(cacheKey);
        if (!cached || cached.expires < Date.now()) {
            const { data, error } = await sb.storage.from("stories").createSignedUrl(cacheKey, 300);
            if (error || !data?.signedUrl) {
                showToast("Hekayə açıla bilmədi.");
                closeStoryViewer();
                return;
            }
            cached = { url: data.signedUrl, expires: Date.now() + 240000 };
            nxStoryUrlCache.set(cacheKey, cached);
            if (nxStoryUrlCache.size > 100) nxStoryUrlCache.delete(nxStoryUrlCache.keys().next().value);
        }
        if (!cached.url) {
            showToast("Hekayə açıla bilmədi.");
            closeStoryViewer();
            return;
        }
        storyIndex = index;
        await openPublishedStoryViewer(story, cached.url);
    } finally {
        storyNavigating = false;
    }
}

// delta = +1 sonrakı, -1 əvvəlki; yoxdursa ana səhifəyə qayıt
function storyGo(delta) {
    if (storyIndex < 0) { closeStoryViewer(); return; }   // bildirişdən açılan tək hekayə
    const next = storyIndex + delta;
    if (next < 0 || next >= storyQueue.length) {
        closeStoryViewer();
        showPage("feed");
        history.replaceState(null, "", "#feed");
        return;
    }
    openStoryAt(next);
}

    // OPEN PUBLISHED STORY
async function openPublishedStoryViewer(story, mediaUrl) {
    closeStoryViewer();
    const isVideo = story.media_type === "video";
    const sbStory = window.nexoraSupabase;
    storyViewer = document.createElement("div");
    storyViewer.className = "nexora-story-viewer";
    storyViewer.innerHTML = `
        <div class="nexora-story-progress"><div class="nexora-story-progress-fill"></div></div>
        <button class="nexora-story-close" type="button" aria-label="Bağla">×</button>
        <div class="nexora-story-content"></div>
    `;
    document.body.appendChild(storyViewer);
    const content = storyViewer.querySelector(".nexora-story-content");
    const group = storyGroups.find(item => storyIndex >= item.start && storyIndex < item.start + item.count);
    const segmentCount = group ? group.count : 1;
    const currentSegment = group ? storyIndex - group.start : 0;
    const progressBar = storyViewer.querySelector(".nexora-story-progress");
    progressBar.style.cssText += ";display:flex;gap:4px;background:transparent;overflow:visible";
    progressBar.replaceChildren();
    const segmentFills = [];
    for (let i = 0; i < segmentCount; i++) {
        const segment = document.createElement("div");
        segment.style.cssText = "flex:1;height:3px;background:rgba(255,255,255,.35);border-radius:10px;overflow:hidden";
        const fill = document.createElement("div");
        fill.className = "nexora-story-progress-fill";
        fill.style.width = i < currentSegment ? "100%" : "0";
        segment.append(fill); progressBar.append(segment); segmentFills.push(fill);
    }
    const progress = segmentFills[currentSegment];
    if (group) {
        const who = document.createElement("div"); who.className = "nexora-story-author";
        who.style.cssText = "position:absolute;top:max(26px,calc(env(safe-area-inset-top) + 14px));left:14px;z-index:3;display:flex;align-items:center;gap:8px;color:#fff;font:600 13px/1 inherit;pointer-events:none;text-shadow:0 1px 3px #0009";
        const whoAvatar = document.createElement("span"); whoAvatar.style.cssText = "width:30px;height:30px;border-radius:50%;background:#8b5cf6;display:grid;place-items:center;overflow:hidden;font-size:11px;font-weight:800";
        if (group.avatar) { const img=document.createElement("img"); img.src=group.avatar; img.alt=""; img.style.cssText="width:100%;height:100%;object-fit:cover"; whoAvatar.append(img); }
        else whoAvatar.textContent=initials(group.name);
        const whoName=document.createElement("span"); whoName.textContent=group.username?`@${group.username}`:group.name;
        who.append(whoAvatar,whoName); storyViewer.append(who);
    }
    const storyActions=document.createElement("div"); storyActions.className="story-interactions";
    storyActions.innerHTML=`
      <button type="button" class="story-like">♡ <span>0</span></button>
      <button type="button" class="story-open-comments">Şərhlər <span>0</span></button>
      <button type="button" class="story-share">↗ Paylaş</button>
      <button type="button" class="story-delete" hidden>⋯</button>
      <section class="story-comments-sheet" aria-label="Hekayə şərhləri" hidden>
        <div class="story-sheet-handle"></div>
        <header><strong>Şərhlər</strong><button type="button" class="story-sheet-close" aria-label="Bağla">×</button></header>
        <div class="story-comments-list"></div>
        <form class="story-comment-form"><input maxlength="240" placeholder="Hekayəyə şərh yaz..." autocomplete="off"><button type="submit">Göndər</button></form>
      </section>`;
    storyViewer.append(storyActions);
    const likeButton=storyActions.querySelector('.story-like');
    const likeCount=likeButton.querySelector('span');
    const commentsButton=storyActions.querySelector('.story-open-comments');
    const sheet=storyActions.querySelector('.story-comments-sheet');
    const commentsList=storyActions.querySelector('.story-comments-list');
    const commentForm=storyActions.querySelector('.story-comment-form');
    let currentUser=null, commentsCache=[];
    // getSession lokal keşdən oxunur; hər hekayədə getUser şəbəkə sorğusunu gözləmə.
    if (sbStory) { const {data}=await sbStory.auth.getSession(); currentUser=data?.session?.user||null; }
    const storyEntity=commentId=>`story:${story.id}${commentId?`|comment:${commentId}`:''}`;
    const notifyStoryUser=async(recipientId,kind,message,commentId)=>{
      if(currentUser && recipientId && recipientId!==currentUser.id)
        await sbStory.from('nexora_notifications').insert({id:nxUuid(),recipient_id:recipientId,actor_id:currentUser.id,kind,entity_id:storyEntity(commentId),message});
    };
    const notifyStoryOwner=(kind,message,commentId)=>notifyStoryUser(story.user_id,kind,message,commentId);
    function attachStoryCommentDelete(element,comment) {
      if(!currentUser || comment.user_id!==currentUser.id)return;
      const del=document.createElement('button');
      del.type='button';del.className='nx-hold-delete';del.textContent='Sil';del.hidden=true;
      del.addEventListener('click',async event=>{
        event.stopPropagation();
        if(!await nexoraConfirm('Bu hekayə şərhi silinsin?'))return;
        del.disabled=true;
        try{
          const {data,error}=await sbStory.from('nexora_story_comments')
            .delete().eq('id',comment.id).eq('user_id',currentUser.id).select('id');
          if(error)throw error;
          if(!data?.length)throw Error('Şərhi silmək icazəsi yoxdur. Supabase qaydalarını yoxla.');
          await loadStoryComments();
          showToast('Şərh silindi.');
        }catch(error){showToast(error.message||'Şərh silinmədi.');del.disabled=false;}
      });
      element.append(del);
      nxHoldToReveal(element,()=>{del.hidden=false;element.classList.add('nx-hold-active');});
    }
    async function loadStoryComments(){
      if(!sbStory||!story.id)return;
      const [{data:rows,error},{count}] = await Promise.all([
        sbStory.from('nexora_story_comments').select('id,body,user_id,parent_comment_id,created_at').eq('story_id',story.id).order('created_at',{ascending:true}),
        sbStory.from('nexora_story_comments').select('id',{count:'exact',head:true}).eq('story_id',story.id)
      ]);
      if(error){console.error(error);return;}
      commentsCache=rows||[];
      const ids=[...new Set(commentsCache.map(x=>x.user_id))];
      const {data:profiles}=ids.length?await sbStory.from('nexora_profiles').select('id,username,name,avatar_url').in('id',ids):{data:[]};
      const profileMap=new Map((profiles||[]).map(x=>[x.id,x]));
      commentsList.replaceChildren();
      const roots=commentsCache.filter(x=>!x.parent_comment_id);
      for(const comment of roots){
        const profile=profileMap.get(comment.user_id)||{};
        const row=document.createElement('article'); row.className='story-comment-item'; row.dataset.commentId=comment.id;
        const who=document.createElement('strong'); who.textContent=profile.username?`@${profile.username}`:(profile.name||'İstifadəçi');
        const body=document.createElement('span'); body.textContent=comment.body;
        const actions=document.createElement('div'); actions.className='story-comment-actions';
        const like=document.createElement('button'); like.type='button'; like.textContent='♡ Bəyən';
        const reply=document.createElement('button'); reply.type='button'; reply.textContent='Cavab ver';
        actions.append(like,reply); row.append(who,body,actions); commentsList.append(row);
        attachStoryCommentDelete(row,comment);
        const {count:likes}=await sbStory.from('nexora_story_comment_likes').select('id',{count:'exact',head:true}).eq('comment_id',comment.id);
        const {data:ownLike}=currentUser?await sbStory.from('nexora_story_comment_likes').select('id').eq('comment_id',comment.id).eq('user_id',currentUser.id).maybeSingle():{data:null};
        like.textContent=`${ownLike?'♥':'♡'} ${likes||0} · Bəyən`;
        like.classList.toggle('liked',!!ownLike);
        like.addEventListener('click',async()=>{
          if(!currentUser)return showToast('Bəyənmək üçün giriş et.');
          const {data:existing}=await sbStory.from('nexora_story_comment_likes').select('id').eq('comment_id',comment.id).eq('user_id',currentUser.id).maybeSingle();
          const result=existing?await sbStory.from('nexora_story_comment_likes').delete().eq('id',existing.id):await sbStory.from('nexora_story_comment_likes').insert({comment_id:comment.id,user_id:currentUser.id});
          if(result.error){console.error(result.error);showToast('Bəyənmə alınmadı.');return;} loadStoryComments();
        });
        reply.addEventListener('click',()=>{const input=commentForm.querySelector('input');input.value=`@${profile.username||profile.name||'istifadəçi'} `;input.dataset.parentCommentId=comment.id;});
        commentsCache.filter(x=>x.parent_comment_id===comment.id).forEach(child=>{
          const childProfile=profileMap.get(child.user_id)||{};const replyLine=document.createElement('div');replyLine.className='story-comment-reply';replyLine.dataset.commentId=child.id;
          const replyWho=document.createElement('strong');replyWho.textContent=childProfile.username?`@${childProfile.username}`:(childProfile.name||'İstifadəçi');
          const replyBody=document.createElement('span');replyBody.textContent=child.body;replyLine.append(replyWho,replyBody);row.append(replyLine);attachStoryCommentDelete(replyLine,child);
        });
      }
      commentsButton.querySelector('span').textContent=String(count||0);
    }
    async function refreshStoryLikes(){
      if(!sbStory||!story.id)return;
      const [{count},{data:ownLike}]=await Promise.all([
        sbStory.from('nexora_story_likes').select('id',{count:'exact',head:true}).eq('story_id',story.id),
        currentUser?sbStory.from('nexora_story_likes').select('id').eq('story_id',story.id).eq('user_id',currentUser.id).maybeSingle():Promise.resolve({data:null})
      ]);
      likeCount.textContent=String(count||0);likeButton.classList.toggle('liked',!!ownLike);likeButton.firstChild.nodeValue=ownLike?'♥ ':'♡ ';
    }
    likeButton.addEventListener('click',async()=>{
      if(!currentUser)return showToast('Bəyənmək üçün giriş et.');
      const {data:existing,error}=await sbStory.from('nexora_story_likes').select('id').eq('story_id',story.id).eq('user_id',currentUser.id).maybeSingle();
      if(error)return showToast('Bəyənmə alınmadı.');
      const result=existing?await sbStory.from('nexora_story_likes').delete().eq('id',existing.id):await sbStory.from('nexora_story_likes').insert({story_id:story.id,user_id:currentUser.id});
      if(result.error){console.error(result.error);return showToast('Bəyənmə alınmadı.');}
      if(!existing)await notifyStoryOwner('story_like',`@${activeAccount?.username||'istifadəçi'} hekayəni bəyəndi.`);
      refreshStoryLikes();
    });
    function pauseStoryForSheet(){
      if(storyPaused)return;storyPaused=true;
      if(isVideo)mediaEl.pause();else{clearTimeout(storyTimer);storyRemaining=Math.max(0,storyRemaining-(Date.now()-storyStartedAt));}
      const track=progress.parentElement.getBoundingClientRect().width||1;
      progress.style.transition='none';progress.style.width=`${(progress.getBoundingClientRect().width/track)*100}%`;
    }
    function resumeStoryFromSheet(){
      if(!storyPaused)return;storyPaused=false;
      const remaining=isVideo?Math.max(0,(mediaEl.duration-mediaEl.currentTime)*1000):storyRemaining;
      progress.getBoundingClientRect();progress.style.transition=`width ${remaining/1000}s linear`;progress.style.width='100%';
      if(isVideo)mediaEl.play();else startStoryTimer();
    }
    commentsButton.addEventListener('click',()=>{sheet.hidden=false;pauseStoryForSheet();loadStoryComments();});
    storyActions.querySelector('.story-sheet-close').addEventListener('click',()=>{sheet.hidden=true;resumeStoryFromSheet();});
    commentForm.addEventListener('submit',async event=>{
      event.preventDefault();const input=commentForm.querySelector('input');const body=input.value.trim();if(!body||!currentUser)return;
      const parent=input.dataset.parentCommentId||null;
      const newCommentId=nxUuid();
      const {error}=await sbStory.from('nexora_story_comments').insert({id:newCommentId,story_id:story.id,user_id:currentUser.id,body,parent_comment_id:parent});
      if(error){console.error(error);showToast('Şərh göndərilmədi.');return;}
      const parentAuthorId=parent?commentsCache.find(x=>x.id===parent)?.user_id:null;
      try{
        if(parentAuthorId!==story.user_id) await notifyStoryOwner(parent?'reply':'story_comment', parent?`@${activeAccount?.username||'istifadəçi'} hekayə şərhinə cavab verdi.`:`@${activeAccount?.username||'istifadəçi'} hekayənə şərh yazdı.`, newCommentId);
        if(parentAuthorId) await notifyStoryUser(parentAuthorId,'reply',`@${activeAccount?.username||'istifadəçi'} şərhinə cavab verdi.`,newCommentId);
      }catch(notifyError){console.warn('Story notification:',notifyError);}
      input.value='';delete input.dataset.parentCommentId;await loadStoryComments();
    });
    storyActions.querySelector('.story-share').addEventListener('click',()=>{
      if (story.expires_at && Date.parse(story.expires_at) <= Date.now()) {
        showToast('Hekayə mövcud deyil.');
        return;
      }
      pauseStoryForSheet();
      // Paylaşım pəncərəsi hekayə görüntüləyicisindən yuxarıda göstərilir.
      shareOverlay.style.zIndex="2147483000";
      storyShareResume=()=>{
        shareOverlay.style.removeProperty("z-index");
        if(storyViewer?.isConnected && !sheet.hidden) return;
        if(storyViewer?.isConnected) resumeStoryFromSheet();
      };
      openNexoraShare({type:'story',id:story.id,text:'Hekayəyə bax'});
    });
    const deleteButton=storyActions.querySelector('.story-delete');
    if(currentUser?.id===story.user_id){
      deleteButton.hidden=false;deleteButton.textContent='⋯';
      deleteButton.addEventListener('click',async()=>{
        const confirmed=await nexoraConfirm('Hekayəni silmək istədiyinizə əminsiniz?');if(!confirmed)return;
        try{
          const {error:deleteError}=await sbStory.from('nexora_stories').delete().eq('id',story.id).eq('user_id',currentUser.id);
          if(deleteError)throw deleteError;
          if(story.media_path){const {error:storageError}=await sbStory.storage.from('stories').remove([story.media_path]);if(storageError)console.warn('Story media cleanup:',storageError);}
          storyQueue=storyQueue.filter(item=>item.id!==story.id);closeStoryViewer();await renderStories();showToast('Hekayə silindi.');
        }catch(error){console.error(error);showToast('Hekayəni silmək mümkün olmadı.');}
      });
    }
    // Media görünüşünü şərh və bəyənmə sorğularına görə gecikdirmə.
    const mediaEl=isVideo?document.createElement('video'):document.createElement('img');
    mediaEl.style.pointerEvents='none';mediaEl.draggable=false;content.appendChild(mediaEl);
    storyViewer.style.userSelect='none';storyViewer.style.webkitUserSelect='none';storyViewer.style.webkitTouchCallout='none';
    storyViewer.addEventListener('contextmenu',event=>event.preventDefault());
    storyOnEnd=()=>storyGo(1);storyRemaining=10000;storyPaused=false;
    const startProgress=ms=>{progress.style.transition='none';progress.style.width='0%';progress.getBoundingClientRect();progress.style.transition=`width ${ms/1000}s linear`;progress.style.width='100%';};
    if(isVideo){mediaEl.src=mediaUrl;mediaEl.autoplay=true;mediaEl.playsInline=true;mediaEl.addEventListener('ended',()=>storyGo(1));mediaEl.addEventListener('error',()=>{showToast('Video açıla bilmədi.');storyGo(1);});mediaEl.addEventListener('loadedmetadata',()=>{storyRemaining=mediaEl.duration*1000;if(!storyPaused)startProgress(storyRemaining);});}
    else{mediaEl.src=mediaUrl;mediaEl.alt='Hekayə';startProgress(10000);startStoryTimer();}
    // Şərhlər və bəyənmələr arxa planda yüklənir.
    Promise.allSettled([refreshStoryLikes(),loadStoryComments()]).catch(error=>console.warn("Story extras:",error));
    let pressedAt=0,pressing=false;const viewerEl=storyViewer;
    viewerEl.addEventListener('pointerdown',event=>{
      if(event.target.closest('button,input,textarea,form,.story-interactions'))return;
      pressing=true;pressedAt=Date.now();if(storyPaused)return;storyPaused=true;
      if(isVideo)mediaEl.pause();else{clearTimeout(storyTimer);storyRemaining-=Date.now()-storyStartedAt;}
      const track=progress.parentElement.getBoundingClientRect().width||1;progress.style.transition='none';progress.style.width=`${(progress.getBoundingClientRect().width/track)*100}%`;
    });
    const releasePress=event=>{
      if(!pressing)return;pressing=false;const tap=event.type==='pointerup'&&Date.now()-pressedAt<250;
      if(tap){const rect=viewerEl.getBoundingClientRect();storyGo(event.clientX<rect.left+rect.width/2?-1:1);return;}
      if(!storyPaused||!sheet.hidden)return;storyPaused=false;
      const remaining=isVideo?Math.max(0,(mediaEl.duration-mediaEl.currentTime)*1000):storyRemaining;
      progress.getBoundingClientRect();progress.style.transition=`width ${remaining/1000}s linear`;progress.style.width='100%';
      if(isVideo)mediaEl.play();else startStoryTimer();
    };
    viewerEl.addEventListener('pointerup',releasePress);viewerEl.addEventListener('pointercancel',releasePress);
    storyViewer.querySelector('.nexora-story-close').addEventListener('click',closeStoryViewer);
    // Bildirişdən gəlibsə: şərh panelini aç, həmin şərhə sürüşdür və vurğula
    const focus=nxStoryFocus; nxStoryFocus=null;
    if(focus?.openComments){
      sheet.hidden=false;pauseStoryForSheet();
      if(focus.commentId){setTimeout(()=>{if(!nxFocusComment(commentsList,focus.commentId))showToast('Şərh tapılmadı, silinmiş ola bilər.');},200);}
    }
}

// STORY COMPOSER
function openStoryComposer(file) {
    showToast("hekayə hazırlama açıldı!");
    const previewUrl = URL.createObjectURL(file);
    const isVideo = file.type.startsWith("video/");

    const composer = document.createElement("div");
    composer.className = "story-composer";

    composer.innerHTML = `
        <div class="story-composer-top">
            <button class="story-cancel" type="button">×</button>
            <span>Hekayə hazırla</span>
        </div>

        <div class="story-composer-preview"></div>

        <div class="story-composer-bottom">
            <button class="story-cancel-text" type="button">Ləğv et</button>
            <button class="story-share" type="button">Paylaş</button>
        </div>
    `;

    document.body.appendChild(composer);

    const preview = composer.querySelector(".story-composer-preview");

    if (isVideo) {
        const video = document.createElement("video");
        video.src = previewUrl;
        video.autoplay = true;
        video.muted = true;
        video.loop = true;
        video.playsInline = true;
        preview.appendChild(video);
    } else {
        const img = document.createElement("img");
        img.src = previewUrl;
        img.alt = "Hekayə önizləməsi";
        preview.appendChild(img);
    }

    function closeComposer() {
        URL.revokeObjectURL(previewUrl);
        composer.remove();
    }

    composer.querySelectorAll(".story-cancel, .story-cancel-text")
        .forEach(button => {
            button.addEventListener("click", closeComposer);
        });

    composer.querySelector(".story-share")
        .addEventListener("click", async () => {
            const button = composer.querySelector(".story-share");

            button.disabled = true;
            button.textContent = "Paylaşılır...";

            try {
                await uploadAndPublishStory(file);
                closeComposer();
            } catch (error) {
                console.error(error);
                showToast("Hekayə paylaşılmadı. Yenidən yoxla.");
                button.disabled = false;
                button.textContent = "Paylaş";
            }
        });
}
    
// STORY FILE SELECT
const storyButton = $("#storyButton");
const storyFileInput = $("#storyFileInput");

storyButton?.addEventListener("click", () => {
    storyFileInput?.click();
});

storyFileInput?.addEventListener("change", () => {
    const file = storyFileInput.files?.[0];

    if (!file) return;

    if (
        !file.type.startsWith("image/") &&
        !file.type.startsWith("video/")
    ) {
        showToast("Yalnız şəkil və video seçə bilərsən.");
        storyFileInput.value = "";
        return;
    }

   openStoryComposer(file);
    storyFileInput.value = "";
});

async function uploadAndPublishStory(file) {
    const supabaseClient = window.nexoraSupabase;

    if (!supabaseClient) {
        showToast("Supabase bağlantısı tapılmadı.");
        return;
    }

    try {
        const { data: { user }, error: authError } =
            await supabaseClient.auth.getUser();

        if (authError) throw authError;
        if (!user) throw new Error("Hesabına daxil olmalısan.");

        const extension = file.name.split(".").pop().toLowerCase();
        const mediaType = file.type.startsWith("video/") ? "video" : "image";
        const filePath = `${user.id}/${crypto.randomUUID()}.${extension}`;

        const { error: uploadError } = await supabaseClient
            .storage
            .from("stories")
            .upload(filePath, file, {
                contentType: file.type,
                upsert: false
            });

        if (uploadError) throw uploadError;

        const { error: insertError } = await supabaseClient
            .from("nexora_stories")
            .insert({
                user_id: user.id,
                media_path: filePath,
                media_type: mediaType,
                caption: "",
                expires_at: new Date(
                    Date.now() + 24 * 60 * 60 * 1000
                ).toISOString()
            });

        if (insertError) {
            await supabaseClient.storage
                .from("stories")
                .remove([filePath]);

            throw insertError;
        }

        showToast("Hekayə uğurla paylaşıldı!");
        if (typeof renderStories ===
           "function") {
            renderStories();
        }
        openStoryViewer(file);

    } catch (error) {
        console.error("Story error:", error);
        showToast(error.message || "Hekayə paylaşılmadı.");
    }
}
    $("#notificationButton").addEventListener("click", () => {
        $("#notificationPanel").hidden = true;
        $("#notificationButton").setAttribute("aria-expanded", "false");
        const profileOpen = !nxProfilePanel.hidden;
        const currentPage = pages.find(page => page.classList.contains("active"));
        nxNotificationReturn = {
            profileOpen,
            pageId: currentPage?.id || "feed"
        };
        // Bildirişlər ayrıca səhifədir: açıq profil DOM-da saxlanır, amma ekranda gizlədilir.
        if (profileOpen) nxProfilePanel.hidden = true;
        showPage("notifications");
        history.pushState({ nxNotifications: true }, "", "#notifications");
    });

    function nxCloseNotifications(fromPopstate = false) {
        const destination = nxNotificationReturn;
        if (!destination) return;
        nxNotificationReturn = null;
        if (destination.profileOpen) {
            pages.forEach(page => {
                page.classList.remove("active");
                page.hidden = true;
            });
            nxPreviousPages.forEach(item => {
                item.page.hidden = item.hidden;
                item.page.classList.toggle("active", item.active);
            });
            nxProfilePanel.hidden = false;
            $$(".nav-link").forEach(link => link.classList.toggle("active", link.dataset.page === "profile"));
        } else {
            showPage(destination.pageId);
        }
        if (!fromPopstate) {
            const hash = destination.profileOpen ? "#profile" : `#${destination.pageId}`;
            history.replaceState(null, "", hash);
        }
    }
    $("#notificationsBack")?.addEventListener("click", () => {
        // Close immediately: history.back() alone can leave this page visible in the APK.
        if (nxNotificationReturn) {
            nxCloseNotifications();
        } else {
            showPage("feed");
            history.replaceState(null, "", "#feed");
        }
    });
    document.addEventListener("click", event => {
        const panel = $("#notificationPanel");
        if (!panel.hidden && !event.target.closest(".notification-wrap")) {
            panel.hidden = true;
            $("#notificationButton").setAttribute("aria-expanded", "false");
        }
    });
    $("#siteSearch").addEventListener("input", event => {
        const query = event.target.value.trim().toLocaleLowerCase("az");
        showPage("feed");
        $$("#postsList .post-card").forEach(post => post.classList.toggle("is-hidden", query !== "" && !post.textContent.toLocaleLowerCase("az").includes(query)));
    });
    $("#feedSort").addEventListener("change", event => {
        const cards = $$(".post-card", postsList).sort((a, b) => event.target.value === "popular"
            ? Number(b.dataset.likes || 0) - Number(a.dataset.likes || 0)
            : Number(b.dataset.order || 0) - Number(a.dataset.order || 0));
        cards.forEach(card => postsList.append(card));
    });
    // Restore the saved session only after page state and render functions are initialized.
    // localStorage giriş sübutu deyil: sessiya yoxlanmadan profil açılmasın.
    if (activeAccount?.username) {
        const cachedAccount=activeAccount;
        activeAccount=null;
        const sb=window.nexoraSupabase;
        if(sb) {
            sb.auth.getSession().then(({data,error})=>{
                if(error || !data?.session?.user) {
                    localStorage.removeItem("nexoraActiveAccount");
                    localStorage.removeItem("nexoraSupabaseUserId");
                    authGate.hidden=false;
                    return;
                }
                if(!activeAccount && cachedAccount.supabaseUserId===data.session.user.id) applyAccount(cachedAccount);
            }).catch(error=>{
                console.warn("Session restore:",error);
                authGate.hidden=false;
            });
        } else authGate.hidden=false;
    }

    window.addEventListener("storage", event => {
        if (!activeAccount) return;
        if (event.key === "nexoraPosts") renderPosts();
        if (event.key === "nexoraAccounts") { renderFollowUsers(); }
        if (event.key?.startsWith("nexoraFollowing:")) {
            renderFollowUsers();
            if (fixturesById.size) renderFixtures([...fixturesById.values()]);
        }
        if (event.key?.startsWith("nexoraBets:") && fixturesById.size) renderFixtures([...fixturesById.values()]);
        if (event.key === `nexoraNotifications:${activeAccount.username}`) renderNotifications();
    });

    // NEXORA - SEPARATE USER PROFILE
const nxProfileStyle = document.createElement("style");
nxProfileStyle.textContent = `
#nxPublicProfile { padding:24px; width:100%; }
#nxPublicProfile .nx-profile-top {
 display:flex; align-items:center; gap:16px; flex-wrap:wrap;
}
#nxPublicProfile .nx-profile-avatar {
 width:90px; height:90px; border-radius:50%; object-fit:cover;
}
#nxPublicProfile .nx-profile-stats {
 display:flex; gap:24px; margin:22px 0; flex-wrap:wrap;
}
#nxPublicProfile .nx-profile-stats button {
 border:0; background:transparent; cursor:pointer; color:inherit;
}
#nxPublicProfile .nx-profile-stats strong,
#nxPublicProfile .nx-profile-stats small { display:block; }
#nxPublicProfile .nx-profile-action {
 padding:10px 22px; border:0; border-radius:10px; cursor:pointer;
}
#nxPublicProfile .nx-profile-list {
 display:flex; flex-direction:column; gap:10px; margin-top:15px;
}
#nxPublicProfile .nx-profile-person {
 display:flex; align-items:center; gap:12px; padding:10px;
 border-radius:12px; cursor:pointer;
}
#nxPublicProfile .nx-profile-person img {
 width:42px; height:42px; border-radius:50%; object-fit:cover;
}
#nxPublicProfile .nx-profile-posts { margin-top:22px; }
#nxPublicProfile .nx-profile-back { margin-bottom:20px; }
#nxPublicProfile .nx-profile-bio { opacity:.75; margin-top:8px; }
`;
document.head.append(nxProfileStyle);

const nxProfileMain = document.querySelector("main");
const nxProfilePanel = document.createElement("section");
nxProfilePanel.id = "nxPublicProfile";
nxProfilePanel.hidden = true;
nxProfileMain.append(nxProfilePanel);

let nxPreviousPages = [];

async function nxOpenProfile(username) {
    const sb = window.nexoraSupabase;
    if (!sb || !username) return;

    // Profili dərhal göstər; şəbəkə sorğuları ekrana keçidi bloklamasın.
    if (nxProfilePanel.hidden || !nxPreviousPages.length) {
        nxPreviousPages = pages.map(page => ({page,hidden:page.hidden,active:page.classList.contains("active")}));
        history.pushState({nxProfile:true},"",location.href);
    }
    pages.forEach(page => {page.classList.remove("active");page.hidden=true;});
    nxProfilePanel.hidden=false;
    nxProfilePanel.innerHTML='<div class="empty-state" role="status">Profil yüklənir...</div>';
    const openToken=Symbol("profile");
    nxProfilePanel._openToken=openToken;
    try {
        const {data:{session}} = await sb.auth.getSession();
        const user=session?.user;
        if (!user) return;
        let profile = null;
let profileError = null;

if (username === activeAccount?.username) {
    const result = await sb
        .from("nexora_profiles")
        .select("id, username, name, bio, avatar_url, is_private")
        .eq("id", user.id)
        .single();

    profile = result.data;
    profileError = result.error;
} else {
    const result = await sb
        .from("nexora_profiles")
        .select("id, username, name, bio, avatar_url, is_private")
        .eq("username", username)
        .single();

    profile = result.data;
    profileError = result.error;
}

if (profileError) throw profileError;
        if(nxIsBlocked(profile.id)){nxCloseProfile();showToast("Bu profil əlçatan deyil.");return;}

        const [followersResult,followingResult,followResult,countsResult,requestResult] = await Promise.all([
            sb.from("nexora_follows").select("follower_id").eq("following_id",profile.id),
            sb.from("nexora_follows").select("following_id").eq("follower_id",profile.id),
            sb.from("nexora_follows").select("id").eq("follower_id",user.id).eq("following_id",profile.id).maybeSingle(),
            sb.rpc("nexora_profile_counts",{target_user:profile.id}),
            sb.from("nexora_follow_requests").select("id").eq("requester_id",user.id).eq("target_id",profile.id).maybeSingle()
        ]);
        if (followersResult.error) throw followersResult.error;
        if (followingResult.error) throw followingResult.error;
        if (followResult.error) throw followResult.error;
        if (countsResult.error) throw countsResult.error;
        const followers=followersResult.data||[],following=followingResult.data||[];
        const existingFollow=followResult.data;
        const pendingRequest=!requestResult.error && Boolean(requestResult.data);
        const profileCounts=countsResult.data?.[0]||{post_count:0,follower_count:followers.length,following_count:following.length};
        if(nxProfilePanel.hidden || nxProfilePanel._openToken!==openToken)return;
        // Paylaşımlar arxa planda yenilənir, profilin açılmasını ləngitmir.
        loadPosts().catch(error=>console.warn("Profile posts:",error));
        // Profil artıq açıqdırsa (məs. ikiqat toxunuş) əvvəlki səhifə yaddaşını pozma
        if (nxProfilePanel.hidden || !nxPreviousPages.length) {
            nxPreviousPages = pages.map(page => ({
                page,
                hidden: page.hidden,
                active: page.classList.contains("active")
            }));
            history.pushState({ nxProfile: true }, "", location.href);
        }

        pages.forEach(page => {
            page.classList.remove("active");
            page.hidden = true;
        });

        nxProfilePanel.hidden = false;
        nxProfilePanel.replaceChildren();

        const back = document.createElement("button");
        back.className = "outline-button nx-profile-back";
        back.textContent = "← Geri";
        back.onclick = () => (history.state?.nxProfile ? history.back() : nxCloseProfile());
        nxProfilePanel.append(back);

        const top = document.createElement("div");
        top.className = "nx-profile-top";

       const avatar = document.createElement("div");
avatar.className = "nx-profile-avatar";
avatar.style.display = "flex";
avatar.style.alignItems = "center";
avatar.style.justifyContent = "center";
avatar.style.overflow = "hidden";
avatar.style.background = "#8b5cf6";
avatar.style.color = "white";
avatar.style.fontWeight = "bold";
avatar.style.fontSize = "30px";

if (profile.avatar_url && profile.avatar_url.startsWith("https://")) {
    const avatarImage = document.createElement("img");
    avatarImage.src = profile.avatar_url;
    avatarImage.alt = "Profil şəkli";
    avatarImage.style.width = "100%";
    avatarImage.style.height = "100%";
    avatarImage.style.objectFit = "cover";

    avatarImage.onerror = () => {
        avatarImage.remove();
        avatar.textContent = (profile.name || profile.username || "N").trim().split(/\s+/).slice(0,2).map(part => part[0]).join("").toUpperCase();
    };

    avatar.append(avatarImage);
} else {
    avatar.textContent = (profile.name || profile.username || "N").trim().split(/\s+/).slice(0,2).map(part => part[0]).join("").toUpperCase();
}

        const info = document.createElement("div");
        const name = document.createElement("h2");
        name.textContent = profile.name || profile.username;

        const handle = document.createElement("p");
        handle.textContent = "@" + profile.username;

        const bio = document.createElement("p");
        bio.className = "nx-profile-bio";
        bio.textContent = profile.bio || "Bio əlavə edilməyib.";

        info.append(name, handle, bio);
        top.append(avatar, info);
        nxProfilePanel.append(top);

        const stats = document.createElement("div");
        stats.className = "nx-profile-stats";

        const makeStat = (count, label, action) => {
            const button = document.createElement("button");
            const strong = document.createElement("strong");
            strong.textContent = count;
            const small = document.createElement("small");
            small.textContent = label;
            button.append(strong, small);
            button.onclick = action;
            return button;
        };

        stats.append(
            makeStat(
                String(profileCounts.post_count ?? getPosts().filter(p => p.username === profile.username).length),
                "Paylaşım",
                () => {}
            ),
            makeStat(String(profileCounts.follower_count ?? followers.length), "İzləyici",
                () => { if (!profile.is_private || profile.id === user.id || existingFollow) nxShowRelations(profile, "followers"); }),
            makeStat(String(profileCounts.following_count ?? following.length), "İzlədikləri",
                () => { if (!profile.is_private || profile.id === user.id || existingFollow) nxShowRelations(profile, "following"); })
        );

        const followerNumber = stats.children[1]?.querySelector("strong");
        if (followerNumber) followerNumber.dataset.followerOf = profile.id;
        nxProfilePanel.append(stats);

        if (profile.id !== user.id) {
            const followButton = document.createElement("button");
            followButton.type = "button";
            followButton.className = "follow-toggle nx-profile-action" + (existingFollow ? " following" : pendingRequest ? " requested" : "");
            followButton.dataset.id = profile.id;
            followButton.dataset.username = profile.username;
            followButton.textContent = existingFollow ? "İzləyirsən" : pendingRequest ? "İstək göndərildi" : "İzlə";
            followButton.setAttribute("aria-pressed", String(Boolean(existingFollow)));
            nxProfilePanel.append(followButton);
            const blockButton=document.createElement("button");
            blockButton.type="button";blockButton.className="nx-profile-block-button";
            blockButton.textContent="🚫 Blokla";
            blockButton.addEventListener("click",()=>nxBlockUser(profile));
            nxProfilePanel.append(blockButton);
        }

        const canSeePrivate = !profile.is_private || profile.id === user.id || Boolean(existingFollow);
        if (!canSeePrivate) {
            const locked = document.createElement("div");
            locked.className = "private-profile-notice";
            locked.innerHTML = '<strong>🔒 Bu hesab gizlidir</strong><p>Paylaşımları, izləyiciləri və izlədiklərini görmək üçün izləmə istəyi göndər.</p>';
            nxProfilePanel.append(locked);
            return;
        }

        // Public-profile posts and videos use the same tabs as the owner's profile.
        // Only load this UI after the privacy/follow gate above has passed.
        const tabShell=document.createElement("section");
        tabShell.className="nx-public-profile-content";
        const tabBar=document.createElement("div");
        tabBar.className="nx-profile-tabs nx-public-profile-tabs";
        tabBar.setAttribute("role","tablist");
        tabBar.setAttribute("aria-label","Profil məzmunu");
        const iconMarkup={
            posts:'<rect x="3" y="3" width="18" height="18" rx="4"/><path d="M8 8h8M8 12h8M8 16h5"/>',
            videos:'<rect x="3.2" y="3" width="17.6" height="18" rx="4"/><path d="M3.7 9h16.6M8 3l3.8 6M15.1 3l3.8 6"/><path d="m10.2 12.5 5 3-5 3z"/>'
        };
        const panels={};
        const buttons={};
        ["posts","videos"].forEach((type,index)=>{
            const button=document.createElement("button");
            button.type="button";button.setAttribute("role","tab");
            button.dataset.publicProfileTab=type;
            button.setAttribute("aria-selected",String(index===0));
            button.classList.toggle("active",index===0);
            button.innerHTML='<span class="nx-profile-tab-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">'+iconMarkup[type]+'</svg></span><span>'+(type==="posts"?"Paylaşımlar":"Videolar")+'</span>';
            buttons[type]=button;tabBar.append(button);
            const panel=document.createElement("div");
            panel.className="nx-public-profile-pane";
            panel.setAttribute("role","tabpanel");
            panel.hidden=index!==0;
            panel.id="nxPublicProfile"+(type==="posts"?"Posts":"Videos");
            panels[type]=panel;
        });
        tabShell.append(tabBar,panels.posts,panels.videos);
        nxProfilePanel.append(tabShell);
        function switchPublicTab(type){
            Object.keys(buttons).forEach(key=>{
                buttons[key].classList.toggle("active",key===type);
                buttons[key].setAttribute("aria-selected",String(key===type));
                panels[key].hidden=key!==type;
            });
        }
        Object.keys(buttons).forEach(key=>buttons[key].addEventListener("click",()=>switchPublicTab(key)));
        panels.posts.innerHTML='<div class="empty-state">Paylaşımlar yüklənir...</div>';
        panels.videos.innerHTML='<div class="empty-state">Videolar yüklənir...</div>';
        try{
            const [postResult,videoResult]=await Promise.all([
                sb.from("nexora_posts").select("id,user_id,body,media_url,media_type,created_at")
                    .eq("user_id",profile.id).order("created_at",{ascending:false}).limit(100),
                sb.from("nexora_posts").select("id,media_url,body,created_at")
                    .eq("user_id",profile.id).eq("media_type","video")
                    .order("created_at",{ascending:false}).limit(100)
            ]);
            if(postResult.error)throw postResult.error;
            if(videoResult.error)throw videoResult.error;
            if(nxProfilePanel.hidden||nxProfilePanel._openToken!==openToken)return;
            // Public profiles are visible to all signed-in visitors. For private
            // profiles recheck an accepted follow in the database, never a pending request.
            let canViewContent = !profile.is_private || profile.id === user.id;
            if (!canViewContent) {
                const followCheck = await sb.from("nexora_follows")
                    .select("id").eq("follower_id",user.id)
                    .eq("following_id",profile.id).maybeSingle();
                canViewContent = !followCheck.error && Boolean(followCheck.data);
            }
            if(!canViewContent){
                tabShell.remove();
                const warning=document.createElement("div");
                warning.className="private-profile-notice";
                warning.textContent="🔒 Bu hesabın paylaşımları gizlidir.";
                nxProfilePanel.append(warning);
                return;
            }
            const rawPosts=postResult.data||[];
            const postIds=rawPosts.map(p=>p.id);
            let postLikes=[],postComments=[];
            if(postIds.length){
                const [likesResponse,commentsResponse]=await Promise.all([
                    sb.from("nexora_post_likes").select("post_id,user_id").in("post_id",postIds),
                    sb.from("nexora_post_comments").select("id,post_id,user_id,body,parent_comment_id,created_at").in("post_id",postIds).order("created_at",{ascending:true})
                ]);
                if(likesResponse.error)throw likesResponse.error;
                if(commentsResponse.error)throw commentsResponse.error;
                postLikes=likesResponse.data||[];
                postComments=commentsResponse.data||[];
            }
            const commentAuthors=[...new Set(postComments.map(c=>c.user_id))];
            const commentProfiles=new Map();
            if(commentAuthors.length){
                const people=await sb.from("nexora_profiles").select("id,username,name").in("id",commentAuthors);
                if(people.error)throw people.error;
                (people.data||[]).forEach(p=>commentProfiles.set(p.id,p));
            }
            if(nxProfilePanel.hidden||nxProfilePanel._openToken!==openToken)return;
            const posts=rawPosts.map(post=>{
                const likes=postLikes.filter(like=>like.post_id===post.id);
                return {
                    id:post.id,userId:post.user_id,isOwn:post.user_id===user.id,
                    isFollowing:Boolean(existingFollow),followPending:pendingRequest,
                    name:profile.name||profile.username,username:profile.username,
                    avatar:profile.avatar_url||"",text:post.body||"",
                    media:post.media_url||"",likes:likes.length,
                    likedBy:[],isLikedByMe:likes.some(like=>like.user_id===user.id),
                    comments:postComments.filter(comment=>comment.post_id===post.id).map(comment=>{
                        const author=commentProfiles.get(comment.user_id)||{};
                        return {id:comment.id,parentId:comment.parent_comment_id,userId:comment.user_id,
                            username:author.username||"",name:author.name||author.username||"İstifadəçi",
                            text:comment.body,created:new Date(comment.created_at).getTime(),
                            likes:0,likedByMe:false};
                    }),
                    created:new Date(post.created_at).getTime()
                };
            });
            panels.posts.replaceChildren();
            if(posts.length)posts.forEach(post=>panels.posts.append(buildPost(post)));
            else panels.posts.innerHTML='<div class="empty-state">Hələ paylaşım yoxdur.</div>';
            const videoRows=(videoResult.data||[]).filter(item=>/^https:\/\//i.test(item.media_url||""));
            panels.videos.replaceChildren();
            if(videoRows.length){
                const videoIds=videoRows.map(v=>v.id);
                const likes=await sb.from("nexora_post_likes").select("post_id").in("post_id",videoIds);
                if(likes.error)throw likes.error;
                if(nxProfilePanel.hidden||nxProfilePanel._openToken!==openToken)return;
                const likeCounts=new Map();
                (likes.data||[]).forEach(like=>likeCounts.set(like.post_id,(likeCounts.get(like.post_id)||0)+1));
                const grid=document.createElement("div");
                grid.className="nx-video-grid";
                videoRows.forEach(item=>{
                    const button=document.createElement("button");
                    button.type="button";button.className="nx-video-tile";
                    button.setAttribute("aria-label","Profil videolarına bax");
                    const video=document.createElement("video");
                    video.src=item.media_url;video.preload="metadata";video.muted=true;video.playsInline=true;
                    const overlay=document.createElement("span");overlay.className="nx-video-overlay";
                    const title=document.createElement("span");title.textContent="▶ Video";
                    const count=document.createElement("span");count.textContent="♥ "+(likeCounts.get(item.id)||0);
                    overlay.append(title,count);button.append(video,overlay);
                    button.addEventListener("click",()=>{
                        window.nexoraOpenProfileVideo?.(item.id,profile.id);
                    });
                    grid.append(button);
                });
                panels.videos.append(grid);
            }else panels.videos.innerHTML='<div class="empty-state">Hələ video paylaşılmayıb.</div>';
        }catch(contentError){
            if(nxProfilePanel.hidden||nxProfilePanel._openToken!==openToken)return;
            panels.posts.innerHTML='<div class="empty-state">Paylaşımları yükləmək mümkün olmadı.</div>';
            panels.videos.innerHTML='<div class="empty-state">Videoları yükləmək mümkün olmadı.</div>';
            console.error("Public profile content:",contentError);
        }

    } catch (error) {
        console.error("Profile error:", error);
        showToast("Profil açıla bilmədi.");
    }
}

function nxCloseProfile() {
    nxProfilePanel.hidden = true;

    nxPreviousPages.forEach(item => {
        item.page.hidden = item.hidden;
        item.page.classList.toggle("active", item.active);
    });
    // Heç bir səhifə aktiv qalmayıbsa ana səhifəyə qayıt
    if (!pages.some(page => page.classList.contains("active"))) showPage("feed");
    // İstifadəçilər səhifəsi boş qalıbsa yenilə (səhifəni yeniləmədən görünsün)
    if (document.getElementById("users")?.classList.contains("active") && !document.querySelector("#allUsers .follow-user")) renderAllUsers();
}
// ---- Bildirişdən açılan tək paylaşım səhifəsi ----
const nxPostViewPage = document.getElementById("postView");
const nxPostViewBody = document.getElementById("postViewBody");
let nxPostViewPrev = null;

async function nxOpenPostView({ postId, commentId = null, openComments = false, actorId = null, parentId = null }) {
    if (!nxPostViewPage || !nxPostViewBody || !postId) return;
    nxExtraPostIds.add(postId);
    try { await loadPosts(); } catch (error) { console.error("Posts load:", error); }
    const post = getPosts().find(item => String(item.id) === String(postId));
    if (!post) {
        nxExtraPostIds.delete(postId);
        showToast("Bu paylaşım silinib və ya sənə açıq deyil.");
        return;
    }
    // Köhnə bildirişlərdə şərhin ID-si yoxdur: həmin istifadəçinin ən son şərhini tap
    let targetCommentId = commentId;
    if (!targetCommentId && actorId && openComments) {
        const candidates = (post.comments || []).filter(item => item.userId === actorId && (!parentId || item.parentId === parentId));
        targetCommentId = candidates.sort((a, b) => b.created - a.created)[0]?.id || null;
    }
    if (!nxPostViewPrev) {
        nxPostViewPrev = pages.map(page => ({ page, hidden: page.hidden, active: page.classList.contains("active") }));
        history.pushState({ nxPostView: true }, "", "#post");
    }
    pages.forEach(page => { page.classList.remove("active"); page.hidden = true; });
    nxPostViewPage.hidden = false;
    nxPostViewPage.classList.add("active");
    const card = buildPost(post);
    nxPostViewBody.replaceChildren(card);
    window.scrollTo({ top: 0 });
    if (openComments || targetCommentId) {
        const comments = $(".comments", card);
        comments?.classList.add("open");
        document.body.classList.add("comments-sheet-open");
        if (targetCommentId) {
            setTimeout(() => { if (!nxFocusComment(comments, targetCommentId)) showToast("Şərh tapılmadı, silinmiş ola bilər."); }, 220);
        }
    }
}

function nxClosePostView() {
    if (!nxPostViewPrev) return;
    document.body.classList.remove("comments-sheet-open");
    nxPostViewBody?.replaceChildren();
    nxExtraPostIds.clear();
    nxPostViewPrev.forEach(item => {
        item.page.hidden = item.hidden;
        item.page.classList.toggle("active", item.active);
    });
    nxPostViewPage?.classList.remove("active");
    nxPostViewPrev = null;
}
document.getElementById("postViewBack")?.addEventListener("click", () => {
    if (history.state?.nxPostView) history.back();
    else nxClosePostView();
});

// ---- Bildirişdən açılan hekayə ----
let nxStoryFocus = null;
async function nxOpenStoryById(storyId, commentId = null, openComments = false) {
    const sb = window.nexoraSupabase;
    if (!sb || !storyId) return;
    nxStoryFocus = (openComments || commentId) ? { commentId, openComments: true } : null;
    let index = storyQueue.findIndex(item => String(item.id) === String(storyId));
    if (index < 0) { await renderStories().catch(() => {}); index = storyQueue.findIndex(item => String(item.id) === String(storyId)); }
    if (index >= 0) { await openStoryAt(index); return; }
    // İzləmədiyin adamın hekayəsi (məs. şərhinə cavab): növbəni pozmadan tək hekayə kimi aç
    const { data: story, error } = await sb.from("nexora_stories").select("*").eq("id", storyId).maybeSingle();
    if (error || !story || (story.expires_at && new Date(story.expires_at) <= new Date())) {
        nxStoryFocus = null;
        showToast("Bu hekayənin vaxtı bitib və ya silinib.");
        return;
    }
    const { data: signed, error: signedError } = await sb.storage.from("stories").createSignedUrl(story.media_path, 300);
    if (signedError || !signed?.signedUrl) { nxStoryFocus = null; showToast("Hekayə açıla bilmədi."); return; }
    storyIndex = -1;
    await openPublishedStoryViewer(story, signed.signedUrl);
}

window.addEventListener("popstate", () => {
    if (nxPostViewPrev) { nxClosePostView(); return; }
    if (nxNotificationReturn && document.getElementById("notifications")?.classList.contains("active")) {
        nxCloseNotifications(true);
        return;
    }
    if (nxProfilePanel.hidden) return;
    document.getElementById("nxRelationPage")?.remove();
    nxCloseProfile();
});

// Open profiles by clicking post author
document.addEventListener("click", event => {
    const head = event.target.closest(".post-head");
    if (!head) return;

    const handle = head.querySelector(".post-author small");
    const match = handle?.textContent.match(/^@([^\s·]+)/);

    if (match) {
        nxOpenProfile(match[1]);
    }
   });

    // NEXORA PROFILE NAVIGATION FIX

// Profil açıq olarkən aşağı menyudan başqa bölməyə keç
document.addEventListener("click", event => {
    const nav = event.target.closest("[data-page]");

    if (!nav || nxProfilePanel.hidden) return;

    const relationPage = document.getElementById("nxRelationPage");
    if (relationPage) relationPage.remove();

    nxCloseProfile();
}, true);


// İzləyicilər və izlədikləri üçün ayrıca tam ekran səhifəsi
async function nxShowRelations(profile, initialTab) {
    const sb = window.nexoraSupabase;
    if (!sb) return;

    document.getElementById("nxRelationPage")?.remove();

    const page = document.createElement("section");
    page.id = "nxRelationPage";
    page.className = "nx-relation-page";

    const shell = document.createElement("div");
    shell.className = "nx-relation-shell";

    const head = document.createElement("div");
    head.className = "nx-relation-head";
    const back = document.createElement("button");
    back.type = "button";
    back.className = "outline-button";
    back.textContent = "← Geri";
    const titleBox = document.createElement("div");
    const title = document.createElement("h2");
    title.textContent = profile.name || profile.username;
    const sub = document.createElement("small");
    sub.textContent = "@" + profile.username;
    titleBox.append(title, sub);
    head.append(back, titleBox);

    const tabs = document.createElement("div");
    tabs.className = "nx-relation-tabs";
    const makeTab = (key, label) => {
        const tab = document.createElement("button");
        tab.type = "button";
        tab.className = "nx-relation-tab";
        tab.dataset.tab = key;
        const count = document.createElement("strong");
        count.textContent = "0";
        const text = document.createElement("span");
        text.textContent = label;
        tab.append(count, text);
        return tab;
    };
    const followersTab = makeTab("followers", "İzləyicilər");
    const followingTab = makeTab("following", "İzlədikləri");
    tabs.append(followersTab, followingTab);

    const list = document.createElement("div");
    list.className = "nx-relation-list";
    list.innerHTML = '<div class="empty-state">Yüklənir...</div>';

    shell.append(head, tabs, list);
    page.append(shell);
    document.body.append(page);

    const closePage = () => {
        page.remove();
        document.removeEventListener("keydown", onKey);
        document.removeEventListener("nx-follow-changed", onFollowChanged);
    };
    const onKey = event => { if (event.key === "Escape") closePage(); };
    back.addEventListener("click", closePage);
    document.addEventListener("keydown", onKey);

    let me = null;
    let followerIds = [];
    let followingIds = [];
    let myFollowing = new Set();
    const byId = new Map();
    let currentTab = initialTab === "following" ? "following" : "followers";

    function updateCounts() {
        followersTab.querySelector("strong").textContent = String(followerIds.length);
        followingTab.querySelector("strong").textContent = String(followingIds.length);
    }

    function draw(tab) {
        currentTab = tab;
        followersTab.classList.toggle("active", tab === "followers");
        followingTab.classList.toggle("active", tab === "following");
        const ids = tab === "followers" ? followerIds : followingIds;
        list.replaceChildren();

        const people = ids
            .map(id => byId.get(id))
            .filter(Boolean)
            .sort((a, b) => (a.name || a.username).localeCompare(b.name || b.username, "az"));

        if (!people.length) {
            const empty = document.createElement("div");
            empty.className = "empty-state";
            empty.textContent = tab === "followers" ? "Hələ izləyici yoxdur." : "Hələ heç kimi izləmir.";
            list.append(empty);
            return;
        }

        const openPerson = person => async () => {
            // Profil artıq açıqdırsa, "Geri" əvvəlki səhifəyə qayıtsın
            const keep = !nxProfilePanel.hidden;
            const previous = nxPreviousPages;
            closePage();
            await nxOpenProfile(person.username);
            if (keep) nxPreviousPages = previous;
        };

        people.filter(person=>!nxIsBlocked(person.id)).forEach(person => {
            list.append(nxMakeFollowRow(person, [...myFollowing], me, openPerson(person)));
        });
    }

    // İzləmə dəyişəndə siyahını yenidən yükləmədən say və düymələr yenilənir
    function onFollowChanged(event) {
        const { targetId, following, meId } = event.detail;
        if (following) myFollowing.add(targetId); else myFollowing.delete(targetId);
        if (profile.id === meId) {
            followingIds = following
                ? [...new Set([...followingIds, targetId])]
                : followingIds.filter(id => id !== targetId);
            updateCounts();
        } else if (profile.id === targetId) {
            followerIds = following
                ? [...new Set([...followerIds, meId])]
                : followerIds.filter(id => id !== meId);
            updateCounts();
        }
    }
    document.addEventListener("nx-follow-changed", onFollowChanged);

    try {
        const { data: sessionData } = await sb.auth.getSession();
        me = sessionData?.session?.user?.id || null;

        const [followersRes, followingRes, mineRes] = await Promise.all([
            sb.from("nexora_follows").select("follower_id").eq("following_id", profile.id),
            sb.from("nexora_follows").select("following_id").eq("follower_id", profile.id),
            me ? sb.from("nexora_follows").select("following_id").eq("follower_id", me) : Promise.resolve({ data: [] })
        ]);
        if (followersRes.error) throw followersRes.error;
        if (followingRes.error) throw followingRes.error;
        if (mineRes.error) throw mineRes.error;

        followerIds = [...new Set((followersRes.data || []).map(row => row.follower_id))];
        followingIds = [...new Set((followingRes.data || []).map(row => row.following_id))];
        myFollowing = new Set((mineRes.data || []).map(row => row.following_id));

        const allIds = [...new Set([...followerIds, ...followingIds])];
        if (allIds.length) {
            const { data: people, error } = await sb
                .from("nexora_profiles")
                .select("id, username, name, avatar_url")
                .in("id", allIds);
            if (error) throw error;
            (people || []).forEach(person => byId.set(person.id, person));
        }
        // Siyahıda görünməyən (profili olmayan) id-ləri say xaricində saxlama
        followerIds = followerIds.filter(id => byId.has(id));
        followingIds = followingIds.filter(id => byId.has(id));

        updateCounts();
        followersTab.addEventListener("click", () => draw("followers"));
        followingTab.addEventListener("click", () => draw("following"));
        draw(currentTab);
    } catch (error) {
        console.error("Relations error:", error);
        list.innerHTML = '<div class="empty-state">Siyahı yüklənmədi.</div>';
    }
}

    // NEXORA - SUPABASE FOLLOW SYSTEM

const nxPendingFollowIds = new Set();
async function nxGetFollowData() {
    const sb = window.nexoraSupabase;

    if (!sb) {
        throw new Error("Supabase bağlantısı tapılmadı.");
    }

    const { data: sessionData, error: sessionError } =
        await sb.auth.getSession();

    if (sessionError) throw sessionError;

    let user = sessionData.session?.user;

    if (!user) {
        const { data, error } = await sb.auth.getUser();

        if (error) throw error;
        user = data.user;
    }

    if (!user) {
        throw new Error("Hesaba yenidən daxil olmalısan.");
    }

    const { data: profiles, error: profileError } = await sb
        .from("nexora_profiles")
        .select("id, username, name, bio, avatar_url, is_private");

    if (profileError) throw profileError;

    const { data: follows, error: followsError } = await sb
        .from("nexora_follows")
        .select("follower_id, following_id");

    if (followsError) throw followsError;

    // Pending private-account requests must survive page refresh and list rerenders.
    const { data: pendingRows, error: pendingError } = await sb
        .from("nexora_follow_requests")
        .select("target_id")
        .eq("requester_id", user.id);
    if (pendingError) {
        console.warn("Follow requests could not be loaded:", pendingError);
    } else {
        nxPendingFollowIds.clear();
        (pendingRows || []).forEach(row => nxPendingFollowIds.add(row.target_id));
    }

    return {
        user,
        profiles: (profiles || []).filter(p=>!nxIsBlocked(p.id)),
        follows: (follows || []).filter(f=>!nxIsBlocked(f.follower_id)&&!nxIsBlocked(f.following_id))
    };
}


function nxMakeFollowRow(person, followingIds, selfId, onOpen) {
    const row = document.createElement("div");
    row.className = "follow-user";

    const label = (person.name || person.username || "N").trim().split(/\s+/).slice(0, 2).map(part => part[0]).join("").toLocaleUpperCase("az");

    // Sol tərəf: loqo (profil şəkli)
    const avatar = document.createElement("span");
    avatar.className = "avatar";
    if (person.avatar_url?.startsWith("https://")) {
        const img = document.createElement("img");
        img.src = person.avatar_url;
        img.alt = "";
        img.onerror = () => { img.remove(); avatar.textContent = label; };
        avatar.append(img);
    } else {
        avatar.textContent = label;
    }

    // Ortada: ad və istifadəçi adı
    const details = document.createElement("span");
    details.className = "follow-user-details";
    const name = document.createElement("strong");
    name.textContent = person.name || person.username;
    const handle = document.createElement("small");
    handle.textContent = "@" + person.username;
    details.append(name, handle);

    const openPersonProfile = onOpen || (() => nxOpenProfile(person.username));
    details.addEventListener("click", openPersonProfile);
    avatar.addEventListener("click", openPersonProfile);

    row.append(avatar, details);

    // Sağda: İzlə / İzləyirsən
    if (person.id !== selfId) {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "follow-toggle";
        button.dataset.username = person.username;
        button.dataset.id = person.id;
        const isFollowing = followingIds.includes(person.id);
        const isPending = !isFollowing && nxPendingFollowIds.has(person.id);
        button.textContent = isFollowing ? "İzləyirsən" : isPending ? "İstək göndərildi" : "İzlə";
        button.classList.toggle("following", isFollowing);
        button.classList.toggle("requested", isPending);
        button.classList.toggle("pending", isPending);
        button.setAttribute("aria-pressed", String(isFollowing));
        row.append(button);
    }
    return row;
}


// İstifadəçilər siyahısı və statistika
async function renderFollowUsers() {
    if (!activeAccount) return;

    const list = $("#followUsers");

    try {
        const { user, profiles, follows } = await nxGetFollowData();

        const followingIds = follows
            .filter(item => item.follower_id === user.id)
            .map(item => item.following_id);

        const followerCount = follows.filter(
            item => item.following_id === user.id
        ).length;

        const followingCount = followingIds.length;

        const followerNumber = $("#followerCount strong");
        const followingNumber = $("#followingCount strong");

        if (followerNumber) {
            followerNumber.textContent = String(followerCount);
        }

        if (followingNumber) {
            followingNumber.textContent = String(followingCount);
        }

        const query = ($("#followSearch")?.value || "")
            .trim().toLocaleLowerCase("az");

        const others = profiles.filter(person =>
            person.id !== user.id &&
            `${person.name || ""} ${person.username}`
                .toLocaleLowerCase("az").includes(query)
        );

        if (list) {
            list.replaceChildren();
            if (!others.length) {
                list.textContent = "Başqa istifadəçi tapılmadı.";
            } else {
                others.forEach(person => list.append(nxMakeFollowRow(person, followingIds)));
            }
        }


    } catch (error) {
        console.error("Follow list error:", error);
        showToast("Xəta: " + (error.message
    || error));
    }
}


// Bütün qeydiyyatdan keçmiş profillər üçün ayrıca səhifə
async function renderAllUsers() {
    const list = $("#allUsers");
    if (!list || !activeAccount) return;
    list.innerHTML = '<div class="empty-state">İstifadəçilər yüklənir...</div>';
    try {
        const { user, profiles, follows } = await nxGetFollowData();
        const followingIds = follows.filter(row => row.follower_id === user.id).map(row => row.following_id);
        const query = ($("#allUsersSearch")?.value || "").trim().toLocaleLowerCase("az");
        const people = profiles.filter(person => person.id !== user.id && !nxIsBlocked(person.id) && `${person.name || ""} ${person.username || ""}`.toLocaleLowerCase("az").includes(query));
        list.replaceChildren();
        if (!people.length) {
            list.innerHTML = '<div class="empty-state">Axtarışa uyğun istifadəçi tapılmadı.</div>';
            return;
        }
        people.sort((a,b) => (a.name || a.username).localeCompare(b.name || b.username, "az"));
        people.forEach(person => {
            const row = nxMakeFollowRow(person, followingIds);
            row.querySelector(".avatar")?.addEventListener("click", () => nxOpenProfile(person.username));
            row.querySelector(".follow-user-details")?.addEventListener("click", () => nxOpenProfile(person.username));
            const block = document.createElement("button");
            block.type="button";block.className="nx-list-block-button";
            block.textContent="Blokla";block.title="@"+person.username+" hesabını blokla";
            block.addEventListener("click",event=>{event.stopPropagation();nxBlockUser(person);});
            row.append(block);
            list.append(row);
        });
    } catch (error) {
        console.error("All users error:", error);
        list.innerHTML = '<div class="empty-state">İstifadəçiləri yükləmək mümkün olmadı. Supabase icazələrini yoxla.</div>';
    }
}

$("#allUsersSearch")?.addEventListener("input", renderAllUsers);

// ===== Ani izləmə (səhifə yenilənmir) =====
// Düymə dərhal dəyişir, Supabase isə arxa planda yenilənir. Xəta olsa, əvvəlki vəziyyətə qayıdır.
const nxFollowBusy = new Set();
function buttonlessUpdateFollow(targetId, username) {
    nxPendingFollowIds.add(targetId);
    document.querySelectorAll(`.follow-toggle[data-id="${targetId}"], .follow-toggle[data-username="${username}"]`).forEach(button => { button.textContent="İstək göndərildi"; button.classList.add("requested","pending"); button.disabled=false; });
    showToast("Gizli hesaba izləmə istəyi göndərildi.");
}

function nxApplyFollowUI(target, isFollowing, delta) {
    document.querySelectorAll(".follow-toggle").forEach(btn => {
        if (btn.dataset.id !== target.id && btn.dataset.username !== target.username) return;
        btn.textContent = isFollowing ? "İzləyirsən" : "İzlə";
        btn.classList.toggle("following", isFollowing);
        btn.classList.remove("requested","pending");
        btn.setAttribute("aria-pressed", String(isFollowing));
    });
    // Mənim "İzlədiklərim" sayı
    [$("#followingCount strong"), $("#infoFollowing")].forEach(el => {
        if (el) el.textContent = String(Math.max(0, (Number(el.textContent) || 0) + delta));
    });
    // Açıq olan profilin "İzləyici" sayı
    document.querySelectorAll(`[data-follower-of="${target.id}"]`).forEach(el => {
        el.textContent = String(Math.max(0, (Number(el.textContent) || 0) + delta));
    });
}

async function nxSetFollow(target, wantFollow) {
    const sb = window.nexoraSupabase;
    if (!sb || nxFollowBusy.has(target.id)) return;
    nxFollowBusy.add(target.id);

    const delta = wantFollow ? 1 : -1;

    let meId = null;
    let optimisticApplied = false;
    try {
        const { data: sessionData } = await sb.auth.getSession();
        meId = sessionData?.session?.user?.id || null;
        if (!meId) throw new Error("Hesaba daxil ol.");
        if (meId === target.id) throw new Error("Özünü izləyə bilməzsən.");
        if(nxIsBlocked(target.id))throw new Error("Bu istifadəçi əlçatan deyil.");

        if (!wantFollow && target.pendingRequest) {
            const {error} = await sb.from("nexora_follow_requests").delete()
                .eq("requester_id",meId).eq("target_id",target.id);
            if(error) throw error;
            nxPendingFollowIds.delete(target.id);
            document.querySelectorAll(".follow-toggle").forEach(button=>{
                if(button.dataset.id===target.id || (target.username && button.dataset.username===target.username)){
                    button.classList.remove("requested","pending");
                    button.disabled=false;
                    button.textContent="İzlə";
                }
            });
            showToast("İzləmə istəyi ləğv edildi.");
            return;
        }
        if (wantFollow) {
            const {data:targetProfile,error:targetError} = await sb.from("nexora_profiles").select("is_private,username").eq("id",target.id).maybeSingle();
            if (targetError) throw targetError;
            if (targetProfile?.is_private) {
                const {error:requestError} = await sb.from("nexora_follow_requests").insert({requester_id:meId,target_id:target.id});
                if (requestError && requestError.code !== "23505") throw requestError;
                if (!requestError) await sb.from("nexora_notifications").insert({recipient_id:target.id,actor_id:meId,kind:"follow_request",message:`@${activeAccount.username} səni izləmək istəyir.`});
                buttonlessUpdateFollow(target.id, targetProfile.username);
                return;
            }
        }
        nxApplyFollowUI(target, wantFollow, delta);
        optimisticApplied = true;

        if (wantFollow) {
            const { data: existing, error: checkError } = await sb
                .from("nexora_follows").select("id")
                .eq("follower_id", meId).eq("following_id", target.id).limit(1);
            if (checkError) throw checkError;
            if (!existing?.length) {
                const { error } = await sb.from("nexora_follows")
                    .insert({ follower_id: meId, following_id: target.id });
                if (error && error.code !== "23505") throw error;
                await sb.from("nexora_notifications").insert({recipient_id:target.id,actor_id:meId,kind:"follow",message:`@${activeAccount.username} səni izləməyə başladı.`});
            }
        } else {
            const { error } = await sb.from("nexora_follows").delete()
                .eq("follower_id", meId).eq("following_id", target.id);
            if (error) throw error;
        }

        document.dispatchEvent(new CustomEvent("nx-follow-changed", {
            detail: { targetId: target.id, following: wantFollow, meId }
        }));

        // Arxa planda: hekayə zolağı və oyun kartlarındakı izlənənlər
        renderStories?.();
        if (typeof renderFixtures === "function" && fixturesById?.size) {
            renderFixtures([...fixturesById.values()]);
        }
    } catch (error) {
        console.error("Follow action error:", error);
        if (optimisticApplied) nxApplyFollowUI(target, !wantFollow, -delta);   // geri qaytar
        showToast(error.message || "Əməliyyat alınmadı.");
    } finally {
        nxFollowBusy.delete(target.id);
    }
}

document.addEventListener("click", async event => {
    const button = event.target.closest(".follow-toggle");
    if (!button || !activeAccount) return;

    event.preventDefault();
    event.stopImmediatePropagation();

    let { id, username } = button.dataset;
    if (!id && username) {
        const { data } = await window.nexoraSupabase
            .from("nexora_profiles").select("id").eq("username", username).maybeSingle();
        id = data?.id;
    }
    if (!id) return;

    nxSetFollow({ id, username, pendingRequest: button.classList.contains("requested") || button.classList.contains("pending") }, !button.classList.contains("following") && !button.classList.contains("requested") && !button.classList.contains("pending"));
}, true);

// Axtarış yazıldıqca siyahını yenilə
$("#followSearch")?.addEventListener("input", renderFollowUsers);

    window.nexoraOpenProfile = nxOpenProfile;
    window.nexoraShowRelations = nxShowRelations;
    window.nexoraRenderFollowUsers = renderFollowUsers;
    window.nexoraRenderAllUsers = renderAllUsers;
    $("#followerCount")?.addEventListener("click", () => openOwnRelations("followers"));
    $("#followingCount")?.addEventListener("click", () => openOwnRelations("following"));
    async function openOwnRelations(tab) {
        const sb = window.nexoraSupabase;
        const { data: { user } } = await sb.auth.getUser();
        if (!user) return showToast("Hesaba daxil olmalısan.");
        const { data: profile, error } = await sb.from("nexora_profiles").select("id, username, name, bio, avatar_url, is_private").eq("id", user.id).single();
        if (error) return showToast("Profil məlumatı yüklənmədi.");
        nxShowRelations(profile, tab);
    }
    
});



