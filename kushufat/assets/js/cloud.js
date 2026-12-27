"use strict";
/* كشوفات المواقع — الطبقة السحابية متعددة الشركات (Firebase Auth + Cloud Firestore) */
(function(){
  var FB = window.KushufatFB;
  if(!FB) return;

  var MODE_KEY = "kushufat-mode"; // "local" | ""
  var origRender = render;
  var origRenderSites = renderSites;
  var origOpenMenu = openMenu;

  var cloud = {
    mode: "loading", // "loading" | "auth" | "local" | "cloud"
    authTab: "login", // "login" | "register" | "invite"
    authErr: "",
    authOk: "",
    authBusy: false,
    inviteCodeParam: "",
    registering: false,
    user: null,
    profile: null,
    company: null,
    adminTab: "sites", // "sites" | "team"
    siteDocs: {},      // sid -> doc data
    monthDocs: {},     // sid -> { [mk]: doc data }
    teamUsers: [],     // users[]
    invites: [],       // invites[]
    lastInvite: null,  // { code, link, siteNames }
    pendingWrites: 0,
    autoOpenedOnce: false,
    unsubs: [],
    monthUnsubs: [],
    siteDocUnsubs: [],
    subscribedMonth: null,
    subscribedSiteIdsKey: ""
  };

  window.KushufatCloud = cloud;

  /* قراءة ?invite=CODE من الرابط */
  try {
    var sp = new URLSearchParams(location.search);
    var invParam = (sp.get("invite") || "").trim().toUpperCase();
    if(invParam){
      cloud.inviteCodeParam = invParam;
      cloud.authTab = "invite";
    }
  } catch(e){}

  function fbErrorAr(err){
    var code = (err && err.code) || "";
    var msg = (err && err.message) || "";
    if(code === "auth/invalid-email") return "البريد الإلكتروني غير صالح";
    if(code === "auth/user-disabled") return "هذا الحساب معطّل";
    if(code === "auth/user-not-found" || code === "auth/wrong-password" || code === "auth/invalid-credential")
      return "البريد الإلكتروني أو كلمة المرور غير صحيحة";
    if(code === "auth/email-already-in-use") return "هذا البريد الإلكتروني مسجّل بالفعل";
    if(code === "auth/weak-password") return "كلمة المرور ضعيفة — اكتب 6 أحرف على الأقل";
    if(code === "auth/too-many-requests") return "محاولات كثيرة — انتظر قليلاً وحاول مرة ثانية";
    if(code === "auth/network-request-failed") return "لا يوجد اتصال بالإنترنت — تحقق من الشبكة";
    if(code === "permission-denied") return "ليست لديك صلاحية لتنفيذ هذا الإجراء";
    if(msg && /[؀-ۿ]/.test(msg)) return msg;
    return "حدث خطأ غير متوقع: " + (code || msg || "حاول مرة ثانية");
  }

  function genInviteCode(){
    var chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    var arr = new Uint8Array(8);
    if(window.crypto && crypto.getRandomValues) crypto.getRandomValues(arr);
    else for(var i=0;i<8;i++) arr[i]=Math.floor(Math.random()*256);
    var out = "KSH-";
    for(var j=0;j<8;j++) out += chars[arr[j] % chars.length];
    return out;
  }

  function inviteUrlFor(code){
    var base = location.origin + location.pathname;
    return base + "?invite=" + encodeURIComponent(code);
  }

  function copyText(txt, okMsg){
    if(navigator.clipboard && navigator.clipboard.writeText){
      navigator.clipboard.writeText(txt).then(function(){ toast(okMsg || "تم النسخ"); }).catch(function(){ fallbackCopy(txt, okMsg); });
    } else fallbackCopy(txt, okMsg);
  }
  function fallbackCopy(txt, okMsg){
    var ta = document.createElement("textarea");
    ta.value = txt; ta.style.position = "fixed"; ta.style.opacity = "0";
    document.body.appendChild(ta); ta.select();
    try{ document.execCommand("copy"); toast(okMsg || "تم النسخ"); }catch(e){ toast("تعذّر النسخ"); }
    ta.remove();
  }

  function fmtTs(ts){
    if(!ts) return "";
    var d = null;
    if(typeof ts.toDate === "function") d = ts.toDate();
    else if(ts.seconds) d = new Date(ts.seconds * 1000);
    else if(ts instanceof Date) d = ts;
    if(!d || isNaN(d.getTime())) return "";
    try{
      return d.toLocaleString(isEn() ? "en-US" : "ar-EG", { day:"numeric", month:"short", hour:"2-digit", minute:"2-digit" });
    }catch(e){
      return d.getFullYear()+"-"+pad2(d.getMonth()+1)+"-"+pad2(d.getDate())+" "+pad2(d.getHours())+":"+pad2(d.getMinutes());
    }
  }

  /* زر الخروج / الدخول الظاهر دائماً في الشريط العلوي */
  function updateLogoutBtn(){
    var btn = document.getElementById("logoutBtn");
    if(!btn) return;
    var lbl = document.getElementById("logoutLabel");
    if(cloud.mode === "cloud" || cloud.mode === "local"){
      var isLocal = cloud.mode === "local";
      var text = isLocal ? T("headerSignIn") : T("headerLogout");
      var aria = isLocal ? T("headerSignInAria") : T("headerLogoutAria");
      btn.hidden = false;
      btn.classList.toggle("is-signin", isLocal);
      btn.setAttribute("data-mode", isLocal ? "local" : "cloud");
      if(lbl) lbl.textContent = text;
      btn.setAttribute("aria-label", aria);
      btn.setAttribute("title", aria);
    } else {
      btn.hidden = true;
    }
  }

  /* ---------- شريط الرأس وحالة المزامنة ---------- */
  function updateHeader(){
    var hdr = document.getElementById("hdrAccount");
    var sp = document.getElementById("syncPill");
    var sub = document.getElementById("brandSub");
    var fn = document.getElementById("footNote");
    if(!hdr) return;
    updateLogoutBtn();

    if(cloud.mode === "cloud" && cloud.profile){
      var cname = (cloud.company && cloud.company.name) || "الشركة";
      var isAdm = cloud.profile.role === "admin";
      hdr.innerHTML =
        '<span class="company-pill" title="'+esc(cname)+'">'+esc(cname)+'</span>'+
        '<span class="role-pill '+(isAdm?"admin":"supervisor")+'">'+(isAdm?T("roleAdmin"):T("roleSupervisor"))+'</span>';
      if(sub) sub.textContent = isAdm ? (isEn() ? "Manager · Cloud Sync" : "لوحة المدير · مزامنة سحابية") : (isEn() ? "Supervisor · Cloud Sync" : "حساب مشرف · مزامنة سحابية");
      if(fn) fn.textContent = isEn() ? (cname + " data is cloud-synced, isolated, and works offline.") : ("بيانات شركة «"+cname+"» محفوظة ومعزولة سحابياً وتعمل أوفلاين.");
      updateSyncPill();
    } else if(cloud.mode === "local"){
      hdr.innerHTML = '<span class="role-pill local">'+esc(T("roleLocal"))+'</span>';
      if(sub) sub.textContent = isEn() ? "Local Mode · Saved on this device" : "كشوف شهرية · محفوظة في هذا الجهاز";
      if(fn) fn.textContent = T("localBannerText");
      if(sp) sp.hidden = true;
    } else {
      hdr.innerHTML = "";
      if(sub) sub.textContent = T("appSub");
      if(sp) sp.hidden = true;
    }
  }

  function updateSyncPill(){
    var sp = document.getElementById("syncPill");
    if(!sp) return;
    if(cloud.mode !== "cloud"){ sp.hidden = true; return; }
    sp.hidden = false;
    if(!navigator.onLine){
      sp.className = "sync-pill offline";
      sp.textContent = isEn() ? "Offline" : "أوفلاين";
    } else if(cloud.pendingWrites > 0){
      sp.className = "sync-pill syncing";
      sp.textContent = T("syncSaving");
    } else {
      sp.className = "sync-pill online";
      sp.textContent = isEn() ? "Synced" : "متصل";
    }
  }

  window.addEventListener("online", updateSyncPill);
  window.addEventListener("offline", updateSyncPill);

  /* ---------- إدارة المستمعين (Listeners) ---------- */
  function clearArr(arr){
    while(arr.length){
      var u = arr.pop();
      try{ if(typeof u === "function") u(); }catch(e){}
    }
  }
  function detachAllListeners(){
    clearArr(cloud.unsubs);
    clearArr(cloud.monthUnsubs);
    clearArr(cloud.siteDocUnsubs);
    cloud.siteDocs = {};
    cloud.monthDocs = {};
    cloud.teamUsers = [];
    cloud.invites = [];
    cloud.subscribedMonth = null;
    cloud.subscribedSiteIdsKey = "";
  }

  function rebuildStateFromCloud(opts){
    opts = opts || {};
    var sites = [];
    var mk = ui.month;
    var sids = Object.keys(cloud.siteDocs);
    sids.forEach(function(sid){
      var sd = cloud.siteDocs[sid];
      if(!sd) return;
      var mMap = cloud.monthDocs[sid] || {};
      var dataObj = {};
      var notesObj = {};
      var metaMap = {};
      Object.keys(mMap).forEach(function(mKey){
        var md = mMap[mKey];
        if(md){
          dataObj[mKey] = md.cells ? JSON.parse(JSON.stringify(md.cells)) : {};
          if(typeof md.note === "string") notesObj[mKey] = md.note;
          metaMap[mKey] = {
            updatedBy: md.updatedBy || "",
            updatedByName: md.updatedByName || "",
            updatedAt: md.updatedAt || null
          };
        }
      });
      var baseWorkers = Array.isArray(sd.workers) ? sd.workers.slice() : [];
      var curMonthDoc = mMap[mk];
      var workers = (curMonthDoc && Array.isArray(curMonthDoc.workers))
        ? curMonthDoc.workers.slice()
        : baseWorkers;

      sites.push({
        id: sid,
        name: sd.name || T("sitesHeading"),
        zone: sd.zone || "",
        type: sd.type === "guards" ? "guards" : "workers",
        workers: workers,
        data: dataObj,
        notes: notesObj,
        _meta: {
          updatedByName: (metaMap[mk] && metaMap[mk].updatedByName) || sd.updatedByName || "",
          updatedAt: (metaMap[mk] && metaMap[mk].updatedAt) || sd.updatedAt || null
        },
        _monthMeta: metaMap
      });
    });

    state = { sites: sites };

    /* إذا كان المشرف عنده موقع واحد فقط، افتحه له مباشرة في أول دخول */
    if(cloud.profile && cloud.profile.role === "supervisor" && !cloud.autoOpenedOnce && sites.length === 1){
      var assigned = cloud.profile.assignedSites || [];
      if(assigned.length === 1){
        cloud.autoOpenedOnce = true;
        ui.siteId = sites[0].id;
        ui.view = "sheet";
      }
    }

    /* إذا الموقع المفتوح اتحذف أو اتشالت صلاحيته، ارجع لقائمة المواقع */
    if(ui.view === "sheet" && ui.siteId && !siteById(ui.siteId)){
      ui.view = "sites";
      ui.siteId = null;
    }

    if(!opts.skipRender){
      safeCloudRender(opts.isLocalEcho);
    }
  }

  function safeCloudRender(isLocalEcho){
    /* لا تقاطع نافذة منبثقة مفتوحة أو كتابة في خانة البحث */
    var modalOpen = document.getElementById("modalRoot") && document.getElementById("modalRoot").innerHTML.trim() !== "";
    if(modalOpen) return;
    if(isLocalEcho && ui.view === "sheet") return;
    var activeEl = document.activeElement;
    if(activeEl && activeEl.id === "siteSearch") return;
    render();
  }

  function syncMonthListeners(mk){
    if(cloud.mode !== "cloud" || !cloud.profile || !cloud.profile.active) return;
    var cid = cloud.profile.companyId;
    var sids = Object.keys(cloud.siteDocs).sort();
    var key = mk + "|" + sids.join(",");
    if(cloud.subscribedMonth === mk && cloud.subscribedSiteIdsKey === key) return;
    cloud.subscribedMonth = mk;
    cloud.subscribedSiteIdsKey = key;

    clearArr(cloud.monthUnsubs);
    sids.forEach(function(sid){
      var ref = FB.doc(FB.db, "companies", cid, "sites", sid, "months", mk);
      var unsub = FB.onSnapshot(ref, { includeMetadataChanges: true }, function(snap){
        if(!cloud.monthDocs[sid]) cloud.monthDocs[sid] = {};
        if(snap.exists()) cloud.monthDocs[sid][mk] = snap.data();
        else delete cloud.monthDocs[sid][mk];
        var isEcho = snap.metadata && snap.metadata.hasPendingWrites;
        rebuildStateFromCloud({ isLocalEcho: isEcho });
        updateSyncPill();
      }, function(err){
        if(err && err.code !== "permission-denied") console.warn("month listener:", err);
      });
      cloud.monthUnsubs.push(unsub);
    });
  }

  function subscribeAdminData(cid){
    clearArr(cloud.siteDocUnsubs);
    var sitesRef = FB.collection(FB.db, "companies", cid, "sites");
    var unsubSites = FB.onSnapshot(sitesRef, function(snap){
      var nextDocs = {};
      snap.forEach(function(d){ nextDocs[d.id] = d.data(); });
      cloud.siteDocs = nextDocs;
      syncMonthListeners(ui.month);
      rebuildStateFromCloud();
    }, function(err){
      console.warn("admin sites listener:", err);
      toast(fbErrorAr(err));
    });
    cloud.siteDocUnsubs.push(unsubSites);

    /* قائمة مستخدمي الشركة */
    var uq = FB.query(FB.collection(FB.db, "users"), FB.where("companyId", "==", cid));
    var unsubUsers = FB.onSnapshot(uq, function(snap){
      var list = [];
      snap.forEach(function(d){
        var data = d.data();
        data.uid = data.uid || d.id;
        list.push(data);
      });
      list.sort(function(a,b){
        if(a.role === "admin" && b.role !== "admin") return -1;
        if(b.role === "admin" && a.role !== "admin") return 1;
        return (a.name || "").localeCompare(b.name || "", "ar");
      });
      cloud.teamUsers = list;
      if(ui.view === "sites" && cloud.adminTab === "team") safeCloudRender();
    }, function(err){
      console.warn("users listener:", err);
    });
    cloud.siteDocUnsubs.push(unsubUsers);

    /* قائمة الدعوات */
    var iq = FB.query(FB.collection(FB.db, "invites"), FB.where("companyId", "==", cid));
    var unsubInv = FB.onSnapshot(iq, function(snap){
      var list = [];
      snap.forEach(function(d){
        var data = d.data();
        data.code = data.code || d.id;
        list.push(data);
      });
      list.sort(function(a,b){
        var ta = (a.createdAt && a.createdAt.seconds) || 0;
        var tb = (b.createdAt && b.createdAt.seconds) || 0;
        return tb - ta;
      });
      cloud.invites = list;
      if(ui.view === "sites" && cloud.adminTab === "team") safeCloudRender();
    }, function(err){
      console.warn("invites listener:", err);
    });
    cloud.siteDocUnsubs.push(unsubInv);
  }

  function subscribeSupervisorData(cid, assignedSites){
    /* مهم جداً: المشرف لا يستدعي list على collection(sites) أبداً — يقرأ كل موقع مخصص له بـ getDoc/onSnapshot فردي */
    clearArr(cloud.siteDocUnsubs);
    clearArr(cloud.monthUnsubs);
    cloud.siteDocs = {};
    cloud.subscribedMonth = null;
    cloud.subscribedSiteIdsKey = "";

    var ids = Array.isArray(assignedSites) ? assignedSites.filter(Boolean) : [];
    if(!ids.length){
      state = { sites: [] };
      render();
      return;
    }

    ids.forEach(function(sid){
      var ref = FB.doc(FB.db, "companies", cid, "sites", sid);
      var unsub = FB.onSnapshot(ref, function(snap){
        if(snap.exists()){
          cloud.siteDocs[sid] = snap.data();
        } else {
          delete cloud.siteDocs[sid];
        }
        syncMonthListeners(ui.month);
        rebuildStateFromCloud();
      }, function(err){
        console.warn("supervisor site listener:", sid, err);
      });
      cloud.siteDocUnsubs.push(unsub);
    });
  }

  function loadCloudSession(user){
    detachAllListeners();
    cloud.user = user;
    cloud.profile = null;
    cloud.company = null;
    cloud.mode = "loading";
    cloud.autoOpenedOnce = false;
    updateHeader();
    render();

    var prevRoleKey = "";
    var unsubProfile = FB.onSnapshot(FB.doc(FB.db, "users", user.uid), function(snap){
      if(!snap.exists()){
        cloud.profile = null;
        cloud.mode = "cloud";
        updateHeader();
        render();
        return;
      }
      var prof = snap.data();
      cloud.profile = prof;
      cloud.mode = "cloud";

      /* الاستماع لبيانات الشركة */
      if(!cloud.company || cloud.company._id !== prof.companyId){
        var unsubComp = FB.onSnapshot(FB.doc(FB.db, "companies", prof.companyId), function(csnap){
          if(csnap.exists()){
            cloud.company = csnap.data();
            cloud.company._id = csnap.id;
            updateHeader();
            if(ui.view === "sites") safeCloudRender();
          }
        }, function(){});
        cloud.unsubs.push(unsubComp);
      }

      updateHeader();

      if(prof.active === false){
        clearArr(cloud.siteDocUnsubs);
        clearArr(cloud.monthUnsubs);
        cloud.siteDocs = {};
        state = { sites: [] };
        render();
        return;
      }

      var roleKey = prof.role + "|" + prof.companyId + "|" + ((prof.assignedSites || []).slice().sort().join(","));
      if(roleKey !== prevRoleKey){
        prevRoleKey = roleKey;
        if(prof.role === "admin"){
          subscribeAdminData(prof.companyId);
        } else {
          subscribeSupervisorData(prof.companyId, prof.assignedSites || []);
        }
      }
    }, function(err){
      console.warn("profile listener:", err);
      toast(fbErrorAr(err));
    });
    cloud.unsubs.push(unsubProfile);
  }

  /* ---------- عمليات الحفظ السحابي ---------- */
  function trackWrite(promise){
    cloud.pendingWrites++;
    updateSyncPill();
    return promise.then(function(res){
      cloud.pendingWrites = Math.max(0, cloud.pendingWrites - 1);
      updateSyncPill();
      return res;
    }).catch(function(err){
      cloud.pendingWrites = Math.max(0, cloud.pendingWrites - 1);
      updateSyncPill();
      console.error("Firestore write error:", err);
      toast(fbErrorAr(err));
      throw err;
    });
  }

  function cloudCreateSite(site){
    var cid = cloud.profile.companyId;
    var ref = FB.doc(FB.db, "companies", cid, "sites", site.id);
    var p = FB.setDoc(ref, {
      id: site.id,
      name: site.name,
      zone: site.zone || "",
      type: site.type,
      workers: site.workers || [],
      createdAt: FB.serverTimestamp(),
      updatedAt: FB.serverTimestamp(),
      updatedBy: cloud.user.uid,
      updatedByName: cloud.profile.name || ""
    });
    trackWrite(p);
    /* إذا كان موقع مثال يحتوي على بيانات شهر حالي، نحفظ الشهر أيضاً */
    if(site.data && Object.keys(site.data).length){
      Object.keys(site.data).forEach(function(mk){
        cloudSaveMonth(site, mk);
      });
    }
  }

  function cloudUpdateSiteMeta(site){
    if(cloud.profile.role !== "admin") return;
    var cid = cloud.profile.companyId;
    var ref = FB.doc(FB.db, "companies", cid, "sites", site.id);
    trackWrite(FB.updateDoc(ref, {
      name: site.name,
      zone: site.zone || "",
      workers: site.workers || [],
      updatedAt: FB.serverTimestamp(),
      updatedBy: cloud.user.uid,
      updatedByName: cloud.profile.name || ""
    }));
  }

  function cloudDeleteSite(site){
    if(cloud.profile.role !== "admin") return;
    var cid = cloud.profile.companyId;
    var mMap = cloud.monthDocs[site.id] || {};
    Object.keys(mMap).forEach(function(mk){
      FB.deleteDoc(FB.doc(FB.db, "companies", cid, "sites", site.id, "months", mk)).catch(function(){});
    });
    trackWrite(FB.deleteDoc(FB.doc(FB.db, "companies", cid, "sites", site.id)));
  }

  function cloudSaveMonth(site, mk){
    var cid = cloud.profile.companyId;
    var ref = FB.doc(FB.db, "companies", cid, "sites", site.id, "months", mk);
    var cells = (site.data && site.data[mk]) ? site.data[mk] : {};
    var note = (site.notes && typeof site.notes[mk] === "string") ? site.notes[mk] : "";
    trackWrite(FB.setDoc(ref, {
      cells: cells,
      note: note,
      workers: site.workers || [],
      updatedBy: cloud.user.uid,
      updatedByName: cloud.profile.name || "",
      updatedAt: FB.serverTimestamp()
    }, { merge: true }));
  }

  onSaveHook = function(kind, payload){
    if(cloud.mode !== "cloud" || !cloud.profile || !cloud.profile.active) return false;
    if(kind === "create-site" && payload){
      if(cloud.profile.role !== "admin"){ toast(T("toastAdminOnlyAdd")); return true; }
      cloudCreateSite(payload);
      return true;
    }
    if(kind === "update-site" && payload){
      if(cloud.profile.role !== "admin"){ toast(T("toastAdminOnlyEdit")); return true; }
      cloudUpdateSiteMeta(payload);
      return true;
    }
    if(kind === "delete-site" && payload){
      if(cloud.profile.role !== "admin"){ toast(T("toastAdminOnlyDelete")); return true; }
      cloudDeleteSite(payload);
      return true;
    }
    if(kind === "workers" && payload && payload.site){
      if(cloud.profile.role === "admin"){
        cloudUpdateSiteMeta(payload.site);
      }
      cloudSaveMonth(payload.site, payload.month || ui.month);
      return true;
    }
    if(kind === "month" && payload && payload.site){
      cloudSaveMonth(payload.site, payload.month || ui.month);
      return true;
    }
    return true;
  };

  onMonthChangeHook = function(newMonth){
    if(cloud.mode === "cloud"){
      syncMonthListeners(newMonth);
    }
  };

  /* ---------- تسجيل الدخول وإنشاء الشركة والانضمام بدعوة ---------- */
  async function handleLoginSubmit(ev){
    ev.preventDefault();
    var email = (document.getElementById("authEmail").value || "").trim();
    var pass = document.getElementById("authPass").value || "";
    if(!email || !pass){ cloud.authErr = "أدخل البريد الإلكتروني وكلمة المرور"; renderAuth(); return; }
    cloud.authErr = ""; cloud.authOk = ""; cloud.authBusy = true; renderAuth();
    try {
      await FB.signInWithEmailAndPassword(FB.auth, email, pass);
      try{ localStorage.removeItem(MODE_KEY); }catch(e){}
      cloud.authBusy = false;
    } catch(err){
      cloud.authBusy = false;
      cloud.authErr = fbErrorAr(err);
      renderAuth();
    }
  }

  async function handlePasswordReset(){
    var el = document.getElementById("authEmail");
    var email = el ? el.value.trim() : "";
    if(!email){
      cloud.authErr = "اكتب بريدك الإلكتروني أولاً ثم اضغط «نسيت كلمة المرور؟»";
      cloud.authOk = "";
      renderAuth();
      return;
    }
    cloud.authErr = ""; cloud.authOk = ""; cloud.authBusy = true; renderAuth();
    try {
      await FB.sendPasswordResetEmail(FB.auth, email);
      cloud.authBusy = false;
      cloud.authOk = "تم إرسال رابط إعادة تعيين كلمة المرور إلى " + email;
      renderAuth();
    } catch(err){
      cloud.authBusy = false;
      cloud.authErr = fbErrorAr(err);
      renderAuth();
    }
  }

  async function handleRegisterCompany(ev){
    ev.preventDefault();
    var companyName = (document.getElementById("regCompany").value || "").trim();
    var managerName = (document.getElementById("regName").value || "").trim();
    var email = (document.getElementById("regEmail").value || "").trim();
    var pass = document.getElementById("regPass").value || "";
    var importChk = document.getElementById("regImportLocal");
    var doImport = !!(importChk && importChk.checked);

    if(!companyName){ cloud.authErr = "اكتب اسم الشركة"; renderAuth(); return; }
    if(!managerName){ cloud.authErr = "اكتب اسم المدير"; renderAuth(); return; }
    if(!email){ cloud.authErr = "اكتب البريد الإلكتروني"; renderAuth(); return; }
    if(pass.length < 6){ cloud.authErr = "كلمة المرور يجب أن تكون 6 أحرف على الأقل"; renderAuth(); return; }

    cloud.authErr = ""; cloud.authOk = ""; cloud.authBusy = true; cloud.registering = true; renderAuth();
    try {
      var cred = await FB.createUserWithEmailAndPassword(FB.auth, email, pass);
      var uid = cred.user.uid;
      var cid = "cmp_" + uid.slice(0, 8) + "_" + Date.now().toString(36);

      /* 1) إنشاء وثيقة الشركة أولاً (شرط قواعد Firestore) */
      await FB.setDoc(FB.doc(FB.db, "companies", cid), {
        name: companyName,
        ownerUid: uid,
        createdAt: FB.serverTimestamp()
      });

      /* 2) إنشاء وثيقة المستخدم كمدير */
      await FB.setDoc(FB.doc(FB.db, "users", uid), {
        uid: uid,
        companyId: cid,
        role: "admin",
        name: managerName,
        email: email,
        assignedSites: [],
        active: true,
        createdAt: FB.serverTimestamp()
      });

      /* 3) استيراد المواقع المحلية إن اختار المستخدم ذلك */
      if(doImport){
        var localData = load();
        if(localData && Array.isArray(localData.sites) && localData.sites.length){
          for(var i=0; i<localData.sites.length; i++){
            var ls = localData.sites[i];
            var sid = ls.id || uid();
            await FB.setDoc(FB.doc(FB.db, "companies", cid, "sites", sid), {
              id: sid,
              name: ls.name || "موقع",
              type: ls.type === "guards" ? "guards" : "workers",
              workers: Array.isArray(ls.workers) ? ls.workers : [],
              createdAt: FB.serverTimestamp(),
              updatedAt: FB.serverTimestamp(),
              updatedBy: uid,
              updatedByName: managerName
            });
            if(ls.data){
              var mks = Object.keys(ls.data);
              for(var j=0; j<mks.length; j++){
                var mk = mks[j];
                await FB.setDoc(FB.doc(FB.db, "companies", cid, "sites", sid, "months", mk), {
                  cells: ls.data[mk] || {},
                  workers: Array.isArray(ls.workers) ? ls.workers : [],
                  updatedBy: uid,
                  updatedByName: managerName,
                  updatedAt: FB.serverTimestamp()
                });
              }
            }
          }
        }
      }

      try{ localStorage.removeItem(MODE_KEY); }catch(e){}
      cloud.registering = false;
      cloud.authBusy = false;
      loadCloudSession(cred.user);
      toast("تم إنشاء شركة «" + companyName + "» بنجاح");
    } catch(err){
      cloud.registering = false;
      cloud.authBusy = false;
      cloud.authErr = fbErrorAr(err);
      renderAuth();
    }
  }

  async function handleJoinInvite(ev){
    ev.preventDefault();
    var name = (document.getElementById("invName").value || "").trim();
    var email = (document.getElementById("invEmail").value || "").trim();
    var pass = document.getElementById("invPass").value || "";
    var code = (document.getElementById("invCode").value || "").trim().toUpperCase();

    if(!name){ cloud.authErr = "اكتب اسمك"; renderAuth(); return; }
    if(!email){ cloud.authErr = "اكتب البريد الإلكتروني"; renderAuth(); return; }
    if(pass.length < 6){ cloud.authErr = "كلمة المرور يجب أن تكون 6 أحرف على الأقل"; renderAuth(); return; }
    if(!code){ cloud.authErr = "أدخل كود الدعوة"; renderAuth(); return; }

    cloud.authErr = ""; cloud.authOk = ""; cloud.authBusy = true; cloud.registering = true; renderAuth();
    var createdUser = null;
    try {
      var cred = await FB.createUserWithEmailAndPassword(FB.auth, email, pass);
      createdUser = cred.user;

      var invSnap = await FB.getDoc(FB.doc(FB.db, "invites", code));
      if(!invSnap.exists() || invSnap.data().active !== true){
        try{ await FB.deleteUser(createdUser); }catch(e){}
        cloud.registering = false;
        cloud.authBusy = false;
        cloud.authErr = "كود الدعوة غير صحيح أو تم إلغاؤه — تواصل مع مدير الشركة";
        renderAuth();
        return;
      }

      var inv = invSnap.data();
      var assigned = Array.isArray(inv.assignedSites) ? inv.assignedSites : [];

      await FB.setDoc(FB.doc(FB.db, "users", createdUser.uid), {
        uid: createdUser.uid,
        companyId: inv.companyId,
        role: "supervisor",
        name: name,
        email: email,
        assignedSites: assigned,
        inviteCode: code,
        active: true,
        createdAt: FB.serverTimestamp()
      });

      try{ localStorage.removeItem(MODE_KEY); }catch(e){}
      if(location.search.indexOf("invite=") >= 0){
        try{ history.replaceState(null, "", location.pathname); }catch(e){}
      }
      cloud.inviteCodeParam = "";
      cloud.registering = false;
      cloud.authBusy = false;
      loadCloudSession(createdUser);
      toast(isEn() ? "Joined as supervisor successfully" : "تم الانضمام كمشرف بنجاح");
    } catch(err){
      if(createdUser){
        try{ await FB.deleteUser(createdUser); }catch(e){}
      }
      cloud.registering = false;
      cloud.authBusy = false;
      cloud.authErr = fbErrorAr(err);
      renderAuth();
    }
  }

  /* ---------- واجهة الدخول والتسجيل ---------- */
  function renderAuth(){
    updateHeader();
    var localData = load();
    var localCount = (localData && Array.isArray(localData.sites)) ? localData.sites.length : 0;
    var tab = cloud.authTab;

    var h = '<div class="view auth-wrap">';
    h += '<div class="auth-hero">'+
      '<img class="auth-logo" src="./icons/icon.svg" alt="Kushufat" width="64" height="64">'+
      '<h1>'+esc(T("appTitle"))+'</h1>'+
      '<p>'+esc(T("authHeroSub"))+'</p>'+
      '</div>';

    h += '<div class="auth-card"><div class="auth-lang-row"><button type="button" class="lang-btn" data-act="toggle-lang">'+esc(T("langToggleText"))+'</button></div>';
    h += '<div class="auth-tabs" role="tablist">'+
      '<button type="button" class="auth-tab" role="tab" aria-selected="'+(tab==="login")+'" data-act="auth-tab" data-tab="login">'+esc(T("authTabLogin"))+'</button>'+
      '<button type="button" class="auth-tab" role="tab" aria-selected="'+(tab==="register")+'" data-act="auth-tab" data-tab="register">'+esc(T("authTabRegister"))+'</button>'+
      '<button type="button" class="auth-tab" role="tab" aria-selected="'+(tab==="invite")+'" data-act="auth-tab" data-tab="invite">'+esc(T("authTabInvite"))+'</button>'+
      '</div>';

    if(cloud.authErr) h += '<div class="auth-err" role="alert">'+esc(cloud.authErr)+'</div>';
    if(cloud.authOk) h += '<div class="auth-ok" role="status">'+esc(cloud.authOk)+'</div>';

    if(tab === "login"){
      h += '<form class="auth-form" id="loginForm">'+
        '<div class="field"><label for="authEmail">'+esc(T("emailLabel"))+'</label>'+
          '<input type="email" id="authEmail" required autocomplete="email" placeholder="name@company.com" dir="ltr"></div>'+
        '<div class="field"><label for="authPass">'+esc(T("passLabel"))+'</label>'+
          '<input type="password" id="authPass" required autocomplete="current-password" placeholder="••••••••" dir="ltr"></div>'+
        '<div class="auth-links"><button type="button" class="link-btn" data-act="auth-reset">'+esc(T("forgotPassBtn"))+'</button></div>'+
        '<button type="submit" class="btn primary" '+(cloud.authBusy?"disabled":"")+'>'+(cloud.authBusy?T("syncSaving"):T("loginBtn"))+'</button>'+
        '</form>';
    } else if(tab === "register"){
      h += '<form class="auth-form" id="registerForm">'+
        '<div class="field"><label for="regCompany">'+esc(T("companyNameLabel"))+'</label>'+
          '<input type="text" id="regCompany" required placeholder="'+esc(T("companyNamePlaceholder"))+'"></div>'+
        '<div class="field"><label for="regName">'+esc(T("adminNameLabel"))+'</label>'+
          '<input type="text" id="regName" required placeholder="'+esc(T("adminNamePlaceholder"))+'"></div>'+
        '<div class="field"><label for="regEmail">'+esc(T("emailLabel"))+'</label>'+
          '<input type="email" id="regEmail" required autocomplete="email" placeholder="manager@company.com" dir="ltr"></div>'+
        '<div class="field"><label for="regPass">'+esc(T("passLabel"))+'</label>'+
          '<input type="password" id="regPass" required minlength="6" autocomplete="new-password" placeholder="'+esc(T("passMinPlaceholder"))+'" dir="ltr"></div>'+
        (localCount > 0
          ? '<label class="auth-check"><input type="checkbox" id="regImportLocal" checked><span>'+(isEn() ? ("Import "+localCount+" local site(s) into this company") : ("استيراد المواقع المحفوظة محلياً ("+localCount+" موقع) إلى الشركة الجديدة"))+'</span></label>'
          : '')+
        '<button type="submit" class="btn primary" '+(cloud.authBusy?"disabled":"")+'>'+(cloud.authBusy?T("syncSaving"):T("createCompanyBtn"))+'</button>'+
        '</form>';
    } else {
      h += '<form class="auth-form" id="inviteForm">'+
        '<div class="field"><label for="invCode">'+esc(T("inviteCodeLabel"))+'</label>'+
          '<input type="text" id="invCode" required value="'+esc(cloud.inviteCodeParam)+'" placeholder="'+esc(T("inviteCodePlaceholder"))+'" dir="ltr" style="text-transform:uppercase;font-family:ui-monospace,Consolas,monospace;letter-spacing:.06em"></div>'+
        '<div class="field"><label for="invName">'+esc(T("yourNameLabel"))+'</label>'+
          '<input type="text" id="invName" required placeholder="'+esc(T("adminNamePlaceholder"))+'"></div>'+
        '<div class="field"><label for="invEmail">'+esc(T("emailLabel"))+'</label>'+
          '<input type="email" id="invEmail" required autocomplete="email" placeholder="supervisor@company.com" dir="ltr"></div>'+
        '<div class="field"><label for="invPass">'+esc(T("passLabel"))+'</label>'+
          '<input type="password" id="invPass" required minlength="6" autocomplete="new-password" placeholder="'+esc(T("passMinPlaceholder"))+'" dir="ltr"></div>'+
        '<button type="submit" class="btn primary" '+(cloud.authBusy?"disabled":"")+'>'+(cloud.authBusy?T("syncSaving"):T("joinCompanyBtn"))+'</button>'+
        '</form>';
    }

    h += '<div class="auth-divider">'+esc(T("orText"))+'</div>';
    h += '<button type="button" class="btn auth-local-btn" data-act="enter-local">'+esc(T("localModeBtn"))+'</button>';
    h += '</div></div>';

    document.getElementById("app").innerHTML = h;

    var lf = document.getElementById("loginForm");
    if(lf) lf.addEventListener("submit", handleLoginSubmit);
    var rf = document.getElementById("registerForm");
    if(rf) rf.addEventListener("submit", handleRegisterCompany);
    var ivf = document.getElementById("inviteForm");
    if(ivf) ivf.addEventListener("submit", handleJoinInvite);
  }

  /* ---------- لوحة المدير + عرض المشرف ---------- */
  function companyMonthKpis(mk){
    var totalSites = state.sites.length;
    var totalPeople = 0, sumDuty = 0, sumOt = 0, sumGuards = 0;
    var filledCells = 0, totalCells = 0;
    var dim = daysInMonth(mk);

    state.sites.forEach(function(s){
      totalPeople += s.workers.length;
      s.workers.forEach(function(w){
        var wd = workerData(s, mk, w.id, false);
        var t = totals(s, wd);
        if(s.type === "guards") sumGuards += t.worked;
        else { sumDuty += t.duty; sumOt += t.otDays; }
        for(var d=1; d<=dim; d++){
          totalCells++;
          if(wd.d[d]) filledCells++;
        }
      });
    });

    var pct = totalCells ? Math.round(filledCells / totalCells * 100) : 0;
    return {
      sites: totalSites,
      people: totalPeople,
      duty: sumDuty,
      ot: sumOt,
      guards: sumGuards,
      pct: pct
    };
  }

  function renderAdminDashboard(){
    var mk = ui.month;
    var cname = (cloud.company && cloud.company.name) || "الشركة";
    var supCount = cloud.teamUsers.filter(function(u){ return u.role !== "admin"; }).length;

    var h = '<div class="view">';
    h += '<div class="page-head"><div><h1>'+(isEn()?"Manager Dashboard — ":"لوحة المدير — ")+esc(cname)+'</h1>'+
      '<p class="sub">'+(isEn()?"Manage all company sites & supervisors in one place with real-time sync":"متابعة جميع المواقع والمشرفين في مكان واحد مع مزامنة فورية")+'</p></div>'+
      '<div class="toolbar">'+
        '<button class="btn" data-act="export-company-csv">'+ICON.csv+' '+esc(T("exportCompanyCsv"))+'</button>'+
        '<button class="btn" data-act="print-company-report">'+ICON.print+' '+esc(T("printCompanyReport"))+'</button>'+
        '<button class="btn primary" data-act="add-site">'+esc(T("newSiteBtn"))+'</button>'+
      '</div></div>';

    /* تبويبات المدير */
    h += '<div class="dash-tabs" role="tablist">'+
      '<button type="button" class="dash-tab" role="tab" aria-selected="'+(cloud.adminTab==="sites")+'" data-act="admin-tab" data-tab="sites">'+esc(T("tabSites"))+' <span class="cnt">'+state.sites.length+'</span></button>'+
      '<button type="button" class="dash-tab" role="tab" aria-selected="'+(cloud.adminTab==="team")+'" data-act="admin-tab" data-tab="team">'+esc(T("tabTeam"))+' <span class="cnt">'+supCount+'</span></button>'+
      '</div>';

    if(cloud.adminTab === "team"){
      h += renderTeamTabHtml();
      h += '</div>';
      document.getElementById("app").innerHTML = h;
      return;
    }

    /* محدد الشهر */
    h += '<div class="sheet-bar" style="justify-content:space-between">'+
      '<div class="monthnav">'+
        '<button class="btn small" data-act="dash-month-prev" aria-label="الشهر السابق">‹</button>'+
        '<input type="month" id="dashMonthPick" value="'+mk+'" aria-label="شهر المتابعة">'+
        '<button class="btn small" data-act="dash-month-next" aria-label="الشهر التالي">›</button>'+
      '</div>'+
      '<span class="hint" style="margin:0">'+(isEn()?"Company summary for ":"ملخص شهر ")+'<b>'+esc(monthLabel(mk))+'</b></span>'+
      '</div>';

    /* مؤشرات الشركة المجمّعة */
    var kpi = companyMonthKpis(mk);
    h += '<div class="kpi-grid">'+
      '<div class="stat"><b>'+kpi.sites+'</b><span>'+esc(T("kpiSites"))+'</span></div>'+
      '<div class="stat s-blue"><b>'+kpi.people+'</b><span>'+esc(T("kpiWorkers"))+'</span></div>'+
      '<div class="stat"><b>'+fmtNum(kpi.duty)+'</b><span>'+esc(T("kpiDuty"))+'</span></div>'+
      '<div class="stat s-amber"><b>'+fmtNum(kpi.ot)+'</b><span>'+esc(T("kpiOt"))+'</span></div>'+
      '<div class="stat s-amber"><b>'+fmtNum(kpi.guards)+'</b><span>'+esc(T("kpiGuards"))+'</span></div>'+
      '<div class="stat s-violet"><b>'+kpi.pct+'٪</b><span>'+esc(T("kpiCompletion"))+'</span></div>'+
      '</div>';

    /* البحث والفلتر */
    var q = ui.search.trim().toLowerCase();
    var list = state.sites.filter(function(s){
      if(ui.filter !== "all" && s.type !== ui.filter) return false;
      if(q && s.name.toLowerCase().indexOf(q) < 0) return false;
      return true;
    }).sort(function(a,b){ return a.name.localeCompare(b.name, "ar"); });

    h += '<div class="rowflex" style="margin-top:12px">'+
      '<input type="search" id="siteSearch" class="grow" placeholder="'+esc(T("searchPlaceholder"))+'" value="'+esc(ui.search)+'" aria-label="بحث عن موقع">'+
      '<div class="chips" role="group" aria-label="نوع الكشف">'+
        chip("all",T("filterAll"))+chip("workers",T("filterWorkers"))+chip("guards",T("filterGuards"))+
      '</div></div>';

    if(!state.sites.length){
      h += '<div class="card empty"><div class="empty-ico">'+ICON.sheet+'</div><h2>'+esc(T("noSitesTitle"))+'</h2>'+
        '<p>'+esc(T("noSitesDesc"))+'</p>'+
        '<div class="rowflex" style="justify-content:center;margin-top:14px">'+
          '<button class="btn primary" data-act="add-site">'+esc(T("newSiteBtn"))+'</button>'+
          '<button class="btn" data-act="demo">'+esc(T("addDemoBtn"))+'</button>'+
        '</div></div>';
    } else if(!list.length){
      h += '<div class="card empty"><div class="empty-ico">'+ICON.sheet+'</div><h2>'+esc(T("noSearchResults"))+'</h2>'+
        '<div class="rowflex" style="justify-content:center;margin-top:10px"><button class="btn" data-act="clear-search">'+esc(T("filterAll"))+'</button></div></div>';
    } else {
      h += '<div class="sites">';
      list.forEach(function(s, idx){
        h += siteCardHtml(s, mk, idx, true);
      });
      h += '</div>';
    }

    h += calcSectionHtml();
    h += '</div>';
    document.getElementById("app").innerHTML = h;
    bindDashboardControls();
  }

  function siteCardHtml(s, mk, idx, isAdmin){
    var pct = completion(s, mk);
    var initial = (s.name.trim().charAt(0) || "م");
    var sum = sheetSummary(s, mk).sum;
    var updName = (s._meta && s._meta.updatedByName) || "";
    var updAt = fmtTs(s._meta && s._meta.updatedAt);

    var h = '<article class="site '+s.type+'" style="--i:'+idx+'"><div class="site-top">'+
      '<div class="avatar" aria-hidden="true">'+esc(initial)+'</div>'+
      '<div class="grow" style="min-width:0"><h3>'+esc(s.name)+'</h3>'+
      '<span class="badge '+s.type+'">'+(s.type==="guards"?T("typeGuards"):T("typeWorkers"))+'</span></div></div>';

    if(s.type === "guards"){
      h += '<div class="site-meta-row"><span>'+esc(T("kpiWorkers"))+': <b>'+s.workers.length+'</b></span><span>'+esc(T("rowGuard"))+': <b>'+fmtNum(sum.worked)+'</b></span></div>';
    } else {
      h += '<div class="site-meta-row"><span>'+esc(T("kpiWorkers"))+': <b>'+s.workers.length+'</b></span><span>'+esc(T("grandTotalDuty"))+': <b>'+fmtNum(sum.duty)+'</b></span><span>'+esc(T("grandTotalOt"))+': <b>'+fmtNum(sum.otDays)+'</b></span></div>';
    }

    h += '<div class="prog"><div class="bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+pct+'" aria-label="نسبة إدخال الشهر"><i style="width:'+pct+'%"></i></div><b>'+pct+'٪</b></div>';

    if(updName || updAt){
      h += '<div class="site-updated">'+esc(T("lastUpdate"))+': '+esc(updName || "—")+(updAt ? " · " + esc(updAt) : "")+'</div>';
    }

    h += '<div class="site-actions"><button class="btn primary grow" data-act="open-site" data-id="'+s.id+'">'+esc(T("openSheetBtn"))+'</button>';
    if(isAdmin){
      h += '<button class="btn" data-act="rename-site" data-id="'+s.id+'" aria-label="تعديل اسم '+esc(s.name)+'" title="تعديل الاسم">✎</button>'+
           '<button class="btn danger" data-act="delete-site" data-id="'+s.id+'" aria-label="'+esc(T("deleteSiteTitle"))+'">'+esc(T("deleteBtn"))+'</button>';
    }
    h += '</div></article>';
    return h;
  }

  function renderTeamTabHtml(){
    var siteNameMap = {};
    state.sites.forEach(function(s){ siteNameMap[s.id] = s.name; });

    var h = '<div class="team-grid">';

    /* بطاقة إنشاء دعوة جديدة */
    h += '<section class="card" style="margin:0"><h2 style="margin:0 0 6px;font-size:1.15rem">'+esc(T("createInviteHeading"))+'</h2>'+
      '<p class="hint" style="margin:0 0 10px">'+esc(T("createInviteDesc"))+'</p>';

    if(!state.sites.length){
      h += '<p class="hint">'+esc(T("selectSitesWarning"))+'</p>';
    } else {
      h += '<div class="check-list" id="inviteSitesList">';
      state.sites.forEach(function(s){
        h += '<label class="check-item"><input type="checkbox" class="inv-site-chk" value="'+esc(s.id)+'">'+
          '<span class="ci-name">'+esc(s.name)+'</span>'+
          '<span class="badge '+s.type+'">'+(s.type==="guards"?T("typeGuardsShort"):T("typeWorkersShort"))+'</span></label>';
      });
      h += '</div>';
      h += '<div class="rowflex" style="margin-top:10px">'+
        '<button type="button" class="btn primary" data-act="create-invite">'+esc(T("createInviteBtn"))+'</button>'+
        '<button type="button" class="btn small" data-act="inv-select-all">'+esc(T("filterAll"))+'</button>'+
        '</div>';
    }

    if(cloud.lastInvite){
      var li = cloud.lastInvite;
      var waTxt = T("whatsappInviteText", { company: (cloud.company && cloud.company.name)||"", code: li.code, url: li.link });
      h += '<div class="invite-result" id="inviteResultBox">'+
        '<b>'+(isEn()?"Invite created successfully":"تم إنشاء الدعوة بنجاح")+'</b>'+
        '<div class="invite-code-box"><span>'+esc(li.code)+'</span></div>'+
        '<div class="invite-link-txt">'+esc(li.link)+'</div>'+
        '<div class="rowflex">'+
          '<button type="button" class="btn small primary" data-act="copy-text" data-copy="'+esc(li.code)+'" data-msg="'+esc(T("toastCopied"))+'">'+esc(T("copyCodeBtn"))+'</button>'+
          '<button type="button" class="btn small" data-act="copy-text" data-copy="'+esc(li.link)+'" data-msg="'+esc(T("toastCopied"))+'">'+esc(T("copyLinkBtn"))+'</button>'+
          '<a class="btn small" target="_blank" rel="noopener" href="https://wa.me/?text='+encodeURIComponent(waTxt)+'">'+esc(T("whatsappBtn"))+'</a>'+
        '</div></div>';
    }
    h += '</section>';

    /* بطاقة الدعوات النشطة */
    h += '<section class="card" style="margin:0"><h2 style="margin:0 0 6px;font-size:1.15rem">'+esc(T("activeInvitesHeading",{count:cloud.invites.length}))+'</h2>'+
      '<p class="hint" style="margin:0 0 8px">'+(isEn()?"Copy any active invite link or revoke it anytime.":"يمكنك نسخ رابط أي دعوة نشطة أو إلغاؤها في أي وقت.")+'</p>';
    if(!cloud.invites.length){
      h += '<p class="hint">'+esc(T("noActiveInvites"))+'</p>';
    } else {
      h += '<div class="item-list">';
      cloud.invites.forEach(function(inv){
        var url = inviteUrlFor(inv.code);
        var active = inv.active === true;
        var sTags = (inv.assignedSites || []).map(function(sid){
          return '<span class="site-tag">'+esc(siteNameMap[sid] || (isEn()?"Deleted site":"موقع محذوف"))+'</span>';
        }).join("");
        h += '<div class="list-card">'+
          '<div class="list-card-head">'+
            '<span class="list-card-title"><span class="code-mono">'+esc(inv.code)+'</span>'+
            '<span class="status-badge '+(active?"active":"revoked")+'">'+(active?T("statusActive"):T("statusRevoked"))+'</span></span>'+
            '<div class="rowflex">'+
              (active ? '<button type="button" class="btn small" data-act="copy-text" data-copy="'+esc(url)+'" data-msg="'+esc(T("toastCopied"))+'">'+esc(T("copyLinkBtn"))+'</button>' : '')+
              (active ? '<button type="button" class="btn small danger" data-act="revoke-invite" data-id="'+esc(inv.code)+'">'+esc(T("cancelInviteBtn"))+'</button>' : '')+
              '<button type="button" class="btn small danger" data-act="delete-invite" data-id="'+esc(inv.code)+'">'+esc(T("deleteBtn"))+'</button>'+
            '</div></div>'+
          '<div class="tag-list">'+(sTags || '<span class="hint">'+esc(T("noAssignedSites"))+'</span>')+'</div>'+
          '</div>';
      });
      h += '</div>';
    }
    h += '</section>';
    h += '</div>';

    /* فريق المشرفين */
    h += '<section class="card" style="margin-top:14px"><h2 style="margin:0 0 6px;font-size:1.15rem">'+esc(T("supervisorsHeading",{count:cloud.teamUsers.length}))+'</h2>'+
      '<p class="hint" style="margin:0 0 8px">'+(isEn()?"Manage assigned sites for each supervisor or revoke access anytime.":"تحكم في المواقع المخصصة لكل مشرف، أو علّق حسابه مؤقتاً عند الحاجة.")+'</p>';
    if(!cloud.teamUsers.length){
      h += '<p class="hint">'+esc(T("noSupervisors"))+'</p>';
    } else {
      h += '<div class="item-list">';
      cloud.teamUsers.forEach(function(u){
        var isAdm = u.role === "admin";
        var isSelf = cloud.user && u.uid === cloud.user.uid;
        var isAct = u.active !== false;
        var sTags = isAdm
          ? '<span class="site-tag">'+(isEn()?"All company sites":"جميع مواقع الشركة")+'</span>'
          : ((u.assignedSites || []).map(function(sid){
              return '<span class="site-tag">'+esc(siteNameMap[sid] || (isEn()?"Deleted site":"موقع محذوف"))+'</span>';
            }).join("") || '<span class="hint">'+esc(T("noAssignedSites"))+'</span>');

        h += '<div class="list-card">'+
          '<div class="list-card-head">'+
            '<span class="list-card-title">'+esc(u.name || "مستخدم")+
              '<span class="role-pill '+(isAdm?"admin":"supervisor")+'">'+(isAdm?T("roleAdmin"):T("roleSupervisor"))+'</span>'+
              '<span class="status-badge '+(isAct?"active":"revoked")+'">'+(isAct?T("statusActive"):T("statusRevoked"))+'</span>'+
            '</span>'+
            '<span class="hint" dir="ltr" style="margin:0">'+esc(u.email || "")+'</span>'+
          '</div>'+
          '<div class="tag-list">'+sTags+'</div>';

        if(!isAdm && !isSelf){
          h += '<div class="rowflex">'+
            '<button type="button" class="btn small" data-act="edit-sup-sites" data-id="'+esc(u.uid)+'">'+esc(T("editSitesBtn"))+'</button>'+
            '<button type="button" class="btn small" data-act="toggle-sup-active" data-id="'+esc(u.uid)+'">'+(isAct?"تعليق الحساب":"تفعيل الحساب")+'</button>'+
            '<button type="button" class="btn small danger" data-act="delete-sup" data-id="'+esc(u.uid)+'">'+esc(T("deleteBtn"))+'</button>'+
            '</div>';
        }
        h += '</div>';
      });
      h += '</div>';
    }
    h += '</section>';
    return h;
  }

  function renderSupervisorHome(){
    var mk = ui.month;
    var cname = (cloud.company && cloud.company.name) || "الشركة";
    var h = '<div class="view">';

    if(!cloud.profile){
      h += '<div class="card empty"><h2>'+(isEn()?"Account profile not found":"لم يتم العثور على ملف الحساب")+'</h2>'+
        '<p>'+(isEn()?"Contact your company manager or sign out and try again.":"تواصل مع مدير الشركة أو سجّل الخروج وحاول مرة ثانية.")+'</p>'+
        '<div class="rowflex" style="justify-content:center;margin-top:12px"><button class="btn primary" data-act="cloud-signout">'+esc(T("menuLogout"))+'</button></div></div></div>';
      document.getElementById("app").innerHTML = h;
      return;
    }

    if(cloud.profile.active === false){
      h += '<div class="card empty"><h2>'+esc(T("toastAccountDisabled"))+'</h2>'+
        '<p>'+(isEn()?("Please contact "+esc(cname)+" manager to reactivate your account."):("يرجى التواصل مع مدير شركة «"+esc(cname)+"» لإعادة تفعيل الحساب."))+'</p>'+
        '<div class="rowflex" style="justify-content:center;margin-top:12px"><button class="btn" data-act="cloud-signout">'+esc(T("menuLogout"))+'</button></div></div></div>';
      document.getElementById("app").innerHTML = h;
      return;
    }

    h += '<div class="page-head"><div><h1>'+esc(T("supTitle"))+' — '+esc(cname)+'</h1>'+
      '<p class="sub">'+(isEn()?("Welcome "+esc(cloud.profile.name||"")+" · All edits sync automatically & work offline"):("مرحباً "+esc(cloud.profile.name||"")+" · كل تعديل يُزامن تلقائياً مع لوحة المدير ويعمل أوفلاين"))+'</p></div>'+
      '<div class="monthnav">'+
        '<button class="btn small" data-act="dash-month-prev" aria-label="الشهر السابق">‹</button>'+
        '<input type="month" id="dashMonthPick" value="'+mk+'" aria-label="شهر المتابعة">'+
        '<button class="btn small" data-act="dash-month-next" aria-label="الشهر التالي">›</button>'+
      '</div></div>';

    if(!state.sites.length){
      h += '<div class="card empty"><div class="empty-ico">'+ICON.sheet+'</div><h2>'+esc(T("supNoSitesTitle"))+'</h2>'+
        '<p>'+esc(T("supNoSitesDesc"))+'</p></div>';
    } else {
      h += '<div class="sites">';
      state.sites.slice().sort(function(a,b){ return a.name.localeCompare(b.name,"ar"); }).forEach(function(s, idx){
        h += siteCardHtml(s, mk, idx, false);
      });
      h += '</div>';
    }

    h += calcSectionHtml();
    h += '</div>';
    document.getElementById("app").innerHTML = h;
    bindDashboardControls();
  }

  function bindDashboardControls(){
    var dmp = document.getElementById("dashMonthPick");
    if(dmp) dmp.addEventListener("change", function(){
      if(dmp.value){
        ui.month = dmp.value;
        syncMonthListeners(ui.month);
        render();
      }
    });
    var si = document.getElementById("siteSearch");
    if(si) si.addEventListener("input", function(){
      ui.search = si.value;
      var pos = si.selectionStart;
      render();
      var n = document.getElementById("siteSearch");
      if(n){ n.focus(); try{ n.setSelectionRange(pos, pos); }catch(e){} }
    });
  }

  /* ---------- تصدير وطباعة تقرير الشركة المجمّع (للمدير) ---------- */
  function exportCompanyCSV(){
    var mk = ui.month;
    var dim = daysInMonth(mk);
    var cname = (cloud.company && cloud.company.name) || "الشركة";
    var rows = [];
    var header = [T("siteNameLabel"),T("colType"),T("colName")];
    for(var d=1; d<=dim; d++) header.push(String(d));
    header.push(T("sumDutyDays"),T("sumOtDays"),T("kpiGuards"));
    rows.push(header);

    var grandDuty = 0, grandOt = 0, grandGuards = 0;
    state.sites.slice().sort(function(a,b){ return a.name.localeCompare(b.name,"ar"); }).forEach(function(s){
      var isG = s.type === "guards";
      var typeLbl = isG ? T("typeGuardsShort") : T("typeWorkersShort");
      s.workers.forEach(function(w){
        var wd = workerData(s, mk, w.id, false);
        var t = totals(s, wd);
        var r = [s.name, typeLbl, w.name, w.role || ""];
        for(var d=1; d<=dim; d++){
          if(isG) r.push(wd.d[d] ? "12" : "");
          else {
            var dv = wd.d[d] ? "8" : "";
            var ov = wd.o[d] ? ("+" + wd.o[d]) : "";
            r.push(dv + ov);
          }
        }
        if(isG){
          r.push("", "", fmtNum(t.worked));
          grandGuards += t.worked;
        } else {
          r.push(fmtNum(t.duty), fmtNum(t.otDays), "");
          grandDuty += t.duty;
          grandOt += t.otDays;
        }
        rows.push(r);
      });
    });

    var foot = [T("colTotal"), "", ""];
    for(var d2=1; d2<=dim; d2++) foot.push("");
    foot.push(fmtNum(grandDuty), fmtNum(grandOt), fmtNum(grandGuards));
    rows.push(foot);

    var csv = "\uFEFF" + rows.map(function(r){ return r.map(csvCell).join(","); }).join("\r\n");
    downloadBlob(new Blob([csv], { type:"text/csv;charset=utf-8" }), "company-report-" + cname.replace(/[\\/:*?"<>|]/g,"-") + "-" + mk + ".csv");
    toast(T("toastCompanyCsvExported"));
  }

  function printCompanyReport(){
    var mk = ui.month;
    var cname = (cloud.company && cloud.company.name) || "الشركة";
    var kpi = companyMonthKpis(mk);

    var h = '<div class="rowflex" style="margin-bottom:10px">'+
      '<button class="btn primary" onclick="window.print()">'+esc(T("printNowBtn"))+'</button>'+
      '<button class="btn" data-act="exit-company-print">'+esc(T("backBtn"))+'</button></div>'+
      '<h2>'+esc(T("printCompanyHeading",{month:monthLabel(mk)}))+' — '+esc(cname)+'</h2>'+
      '<div class="pmeta">'+esc(monthLabel(mk))+' · '+esc(T("kpiSites"))+': '+kpi.sites+' · '+esc(T("kpiWorkers"))+': '+kpi.people+' · '+kpi.pct+(isEn()?"%":"٪")+'</div>'+
      '<table><thead><tr>'+
        '<th>#</th><th>'+esc(T("siteNameLabel"))+'</th><th>'+esc(T("colType"))+'</th><th>'+esc(T("kpiWorkers"))+'</th><th>'+esc(T("sumDutyDays"))+'</th><th>'+esc(T("sumOtDays"))+'</th><th>'+esc(T("kpiGuards"))+'</th><th>'+esc(T("kpiCompletion"))+'</th><th>'+esc(T("lastUpdate"))+'</th>'+
      '</tr></thead><tbody>';

    state.sites.slice().sort(function(a,b){ return a.name.localeCompare(b.name,"ar"); }).forEach(function(s, i){
      var sum = sheetSummary(s, mk).sum;
      var pct = completion(s, mk);
      var upd = (s._meta && s._meta.updatedByName) || "—";
      h += '<tr>'+
        '<td>'+(i+1)+'</td>'+
        '<td class="pname">'+esc(s.name)+'</td>'+
        '<td>'+(s.type==="guards"?T("typeGuardsShort"):T("typeWorkersShort"))+'</td>'+
        '<td>'+s.workers.length+'</td>'+
        '<td>'+(s.type==="guards"?"—":fmtNum(sum.duty))+'</td>'+
        '<td>'+(s.type==="guards"?"—":fmtNum(sum.otDays))+'</td>'+
        '<td>'+(s.type==="guards"?fmtNum(sum.worked):"—")+'</td>'+
        '<td>'+pct+'٪</td>'+
        '<td>'+esc(upd)+'</td>'+
      '</tr>';
    });

    h += '</tbody><tfoot><tr>'+
      '<th colspan="3">'+esc(T("colTotal"))+'</th><th>'+kpi.people+'</th><th>'+fmtNum(kpi.duty)+'</th><th>'+fmtNum(kpi.ot)+'</th><th>'+fmtNum(kpi.guards)+'</th><th>'+kpi.pct+'٪</th><th></th>'+
      '</tr></tfoot></table>'+
      '<div class="psig">Designed By Mr.mstfa</div>';

    var paC = document.getElementById("printArea"); paC.setAttribute("dir", isEn() ? "ltr" : "rtl"); paC.innerHTML = h;
    document.body.classList.add("printing");
  }

  /* ---------- تعديل مواقع المشرف ---------- */
  function openEditSupervisorSitesModal(targetUid){
    var u = cloud.teamUsers.filter(function(x){ return x.uid === targetUid; })[0];
    if(!u) return;
    var cur = u.assignedSites || [];
    var checks = state.sites.map(function(s){
      var checked = cur.indexOf(s.id) >= 0 ? "checked" : "";
      return '<label class="check-item"><input type="checkbox" class="edit-sup-chk" value="'+esc(s.id)+'" '+checked+'>'+
        '<span class="ci-name">'+esc(s.name)+'</span>'+
        '<span class="badge '+s.type+'">'+(s.type==="guards"?T("typeGuardsShort"):T("typeWorkersShort"))+'</span></label>';
    }).join("");
    openModal('<h2>'+esc(T("editSupSitesTitle",{name:u.name||""}))+'</h2>'+
      '<div class="check-list">'+(checks || '<p class="hint">'+esc(T("noSitesTitle"))+'</p>')+'</div>'+
      '<div class="actions"><button class="btn primary" data-act="save-sup-sites" data-id="'+esc(targetUid)+'">'+esc(T("saveSitesBtn"))+'</button>'+
      '<button class="btn" data-act="close-modal">'+esc(T("cancelBtn"))+'</button></div>');
  }

  /* ---------- تجاوز دوال العرض والقائمة ---------- */
  renderSites = function(){
    if(cloud.mode === "cloud"){
      if(cloud.profile && cloud.profile.role === "admin") renderAdminDashboard();
      else renderSupervisorHome();
      return;
    }
    origRenderSites();
  };

  render = function(){
    updateHeader();
    if(cloud.mode === "loading"){
      document.getElementById("app").innerHTML = '<div class="loading-box"><div class="spinner"></div><span>'+esc(T("loadingAccount"))+'</span></div>';
      return;
    }
    if(cloud.mode === "auth"){
      renderAuth();
      return;
    }
    if(cloud.mode === "cloud"){
      if(ui.view === "sheet" && siteById(ui.siteId)){
        renderSheet();
        return;
      }
      if(cloud.profile && cloud.profile.role === "admin"){
        renderAdminDashboard();
      } else {
        renderSupervisorHome();
      }
      return;
    }
    /* الوضع المحلي */
    origRender();
    if(ui.view === "sites"){
      var viewEl = document.querySelector("#app .view");
      if(viewEl && !document.getElementById("localCloudBanner")){
        var ban = document.createElement("div");
        ban.id = "localCloudBanner";
        ban.className = "local-banner";
        ban.innerHTML = '<span>'+esc(T("localBannerText"))+'</span>'+
          '<button type="button" class="btn small primary" data-act="open-auth">'+esc(T("localSwitchCloud"))+'</button>';
        viewEl.insertBefore(ban, viewEl.firstChild);
      }
    }
  };

  openMenu = function(){
    if(cloud.mode === "cloud" && cloud.profile){
      var cname = (cloud.company && cloud.company.name) || "الشركة";
      var isAdm = cloud.profile.role === "admin";
      openModal('<h2>'+esc(T("menuHeading"))+'</h2>'+
        '<div class="list-card" style="margin-bottom:12px">'+
          '<div class="list-card-head"><span class="list-card-title">'+esc(cloud.profile.name || "")+
            '<span class="role-pill '+(isAdm?"admin":"supervisor")+'">'+(isAdm?T("roleAdmin"):T("roleSupervisor"))+'</span></span></div>'+
          '<div class="hint" style="margin:0">'+esc(T("companyNameLabel"))+': <b>'+esc(cname)+'</b></div>'+
          '<div class="hint" dir="ltr" style="margin:0;text-align:start">'+esc(cloud.profile.email || "")+'</div>'+
        '</div>'+
        '<div class="menu-list">'+
          '<button class="btn" data-act="toggle-lang">'+esc(T("menuLanguage"))+'</button>'+
          '<button class="btn" data-act="backup">'+ICON.backup+' '+esc(T("menuBackup"))+'</button>'+
          '<button class="btn" data-act="switch-to-local">'+esc(T("menuSwitchLocal"))+'</button>'+
          '<button class="btn danger" data-act="cloud-signout">'+esc(T("menuLogout"))+'</button>'+
        '</div>'+
        '<div class="actions"><button class="btn" data-act="close-modal">'+esc(T("closeBtn"))+'</button></div>');
      return;
    }
    if(cloud.mode === "local"){
      openModal('<h2>'+esc(T("menuHeading"))+'</h2><div class="menu-list">'+
        '<button class="btn" data-act="toggle-lang">'+esc(T("menuLanguage"))+'</button><button class="btn primary" data-act="open-auth">'+esc(T("localSwitchCloud"))+'</button>'+
        '<button class="btn" data-act="backup">'+ICON.backup+' '+esc(T("menuBackup"))+'</button>'+
        '<button class="btn" data-act="restore">'+ICON.restore+' '+esc(T("menuRestore"))+'</button>'+
        '<button class="btn" data-act="download-self">'+ICON.file+' '+esc(T("menuSingleFile"))+'</button>'+
        '</div><p class="hint" style="margin-top:12px">'+esc(T("localBannerText"))+'</p>'+
        '<div class="actions"><button class="btn" data-act="close-modal">'+esc(T("closeBtn"))+'</button></div>');
      return;
    }
    origOpenMenu();
  };

  function exitLocalToAuth(){
    closeModal();
    try{ localStorage.removeItem(MODE_KEY); }catch(e){}
    if(FB.auth.currentUser){
      loadCloudSession(FB.auth.currentUser);
    } else {
      cloud.mode = "auth";
      cloud.authErr = ""; cloud.authOk = "";
      cloud.authTab = "login";
      render();
    }
  }

  function signOutToAuth(){
    closeModal();
    detachAllListeners();
    try{ localStorage.removeItem(MODE_KEY); }catch(e){}
    FB.signOut(FB.auth).then(function(){
      cloud.user = null; cloud.profile = null; cloud.company = null;
      cloud.mode = "auth"; cloud.authErr = ""; cloud.authOk = "";
      cloud.authTab = "login"; cloud.inviteCodeParam = "";
      try{ if(location.search.indexOf("invite=") >= 0) history.replaceState(null, "", location.pathname); }catch(e){}
      state = { sites: [] }; ui.view = "sites"; ui.siteId = null;
      render();
      toast(T("toastLoggedOut"));
    }).catch(function(){
      cloud.user = null; cloud.profile = null; cloud.company = null;
      cloud.mode = "auth"; cloud.authErr = ""; cloud.authOk = "";
      state = { sites: [] }; ui.view = "sites"; ui.siteId = null;
      render();
    });
  }

  /* ---------- مستمع الأحداث السحابية ---------- */
  document.addEventListener("click", function(ev){
    var el = ev.target.closest ? ev.target.closest("[data-act]") : null;
    if(!el) return;
    var act = el.getAttribute("data-act");
    var id = el.getAttribute("data-id");

    if(act === "auth-tab"){
      cloud.authTab = el.getAttribute("data-tab") || "login";
      cloud.authErr = ""; cloud.authOk = "";
      renderAuth();
    }
    else if(act === "auth-reset"){
      handlePasswordReset();
    }
    else if(act === "enter-local" || act === "switch-to-local"){
      closeModal();
      detachAllListeners();
      try{ localStorage.setItem(MODE_KEY, "local"); }catch(e){}
      cloud.mode = "local";
      state = load() || { sites: [] };
      ui.view = "sites"; ui.siteId = null;
      render();
    }
    else if(act === "header-exit"){
      if(cloud.mode === "local"){
        var oa = document.createElement("button");
        oa.setAttribute("data-act", "open-auth");
        oa.hidden = true; document.body.appendChild(oa); oa.click(); oa.remove();
      } else if(cloud.mode === "cloud"){
        var so = document.createElement("button");
        so.setAttribute("data-act", "cloud-signout");
        so.hidden = true; document.body.appendChild(so); so.click(); so.remove();
      }
    }
    else if(act === "open-auth"){
      exitLocalToAuth();
    }
    else if(act === "cloud-signout"){
      signOutToAuth();
    }
    else if(act === "admin-tab"){
      cloud.adminTab = el.getAttribute("data-tab") || "sites";
      render();
    }
    else if(act === "dash-month-prev"){
      ui.month = shiftMonth(ui.month, -1);
      syncMonthListeners(ui.month);
      render();
    }
    else if(act === "dash-month-next"){
      ui.month = shiftMonth(ui.month, 1);
      syncMonthListeners(ui.month);
      render();
    }
    else if(act === "export-company-csv"){
      exportCompanyCSV();
    }
    else if(act === "print-company-report"){
      printCompanyReport();
    }
    else if(act === "inv-select-all"){
      var chks = document.querySelectorAll(".inv-site-chk");
      var allOn = true;
      chks.forEach(function(c){ if(!c.checked) allOn = false; });
      chks.forEach(function(c){ c.checked = !allOn; });
    }
    else if(act === "create-invite"){
      if(!cloud.profile || cloud.profile.role !== "admin") return;
      var chosen = [];
      document.querySelectorAll(".inv-site-chk:checked").forEach(function(c){ chosen.push(c.value); });
      if(!chosen.length){ toast("اختر موقعاً واحداً على الأقل للدعوة"); return; }
      var code = genInviteCode();
      var cid = cloud.profile.companyId;
      trackWrite(FB.setDoc(FB.doc(FB.db, "invites", code), {
        code: code,
        companyId: cid,
        companyName: (cloud.company && cloud.company.name) || "",
        assignedSites: chosen,
        active: true,
        createdBy: cloud.user.uid,
        createdByName: cloud.profile.name || "",
        createdAt: FB.serverTimestamp()
      })).then(function(){
        cloud.lastInvite = { code: code, link: inviteUrlFor(code) };
        toast("تم إنشاء كود الدعوة: " + code);
        render();
      }).catch(function(){});
    }
    else if(act === "copy-text"){
      copyText(el.getAttribute("data-copy") || "", el.getAttribute("data-msg") || "تم النسخ");
    }
    else if(act === "revoke-invite"){
      trackWrite(FB.updateDoc(FB.doc(FB.db, "invites", id), { active: false })).then(function(){
        toast("تم إلغاء الدعوة");
      }).catch(function(){});
    }
    else if(act === "delete-invite"){
      confirmBox("حذف الدعوة", "هل تريد حذف كود الدعوة "+id+" نهائياً؟", "حذف", function(){
        trackWrite(FB.deleteDoc(FB.doc(FB.db, "invites", id))).then(function(){
          toast("تم حذف الدعوة");
        }).catch(function(){});
      });
    }
    else if(act === "edit-sup-sites"){
      openEditSupervisorSitesModal(id);
    }
    else if(act === "save-sup-sites"){
      var ids = [];
      document.querySelectorAll(".edit-sup-chk:checked").forEach(function(c){ ids.push(c.value); });
      closeModal();
      trackWrite(FB.updateDoc(FB.doc(FB.db, "users", id), { assignedSites: ids })).then(function(){
        toast("تم تحديث مواقع المشرف");
      }).catch(function(){});
    }
    else if(act === "toggle-sup-active"){
      var target = cloud.teamUsers.filter(function(x){ return x.uid === id; })[0];
      if(!target) return;
      var nextActive = target.active === false;
      trackWrite(FB.updateDoc(FB.doc(FB.db, "users", id), { active: nextActive })).then(function(){
        toast(nextActive ? "تم تفعيل حساب المشرف" : "تم تعليق حساب المشرف");
      }).catch(function(){});
    }
    else if(act === "delete-sup"){
      var target2 = cloud.teamUsers.filter(function(x){ return x.uid === id; })[0];
      confirmBox("إزالة المشرف", "سيتم حذف صلاحية «"+((target2 && target2.name) || "المشرف")+"» من الشركة.", "إزالة", function(){
        trackWrite(FB.deleteDoc(FB.doc(FB.db, "users", id))).then(function(){
          toast("تمت إزالة المشرف");
        }).catch(function(){});
      });
    }
    else if(act === "exit-company-print"){
      document.body.classList.remove("printing");
      render();
    }
  });

  /* ---------- مراقبة حالة المصادقة عند بدء التشغيل ---------- */
  FB.onAuthStateChanged(FB.auth, function(user){
    if(cloud.registering) return;
    if(cloud.inviteCodeParam && !user){
      cloud.mode = "auth";
      cloud.authTab = "invite";
      render();
      return;
    }
    if(user){
      var savedMode = "";
      try{ savedMode = localStorage.getItem(MODE_KEY) || ""; }catch(e){}
      if(savedMode === "local" && !cloud.inviteCodeParam){
        cloud.mode = "local";
        state = load() || { sites: [] };
        render();
        return;
      }
      loadCloudSession(user);
    } else {
      detachAllListeners();
      var pref = "";
      try{ pref = localStorage.getItem(MODE_KEY) || ""; }catch(e){}
      if(pref === "local" && !cloud.inviteCodeParam){
        cloud.mode = "local";
        state = load() || { sites: [] };
      } else {
        cloud.mode = "auth";
      }
      render();
    }
  });

  window.onCloudLangChanged = function(){ updateHeader(); updateSyncPill(); render(); };
  render();
})();
