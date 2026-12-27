/* =====================================================================
   كشوفات المواقع (Kushufat) v3.0 — Excel-Matched Timesheet + Full AR/EN
   ===================================================================== */
var LS_KEY = "kshwft-offline-v1";
var MONTHS_AR = ["يناير","فبراير","مارس","أبريل","مايو","يونيو","يوليو","أغسطس","سبتمبر","أكتوبر","نوفمبر","ديسمبر"];
var I18N = window.KushufatI18n;
function T(key, vars){ return I18N ? I18N.t(key, vars) : key; }
function isEn(){ return I18N ? I18N.isEn() : false; }

function uid(){ return Date.now().toString(36) + Math.random().toString(36).slice(2,8); }
function esc(s){ return String(s==null?"":s).replace(/[&<>"']/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c];}); }
function pad2(n){ return (n<10?"0":"")+n; }
function monthKeyOf(d){ return d.getFullYear()+"-"+pad2(d.getMonth()+1); }
function daysInMonth(mk){ var p=mk.split("-"); return new Date(+p[0],+p[1],0).getDate(); }
function monthLabel(mk){ return I18N ? I18N.monthLabel(mk) : mk; }
function monthHeaderExcel(mk){ return I18N ? I18N.monthHeaderExcel(mk) : mk; }
function dowLabels(){ return I18N ? I18N.dowLabels() : ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"]; }
function shiftMonth(mk,delta){ var p=mk.split("-"); var d=new Date(+p[0],+p[1]-1+delta,1); return monthKeyOf(d); }
function fmtNum(n){ return (Math.round(n*100)/100).toString().replace(/\.0+$/,"").replace(/(\.\d)0$/,"$1"); }

/* ---------- الحالة والتخزين ---------- */
var state = load();
var ui = { view:"sites", siteId:null, month:monthKeyOf(new Date()), search:"", filter:"all" };
var onSaveHook = null;
var onMonthChangeHook = null;
var customRenderSites = null;
var customOpenMenu = null;

function load(){
  try{
    var s = JSON.parse(localStorage.getItem(LS_KEY));
    if(s && Array.isArray(s.sites)) return s;
  }catch(e){}
  return { sites:[] };
}
function save(kind, payload){
  if(onSaveHook && onSaveHook(kind, payload)) return;
  try{ localStorage.setItem(LS_KEY, JSON.stringify(state)); }
  catch(e){ toast(isEn() ? "Device storage is full — download a JSON backup." : "المساحة في الجهاز امتلأت — خذ نسخة احتياطية الآن"); }
}
function siteById(id){ for(var i=0;i<state.sites.length;i++) if(state.sites[i].id===id) return state.sites[i]; return null; }
function monthData(site,mk,create){
  if(!site.data) site.data={};
  if(!site.data[mk] && create) site.data[mk]={};
  return site.data[mk] || {};
}
function workerData(site,mk,wid,create){
  var md = monthData(site,mk,create);
  if(!md[wid] && create) md[wid] = { d:{}, o:{} };
  return md[wid] || { d:{}, o:{} };
}
function siteNote(site,mk){
  return (site && site.notes && site.notes[mk]) ? String(site.notes[mk]) : "";
}
function setSiteNote(site,mk,val){
  if(!site.notes) site.notes={};
  site.notes[mk] = String(val || "");
}

/* حسابات الكشف المطابقة لقالب الإكسل:
   عمال: أيام الدوتي = COUNT(duty). أيام الأوفرتايم = ((COUNTIFS(ot,">=7")*12) + (COUNT(ot)*4)) / 8
   حراس: إجمالي أيام الشغل = COUNT(12). */
function totals(site,wd){
  var dCount=0, oCount=0, oBig=0, k;
  for(k in wd.d) if(wd.d[k]) dCount++;
  for(k in wd.o) if(wd.o[k]){ oCount++; if(+wd.o[k]>=7) oBig++; }
  return { duty:dCount, otDays:((oBig*12)+(oCount*4))/8, otCount:oCount, worked:dCount };
}
function completion(site,mk){
  if(!site.workers.length) return 0;
  var dim = daysInMonth(mk), filled=0;
  site.workers.forEach(function(w){
    var wd = workerData(site,mk,w.id,false);
    for(var d=1;d<=dim;d++) if(wd.d[d]) filled++;
  });
  return Math.round(filled/(site.workers.length*dim)*100);
}

var toastTimer=null;
function toast(msg){
  var t=document.getElementById("toast");
  if(!t) return;
  t.querySelector("span").textContent=msg;
  t.hidden=false;
  clearTimeout(toastTimer);
  toastTimer=setTimeout(function(){ t.hidden=true; },3400);
}

/* ---------- نوافذ منبثقة ---------- */
function openModal(html){
  document.getElementById("modalRoot").innerHTML =
    '<div class="overlay" data-act="overlay" role="dialog" aria-modal="true"><div class="modal">'+html+'</div></div>';
  var inp = document.querySelector("#modalRoot input, #modalRoot textarea");
  if(inp) setTimeout(function(){ inp.focus(); }, 30);
}
function closeModal(){ document.getElementById("modalRoot").innerHTML=""; }
var confirmCb=null;
function confirmBox(title,body,okLabel,cb){
  confirmCb=cb;
  openModal('<h2>'+esc(title)+'</h2><p class="hint">'+esc(body)+'</p>'+
    '<div class="actions"><button class="btn danger solid" data-act="confirm-yes">'+esc(okLabel)+'</button>'+
    '<button class="btn" data-act="close-modal">'+esc(T("cancelBtn"))+'</button></div>');
}

/* ---------- التنزيل والنسخ الاحتياطي ---------- */
function downloadBlob(blob,filename){
  var a=document.createElement("a");
  a.href=URL.createObjectURL(blob); a.download=filename;
  document.body.appendChild(a); a.click();
  setTimeout(function(){ URL.revokeObjectURL(a.href); a.remove(); }, 1500);
}
function downloadSelf(){
  if(/^https?:$/.test(location.protocol)){
    Promise.all([
      fetch("./index.html").then(function(r){ return r.text(); }),
      fetch("./assets/css/app.css").then(function(r){ return r.text(); }),
      fetch("./assets/js/i18n.js").then(function(r){ return r.text(); }),
      fetch("./assets/js/xlsx-export.js").then(function(r){ return r.text(); }),
      fetch("./assets/js/app.js").then(function(r){ return r.text(); }),
      fetch("./icons/icon.svg").then(function(r){ return r.blob(); }).then(blobToDataURL).catch(function(){ return ""; })
    ]).then(function(p){
      var html=p[0];
      html=html.replace(/<link rel="stylesheet" href=".\/assets\/css\/app.css" \/?>/, function(){ return "<style>\n"+p[1].replace(/url\("\.\.\/fonts\/[^)]*\)/g,"local('Cairo')")+"\n</style>"; });
      html=html.replace(/<script src=".\/assets\/js\/i18n.js"><\/script>/, function(){ return "<script>\n"+p[2].replace(/<\/script/g,"<\\/script")+"\n<\/script>"; });
      html=html.replace(/<script src=".\/assets\/js\/xlsx-export.js"><\/script>/, function(){ return "<script>\n"+p[3].replace(/<\/script/g,"<\\/script")+"\n<\/script>"; });
      html=html.replace(/<script src=".\/assets\/js\/firebase-bundle.js"><\/script>/, "");
      html=html.replace(/<script src=".\/assets\/js\/cloud.js"><\/script>/, "");
      html=html.replace(/<script src=".\/assets\/js\/app.js"><\/script>/, function(){ return "<script>\n"+p[4].replace(/<\/script/g,"<\\/script")+"\n<\/script>"; });
      html=html.replace(/\s*<link rel="(manifest|preload)"[^>]*>/g,"");
      html=html.replace(/<link rel="(icon|apple-touch-icon)"[^>]*>/g, function(){ return p[5] ? '<link rel="icon" href="'+p[5]+'" />' : ""; });
      if(p[5]) html=html.replace(/<img src=".\/icons\/icon.svg"/, '<img src="'+p[5]+'"');
      html=html.replace(/<title>[^<]*<\/title>/,"<title>"+esc(T("singleFileTitle"))+"</title>");
      downloadBlob(new Blob(["<!doctype html>\n"+html.replace(/^<!doctype html>\s*/i,"")],{type:"text/html;charset=utf-8"}),"kushufat-offline.html");
      toast(T("toastSingleFileSaved"));
    }).catch(function(){ downloadSelfClone(); });
    return;
  }
  downloadSelfClone();
}
function blobToDataURL(b){ return new Promise(function(res,rej){ var fr=new FileReader(); fr.onload=function(){res(fr.result);}; fr.onerror=rej; fr.readAsDataURL(b); }); }
function downloadSelfClone(){
  var clone=document.documentElement.cloneNode(true);
  var app=clone.querySelector("#app"); if(app) app.innerHTML="";
  var mr=clone.querySelector("#modalRoot"); if(mr) mr.innerHTML="";
  var pa=clone.querySelector("#printArea"); if(pa) pa.innerHTML="";
  var ts=clone.querySelector("#toast"); if(ts){ ts.hidden=true; }
  var html="<!doctype html>\n"+clone.outerHTML;
  downloadBlob(new Blob([html],{type:"text/html;charset=utf-8"}),"kushufat-offline.html");
  toast(T("toastSingleFileSaved"));
}
function backupJSON(){
  var d=new Date(), fn="kushufat-backup-"+d.getFullYear()+"-"+pad2(d.getMonth()+1)+"-"+pad2(d.getDate())+".json";
  downloadBlob(new Blob([JSON.stringify(state,null,2)],{type:"application/json"}),fn);
  toast(T("toastBackupSaved"));
}

/* ---------- عرض التطبيق ---------- */
function render(){
  document.body.classList.remove("printing");
  if(ui.view==="sheet" && siteById(ui.siteId)) renderSheet();
  else { ui.view="sites"; if(customRenderSites) customRenderSites(); else renderSites(); }
  window.scrollTo(0,0);
}

window.onLangChanged = function(){
  if(document.body.classList.contains("printing") && siteById(ui.siteId)){
    printView();
    return;
  }
  if(typeof window.onCloudLangChanged === "function"){
    window.onCloudLangChanged();
  } else {
    render();
  }
};

function chip(val,label){
  return '<button class="chip" data-act="filter" data-val="'+val+'" aria-pressed="'+(ui.filter===val)+'">'+esc(label)+'</button>';
}

function addSiteModal(){
  openModal('<h2>'+esc(T("addSiteTitle"))+'</h2>'+
    '<label for="nsName">'+esc(T("siteNameLabel"))+'</label>'+
    '<input type="text" id="nsName" placeholder="'+esc(T("siteNamePlaceholder"))+'">'+
    '<label for="nsZone">'+esc(T("siteZoneLabel"))+'</label>'+
    '<input type="text" id="nsZone" placeholder="'+esc(T("siteZonePlaceholder"))+'">'+
    '<label for="nsType">'+esc(T("siteTypeLabel"))+'</label><select id="nsType">'+
    '<option value="workers">'+esc(T("typeWorkersOpt"))+'</option>'+
    '<option value="guards">'+esc(T("typeGuardsOpt"))+'</option></select>'+
    '<div class="actions"><button class="btn primary" data-act="add-site-save">'+esc(T("addSiteSave"))+'</button>'+
    '<button class="btn" data-act="close-modal">'+esc(T("cancelBtn"))+'</button></div>');
}

function addDemo(){
  var mk=ui.month, dim=daysInMonth(mk);
  var s={id:uid(),name:T("demoSiteName"),zone:T("demoZone"),type:"workers",workers:[],data:{},notes:{}};
  s.notes[mk] = T("demoNote");
  var names = isEn()
    ? ["Benson Mbugua Kimani (SUP)","Harri Shunkar Singh","Mark Odhiambo (CCTV)"]
    : ["أحمد محمود (مشرف)","سعيد حسن","خالد إبراهيم (CCTV)"];
  names.forEach(function(n,i){
    var w={id:uid(),name:n}; s.workers.push(w);
    var wd={d:{},o:{}};
    for(var d=1;d<=Math.min(dim,26);d++){ if(d%7!==6) wd.d[d]=8; }
    wd.o[3]=4; wd.o[10]=4; if(i===0) wd.o[17]=16;
    if(!s.data[mk]) s.data[mk]={};
    s.data[mk][w.id]=wd;
  });
  state.sites.push(s); save("create-site", s);
  ui.siteId=s.id; ui.view="sheet"; render();
  toast(T("toastDemoAdded"));
}

/* ---------- الأيقونات ---------- */
var ICON = {
  scan:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7V5a2 2 0 0 1 2-2h2M16 3h2a2 2 0 0 1 2 2v2M20 17v2a2 2 0 0 1-2 2h-2M8 21H6a2 2 0 0 1-2-2v-2"/><path d="M7 12h10"/></svg>',
  xlsx:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/><path d="m9 13 6 6M15 13l-6 6"/></svg>',
  csv:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/><path d="M8 13h8M8 17h5"/></svg>',
  print:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9V2h12v7"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/></svg>',
  backup:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12"/><path d="m7 10 5 5 5-5"/><path d="M5 21h14"/></svg>',
  restore:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21V9"/><path d="m7 14 5-5 5 5"/><path d="M5 3h14"/></svg>',
  file:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/></svg>',
  sheet:'<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 10h18M9 4v16"/></svg>',
  lock:'<svg viewBox="0 0 24 24" width="18" height="18" stroke="currentColor" fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="flex:0 0 auto;margin-top:3px"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>'
};

function workerNameById(wid){
  var s=siteById(ui.siteId); if(!s) return "";
  for(var i=0;i<s.workers.length;i++) if(s.workers[i].id===wid) return s.workers[i].name;
  return "";
}

/* ---------- المظهر ---------- */
var THEME_KEY="kushufat-theme";
function themePref(){ try{ var t=localStorage.getItem(THEME_KEY); return (t==="dark"||t==="light")?t:"auto"; }catch(e){ return "auto"; } }
function applyTheme(t){
  var root=document.documentElement;
  if(t==="dark"||t==="light") root.setAttribute("data-theme",t); else root.removeAttribute("data-theme");
  var btn=document.getElementById("themeBtn");
  if(btn){
    var label=t==="auto"?T("menuThemeAuto"):t==="dark"?T("menuThemeDark"):T("menuThemeLight");
    btn.setAttribute("title",label); btn.setAttribute("aria-label",label);
  }
}
function cycleTheme(){
  var cur=themePref(), next=cur==="auto"?"dark":cur==="dark"?"light":"auto";
  try{ if(next==="auto") localStorage.removeItem(THEME_KEY); else localStorage.setItem(THEME_KEY,next); }catch(e){}
  applyTheme(next);
  toast(next==="auto"?T("menuThemeAuto"):next==="dark"?T("menuThemeDark"):T("menuThemeLight"));
}
applyTheme(themePref());

/* ---------- قائمة الأدوات ---------- */
var deferredInstall=null;
function openMenu(){
  if(customOpenMenu){ customOpenMenu(); return; }
  openModal('<h2>'+esc(T("menuHeading"))+'</h2><div class="menu-list">'+
    '<button class="btn" data-act="toggle-lang">'+esc(T("menuLanguage"))+'</button>'+
    '<button class="btn" data-act="backup">'+ICON.backup+' '+esc(T("menuBackup"))+'</button>'+
    '<button class="btn" data-act="restore">'+ICON.restore+' '+esc(T("menuRestore"))+'</button>'+
    '<button class="btn" data-act="download-self">'+ICON.file+' '+esc(T("menuSingleFile"))+'</button>'+
    (deferredInstall?'<button class="btn primary" data-act="install">'+esc(T("menuInstall"))+'</button>':'')+
    '</div><div class="actions"><button class="btn" data-act="close-modal">'+esc(T("closeBtn"))+'</button></div>');
}

/* ---------- عرض المواقع (الوضع المحلي) ---------- */
function renderSites(){
  var mk=ui.month;
  var totalWorkers=0,totalGuards=0;
  state.sites.forEach(function(s){ if(s.type==="guards") totalGuards+=s.workers.length; else totalWorkers+=s.workers.length; });
  var q=ui.search.trim().toLowerCase();
  var loc = isEn() ? "en" : "ar";
  var list=state.sites.filter(function(s){
    if(ui.filter!=="all" && s.type!==ui.filter) return false;
    if(q && s.name.toLowerCase().indexOf(q)<0 && (!s.zone || s.zone.toLowerCase().indexOf(q)<0)) return false;
    return true;
  }).sort(function(a,b){ return a.name.localeCompare(b.name, loc); });

  var h='<div class="view">';
  h+='<div class="page-head"><div><h1>'+esc(T("sitesHeadingLocal"))+'</h1>'+
     '<p class="sub">'+esc(T("sitesSub", {count: state.sites.length, month: monthLabel(mk)}))+'</p></div>'+
     '<div class="toolbar">'+
       '<button class="btn" data-act="backup">'+ICON.backup+' '+esc(T("menuBackup"))+'</button>'+
       '<button class="btn" data-act="restore">'+ICON.restore+' '+esc(T("menuRestore"))+'</button>'+
       '<button class="btn primary" data-act="add-site">'+esc(T("newSiteBtn"))+'</button>'+
     '</div></div>';

  h+='<div class="stats">'+
     '<div class="stat"><b>'+state.sites.length+'</b><span>'+esc(T("kpiSites"))+'</span></div>'+
     '<div class="stat s-blue"><b>'+totalWorkers+'</b><span>'+esc(T("typeWorkers"))+'</span></div>'+
     '<div class="stat s-amber"><b>'+totalGuards+'</b><span>'+esc(T("typeGuards"))+'</span></div>'+
     '<div class="stat s-violet"><b style="font-size:1.15rem">'+esc(monthLabel(mk))+'</b><span>'+esc(T("pickMonth"))+'</span></div></div>';

  h+='<div class="rowflex" style="margin-top:14px">'+
     '<input type="search" id="siteSearch" class="grow" placeholder="'+esc(T("searchPlaceholder"))+'" value="'+esc(ui.search)+'" aria-label="'+esc(T("searchAria"))+'">'+
     '<div class="chips" role="group" aria-label="'+esc(T("siteTypeLabel"))+'">'+
       chip("all",T("filterAll"))+chip("workers",T("filterWorkers"))+chip("guards",T("filterGuards"))+
     '</div></div>';

  if(!state.sites.length){
    h+='<div class="card empty"><div class="empty-ico">'+ICON.sheet+'</div><h2>'+esc(T("noSitesTitle"))+'</h2>'+
       '<p>'+esc(T("noSitesDescLocal"))+'</p>'+
       '<div class="rowflex" style="justify-content:center;margin-top:14px">'+
       '<button class="btn primary" data-act="add-site">'+esc(T("newSiteBtn"))+'</button>'+
       '<button class="btn" data-act="demo">'+esc(T("addDemoBtn"))+'</button></div></div>';
  } else if(!list.length){
    h+='<div class="card empty"><div class="empty-ico">'+ICON.sheet+'</div><h2>'+esc(T("noSearchResults"))+'</h2>'+
       '<div class="rowflex" style="justify-content:center;margin-top:10px"><button class="btn" data-act="clear-search">'+esc(T("filterAll"))+'</button></div></div>';
  } else {
    h+='<div class="sites">';
    list.forEach(function(s,idx){
      var pct=completion(s,mk);
      var initial=(s.name.trim().charAt(0)||"S");
      h+='<article class="site '+s.type+'" style="--i:'+idx+'"><div class="site-top">'+
         '<div class="avatar" aria-hidden="true">'+esc(initial)+'</div>'+
         '<div class="grow" style="min-width:0"><h3>'+esc(s.name)+'</h3>'+
         '<span class="badge '+s.type+'">'+esc(s.type==="guards"?T("typeGuards"):T("typeWorkers"))+'</span>'+
         (s.zone ? ' <span class="site-tag">'+esc(s.zone)+'</span>' : '')+
         '</div></div>'+
         '<div class="meta">'+s.workers.length+' '+esc(s.type==="guards"?T("guardUnit"):T("workerUnit"))+' · '+esc(monthLabel(mk))+'</div>'+
         '<div class="prog"><div class="bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+pct+'"><i style="width:'+pct+'%"></i></div><b>'+pct+(isEn()?"%":"٪")+'</b></div>'+
         '<div class="site-actions"><button class="btn primary grow" data-act="open-site" data-id="'+s.id+'">'+esc(T("openSheetBtn"))+'</button>'+
         '<button class="btn" data-act="rename-site" data-id="'+s.id+'" aria-label="'+esc(T("editSiteTitle"))+'" title="'+esc(T("editSiteTitle"))+'">✎</button>'+
         '<button class="btn danger" data-act="delete-site" data-id="'+s.id+'" aria-label="'+esc(T("deleteSiteTitle"))+'">'+esc(T("deleteBtn"))+'</button></div></article>';
    });
    h+='</div>';
  }

  h+=calcSectionHtml();
  h+='</div>';
  document.getElementById("app").innerHTML=h;
  var si=document.getElementById("siteSearch");
  if(si) si.addEventListener("input",function(){
    ui.search=si.value; var pos=si.selectionStart; renderSites();
    var n=document.getElementById("siteSearch"); if(n){ n.focus(); try{n.setSelectionRange(pos,pos);}catch(e){} }
  });
}

/* ---------- عرض الكشف الشهري (مطابق لقالب الإكسل: # | الاسم | duty/o/t | 1..31 | Total) ---------- */
function renderSheet(){
  var site=siteById(ui.siteId), mk=ui.month, dim=daysInMonth(mk);
  var p=mk.split("-"), year=+p[0], mon=+p[1]-1;
  var isGuards = site.type==="guards";
  var pct=completion(site,mk);
  var now=new Date(), todayD = (now.getFullYear()===year && now.getMonth()===mon) ? now.getDate() : 0;
  var dows = dowLabels();
  var backArrow = isEn() ? "← " : "→ ";

  var h='<div class="view">';
  h+='<header class="top" style="display:block"><button class="btn small back-btn" data-act="back">'+backArrow+esc(T("backToSites"))+'</button>'+
     '<div class="page-head"><div>'+
     '<h1>'+esc(site.name)+'</h1>'+
     '<p class="sub"><span class="badge '+site.type+'">'+esc(isGuards?T("typeGuards"):T("typeWorkers"))+'</span> '+
     (site.zone ? '<span class="site-tag">'+esc(site.zone)+'</span> ' : '')+
     site.workers.length+' '+esc(isGuards?T("guardUnit"):T("workerUnit"))+' · '+esc(T("monthInputPct",{pct:pct}))+'</p></div>'+
     '<div class="toolbar">'+
       '<button class="btn" data-act="scan">'+ICON.scan+' '+esc(T("scanBtn"))+'</button>'+
       '<button class="btn soft" data-act="export-xlsx">'+ICON.xlsx+' '+esc(T("exportXlsxBtn"))+'</button>'+
       '<button class="btn" data-act="export-csv">'+ICON.csv+' '+esc(T("exportCsvBtn"))+'</button>'+
       '<button class="btn" data-act="print-view">'+ICON.print+' '+esc(T("printViewBtn"))+'</button>'+
       '<button class="btn primary" data-act="add-worker">'+esc(isGuards?T("addGuardBtn"):T("addWorkerBtn"))+'</button>'+
     '</div></div></header>';

  h+='<div class="sheet-bar">'+
     '<div class="monthnav"><button class="btn nav-arrow" data-act="month-prev" aria-label="'+esc(T("prevMonth"))+'" title="'+esc(T("prevMonth"))+'">‹</button>'+
     '<span class="mname" aria-live="polite">'+esc(monthLabel(mk))+'</span>'+
     '<button class="btn nav-arrow" data-act="month-next" aria-label="'+esc(T("nextMonth"))+'" title="'+esc(T("nextMonth"))+'">›</button>'+
     '<input type="month" id="monthPick" value="'+mk+'" aria-label="'+esc(T("pickMonth"))+'"></div>'+
     '<span class="grow"></span>'+
     '<button class="btn small" data-act="fill-duty">'+esc(isGuards?T("fillGuardsAll"):T("fillDutyAll"))+'</button>'+
     (isGuards?"":'<button class="btn small" data-act="fill-ot4">'+esc(T("fillOt4All"))+'</button>')+
     '<button class="btn small danger" data-act="clear-month">'+esc(T("clearMonthBtn"))+'</button></div>';

  /* Framed Excel-Style Header Banner (matching G1:Y4) */
  h+='<div class="sheet-banner">'+
     '<div class="sheet-banner-main"><span>'+esc(site.name)+'</span>'+
     (site.zone ? '<span class="sheet-zone-pill">'+esc(site.zone)+'</span>' : '')+
     '</div><div class="sheet-banner-date">'+esc(monthHeaderExcel(mk))+'</div></div>';

  h+='<div class="legend">'+(isGuards
      ? '<span class="lg"><i class="sw" style="background:var(--green-bg);color:var(--accent-strong)">12</i>'+esc(T("legendGuard"))+'</span>'
      : '<span class="lg"><i class="sw" style="background:var(--green-bg);color:var(--accent-strong)">8</i>'+esc(T("legendDuty"))+'</span>'+
        '<span class="lg"><i class="sw" style="background:var(--ot-bg);color:var(--amber)">4</i>'+esc(T("legendOt4"))+'</span>'+
        '<span class="lg"><i class="sw" style="background:var(--amber-solid);color:#fff">16</i>'+esc(T("legendOt16"))+'</span>'+
        '<span>'+esc(T("legendTapHint"))+'</span>')+
     '</div>';

  if(!site.workers.length){
    h+='<div class="card empty"><div class="empty-ico">'+ICON.sheet+'</div><h2>'+esc(T("emptySheetTitle"))+'</h2>'+
       '<p>'+esc(T("emptySheetDesc"))+'</p>'+
       '<div class="rowflex" style="justify-content:center;margin-top:14px">'+
       '<button class="btn primary" data-act="add-worker">'+esc(T("addNamesBtn"))+'</button>'+
       '<button class="btn" data-act="scan">'+esc(T("scanFileBtn"))+'</button></div></div></div>';
    document.getElementById("app").innerHTML=h;
    bindMonthPick(); return;
  }

  /* Excel-Matched Table: A6:C7 merged Name | D6:AH7 Days 1..dim | AO6:AO7 Total */
  h+='<div class="sheet-scroll" role="region" aria-label="'+esc(site.name+" — "+monthLabel(mk))+'" tabindex="0"><table class="sheet" id="sheetTable"><thead><tr>'+
     '<th colspan="3" class="sticky-name-head" scope="colgroup">'+esc(T("colName"))+'</th>';
  for(var d=1;d<=dim;d++){
    var dow=new Date(year,mon,d).getDay();
    h+='<th scope="col" class="day-th '+(dow===5?"fri ":"")+(d===todayD?"today":"")+'">'+d+'<span class="dow">'+esc(dows[dow])+'</span></th>';
  }
  h+='<th class="sticky-total" scope="col">'+esc(T("colTotal"))+'</th></tr></thead><tbody>';

  var headcount=[]; for(var i=0;i<=dim;i++) headcount[i]=0;
  var sumDuty=0,sumOt=0,sumWorked=0;

  site.workers.forEach(function(w,wi){
    var wd=workerData(site,mk,w.id,false), t=totals(site,wd);
    sumDuty+=t.duty; sumOt+=t.otDays; sumWorked+=t.worked;
    for(var d2=1;d2<=dim;d2++) if(wd.d[d2]) headcount[d2]++;

    var numCell='<td class="sticky-num" rowspan="'+(isGuards?1:2)+'">'+(wi+1)+'</td>';
    var nameCell='<td class="sticky-name" rowspan="'+(isGuards?1:2)+'">'+
      '<div class="wname">'+esc(w.name)+'</div>'+
      '<div class="wtools">'+
      '<button class="btn small" data-act="fill-worker" data-id="'+w.id+'" title="'+esc(T("fillWorkerTitle"))+'">'+esc(T("fillWorkerShort"))+'</button>'+
      '<button class="btn small" data-act="edit-worker" data-id="'+w.id+'" title="'+esc(T("editWorkerTitle"))+'" aria-label="'+esc(T("editWorkerTitle"))+'">✎</button>'+
      '<button class="btn small danger" data-act="delete-worker" data-id="'+w.id+'" title="'+esc(T("deleteWorkerTitle"))+'" aria-label="'+esc(T("deleteWorkerTitle"))+'">✕</button></div></td>';

    if(isGuards){
      h+='<tr class="worker-sep">'+numCell+nameCell+
         '<td class="sticky-kind">'+esc(T("rowGuard"))+'</td>';
      for(var dg=1;dg<=dim;dg++) h+=cellHtml(w.id,"d",dg,wd.d[dg],year,mon,true);
      h+='<td class="sticky-total" data-total-d="'+w.id+'">'+fmtNum(t.worked)+'</td></tr>';
    } else {
      h+='<tr class="duty-row">'+numCell+nameCell+
         '<td class="sticky-kind">'+esc(T("rowDuty"))+'</td>';
      for(var dd=1;dd<=dim;dd++) h+=cellHtml(w.id,"d",dd,wd.d[dd],year,mon,true);
      h+='<td class="sticky-total" data-total-d="'+w.id+'">'+fmtNum(t.duty)+'</td></tr>';
      h+='<tr class="worker-sep">'+
         '<td class="sticky-kind">'+esc(T("rowOt"))+'</td>';
      for(var dof=1;dof<=dim;dof++) h+=cellHtml(w.id,"o",dof,wd.o[dof],year,mon,false);
      h+='<td class="sticky-total" data-total-o="'+w.id+'">'+fmtNum(t.otDays)+'</td></tr>';
    }
  });

  h+='</tbody><tfoot><tr><td colspan="3" class="sticky-foot-label">'+esc(isGuards?T("dailyGuardCount"):T("dailyDutyCount"))+'</td>';
  for(var dh=1;dh<=dim;dh++) h+='<td data-headcount="'+dh+'">'+(headcount[dh]||"")+'</td>';
  h+='<td class="sticky-total" id="grandTotal">'+(isGuards
      ? fmtNum(sumWorked)+'<span class="tot-sub">'+esc(T("grandTotalDays"))+'</span>'
      : fmtNum(sumDuty)+' '+esc(T("grandTotalDuty"))+'<span class="tot-sub">'+fmtNum(sumOt)+' '+esc(T("grandTotalOt"))+'</span>')+
     '</td></tr></tfoot></table></div>';

  /* Editable Note Box matching Excel Row 60 */
  h+='<div class="sheet-note-box">'+
     '<div class="sheet-note-label"><span>'+esc(T("sheetNoteLabel"))+'</span>'+
     (site.zone ? '<span class="sheet-note-zone">'+esc(site.zone)+'</span>' : '')+
     '</div>'+
     '<textarea id="sheetNoteInput" class="sheet-note-input" placeholder="'+esc(T("sheetNotePlaceholder"))+'" aria-label="'+esc(T("sheetNoteLabel"))+'">'+esc(siteNote(site,mk))+'</textarea>'+
     '</div>';

  h+='<p class="hint">'+esc(isGuards?T("sheetHintGuards"):T("sheetHintWorkers"))+' '+esc(T("sheetHintAutoSave"))+'</p>';
  h+=summaryHtml(site,mk);
  h+=calcSectionHtml();
  h+='</div>';

  document.getElementById("app").innerHTML=h;
  bindMonthPick();
  bindNoteInput();
}

function cellHtml(wid,kind,day,val,year,mon,isDutyRow){
  var dow=new Date(year,mon,day).getDay();
  var cls="cell"+(dow===5?" fri":"");
  if(val){
    if(kind==="o") cls+= (+val>=7?" ot16":" ot4");
    else cls+= " duty-on";
  } else if(isDutyRow){
    cls+= " cell-absent";
  }
  var who=workerNameById(wid);
  var kindLabel = kind==="o" ? T("rowOt") : T("rowDuty");
  return '<td class="'+cls+'" data-cell data-w="'+wid+'" data-kind="'+kind+'" data-day="'+day+'" '+
         'tabindex="0" role="button" aria-pressed="'+(val?"true":"false")+'" aria-label="'+esc(who+' - '+day+' - '+kindLabel+(val?": "+val:""))+'">'+(val?esc(val):"")+'</td>';
}

function bindMonthPick(){
  var mp=document.getElementById("monthPick");
  if(mp) mp.addEventListener("change",function(){ if(mp.value){ ui.month=mp.value; if(onMonthChangeHook) onMonthChangeHook(ui.month); renderSheet(); }});
}

var noteSaveTimer = null;
function bindNoteInput(){
  var ni=document.getElementById("sheetNoteInput");
  if(!ni) return;
  function commitNote(){
    var site=siteById(ui.siteId); if(!site) return;
    setSiteNote(site, ui.month, ni.value);
    save("month", { site: site, month: ui.month });
  }
  ni.addEventListener("input", function(){
    clearTimeout(noteSaveTimer);
    noteSaveTimer = setTimeout(commitNote, 450);
  });
  ni.addEventListener("blur", function(){
    clearTimeout(noteSaveTimer);
    commitNote();
  });
}

function tapCell(td){
  var site=siteById(ui.siteId); if(!site) return;
  var wid=td.getAttribute("data-w"), kind=td.getAttribute("data-kind"), day=td.getAttribute("data-day");
  var wd=workerData(site,ui.month,wid,true);
  var cur=wd[kind][day]||0, next=0;
  if(kind==="d") next = cur ? 0 : (site.type==="guards"?12:8);
  else next = !cur ? 4 : (cur===4 ? 16 : 0);
  if(next) wd[kind][day]=next; else delete wd[kind][day];
  save("month", { site: site, month: ui.month });
  var p=ui.month.split("-");
  var tmp=document.createElement("tbody");
  tmp.innerHTML="<tr>"+cellHtml(wid,kind,+day,next,+p[0],+p[1]-1, kind==="d")+"</tr>";
  var nc=tmp.firstChild.firstChild;
  nc.classList.add("pop");
  var hadFocus = document.activeElement===td;
  td.replaceWith(nc);
  if(hadFocus) nc.focus({preventScroll:true});
  refreshTotals(site,wid);
  refreshSummary(site);
}

function refreshTotals(site,wid){
  var dim=daysInMonth(ui.month);
  var t=totals(site,workerData(site,ui.month,wid,false));
  var cellD=document.querySelector('[data-total-d="'+wid+'"]');
  var cellO=document.querySelector('[data-total-o="'+wid+'"]');
  if(cellD) cellD.textContent = fmtNum(site.type==="guards" ? t.worked : t.duty);
  if(cellO) cellO.textContent = fmtNum(t.otDays);

  var sumDuty=0,sumOt=0,sumWorked=0,headcount=[];
  for(var i=0;i<=dim;i++) headcount[i]=0;
  site.workers.forEach(function(w){
    var wd=workerData(site,ui.month,w.id,false), tt=totals(site,wd);
    sumDuty+=tt.duty; sumOt+=tt.otDays; sumWorked+=tt.worked;
    for(var d=1;d<=dim;d++) if(wd.d[d]) headcount[d]++;
  });
  for(var d2=1;d2<=dim;d2++){
    var hc=document.querySelector('[data-headcount="'+d2+'"]');
    if(hc) hc.textContent=headcount[d2]||"";
  }
  var g=document.getElementById("grandTotal");
  if(g) g.innerHTML = site.type==="guards"
    ? fmtNum(sumWorked)+'<span class="tot-sub">'+esc(T("grandTotalDays"))+'</span>'
    : fmtNum(sumDuty)+' '+esc(T("grandTotalDuty"))+'<span class="tot-sub">'+fmtNum(sumOt)+' '+esc(T("grandTotalOt"))+'</span>';
}

function fillMonth(kind,value,onlyWorkerId){
  var site=siteById(ui.siteId), dim=daysInMonth(ui.month);
  site.workers.forEach(function(w){
    if(onlyWorkerId && w.id!==onlyWorkerId) return;
    var wd=workerData(site,ui.month,w.id,true);
    for(var d=1;d<=dim;d++){
      if(value) wd[kind][d]=value; else delete wd[kind][d];
    }
  });
  save("month", { site: site, month: ui.month }); renderSheet();
}

function addWorkerModal(){
  var site=siteById(ui.siteId), isGuards=site.type==="guards";
  openModal('<h2>'+esc(isGuards?T("addGuardModalTitle"):T("addWorkerModalTitle"))+' — '+esc(site.name)+'</h2>'+
    '<label for="nwName">'+esc(T("oneNameLabel"))+'</label>'+
    '<input type="text" id="nwName" placeholder="'+esc(T("oneNamePlaceholder"))+'">'+
    '<div class="actions"><button class="btn primary" data-act="add-worker-save">'+esc(T("addBtn"))+'</button>'+
    '<button class="btn" data-act="close-modal">'+esc(T("cancelBtn"))+'</button></div>'+
    '<hr style="border:none;border-top:1px solid var(--border);margin:18px 0">'+
    '<label for="bulkNames">'+esc(T("bulkNamesLabel"))+'</label>'+
    '<textarea id="bulkNames" placeholder="'+esc(T("bulkNamesPlaceholder"))+'"></textarea>'+
    '<div class="actions"><button class="btn primary" data-act="bulk-save">'+esc(T("addBtn"))+'</button></div>');
}

function addWorkers(list){
  var site=siteById(ui.siteId);
  var existing={};
  site.workers.forEach(function(w){ existing[w.name.trim().toLowerCase()]=1; });
  var added=0, skipped=0;
  list.forEach(function(item){
    var name=(item.name||"").trim(); if(!name) return;
    if(existing[name.toLowerCase()]){ skipped++; return; }
    existing[name.toLowerCase()]=1;
    var w={id:uid(),name:name};
    site.workers.push(w); added++;
    if(item.duty||item.ot||item.days){
      var wd=workerData(site,ui.month,w.id,true);
      var src=item.days||item.duty||{};
      for(var d in src) wd.d[d]= site.type==="guards" ? 12 : 8;
      if(item.ot) for(var d2 in item.ot) wd.o[d2]= +item.ot[d2]>=7?16:4;
    }
  });
  save("workers", { site: site, month: ui.month });
  return {added:added,skipped:skipped};
}

/* ---------- تصدير Excel (.xlsx) و CSV وطباعة (مطابق لقالب الإكسل تماماً بدون عمود المسمى) ---------- */
function exportXlsx(){
  var site=siteById(ui.siteId), mk=ui.month, dim=daysInMonth(mk), isGuards=site.type==="guards";
  if(!site || !window.KushufatXlsx){ toast(T("errGeneric")); return; }
  var bytes = window.KushufatXlsx.buildWorkbookBytes(
    site, mk, dim, isGuards, I18N ? I18N.lang() : "ar", monthHeaderExcel(mk), workerData, totals
  );
  var fn = site.name.replace(/[\\/:*?"<>|]/g,"-") + "-" + mk + ".xlsx";
  downloadBlob(new Blob([bytes], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }), fn);
  toast(T("toastXlsxExported"));
}

function csvCell(v){
  v=String(v==null?"":v);
  if(/[",\n\r]/.test(v)) return '"'+v.replace(/"/g,'""')+'"';
  return v;
}

function exportCSV(){
  var site=siteById(ui.siteId), mk=ui.month, dim=daysInMonth(mk), isGuards=site.type==="guards";
  var rows=[];
  rows.push([site.name + (site.zone ? " " + site.zone : ""), monthHeaderExcel(mk)]);
  var head=[T("colNum"), T("colName"), T("colType")];
  for(var d=1;d<=dim;d++) head.push(d);
  head.push(T("colTotal"));
  rows.push(head);
  var headcount=[]; for(var i=0;i<=dim;i++) headcount[i]=0;
  site.workers.forEach(function(w,wi){
    var wd=workerData(site,mk,w.id,false), t=totals(site,wd);
    for(var d2=1;d2<=dim;d2++) if(wd.d[d2]) headcount[d2]++;
    if(isGuards){
      var r=[wi+1, w.name, T("rowGuard")];
      for(var dg=1;dg<=dim;dg++) r.push(wd.d[dg]||"");
      r.push(t.worked); rows.push(r);
    } else {
      var rd=[wi+1, w.name, T("rowDuty")];
      for(var dd=1;dd<=dim;dd++) rd.push(wd.d[dd]||"");
      rd.push(t.duty); rows.push(rd);
      var ro=["", "", T("rowOt")];
      for(var dof=1;dof<=dim;dof++) ro.push(wd.o[dof]||"");
      ro.push(fmtNum(t.otDays)); rows.push(ro);
    }
  });
  var hr=["", isGuards?T("dailyGuardCount"):T("dailyDutyCount"), ""];
  for(var dh=1;dh<=dim;dh++) hr.push(headcount[dh]||"");
  hr.push(""); rows.push(hr);
  var nt = siteNote(site,mk);
  if(site.zone) rows.push(["", site.zone]);
  if(nt) rows.push([T("sheetNoteLabel"), nt]);
  rows.push(["Designed By Mr.mstfa"]);
  var csv="\ufeff"+rows.map(function(r){ return r.map(csvCell).join(","); }).join("\r\n");
  downloadBlob(new Blob([csv],{type:"text/csv;charset=utf-8"}),
    site.name.replace(/[\\/:*?"<>|]/g,"-")+"-"+mk+".csv");
  toast(T("toastCsvExported"));
}

function printView(){
  var site=siteById(ui.siteId), mk=ui.month, dim=daysInMonth(mk), isGuards=site.type==="guards";
  var noteText = siteNote(site, mk);
  var h='<div class="rowflex" style="margin-bottom:12px">'+
    '<button class="btn primary" data-act="exit-print">'+esc(T("exitPrintBtn"))+'</button>'+
    '<button class="btn" onclick="window.print()">'+esc(T("printNowBtn"))+'</button></div>';

  h+='<div class="p-banner">'+esc(site.name)+(site.zone?' &nbsp; '+esc(site.zone):'')+' &nbsp;&nbsp;&nbsp; '+esc(monthHeaderExcel(mk))+'</div>';
  h+='<table><thead><tr><th colspan="3">'+esc(T("colName"))+'</th>';
  for(var d=1;d<=dim;d++) h+='<th>'+d+'</th>';
  h+='<th>'+esc(T("colTotal"))+'</th></tr></thead><tbody>';

  var headcount=[]; for(var i=0;i<=dim;i++) headcount[i]=0;
  site.workers.forEach(function(w,wi){
    var wd=workerData(site,mk,w.id,false), t=totals(site,wd);
    for(var d2=1;d2<=dim;d2++) if(wd.d[d2]) headcount[d2]++;
    if(isGuards){
      h+='<tr class="p-sep"><td class="p-num">'+(wi+1)+'</td><td class="pname">'+esc(w.name)+'</td><td class="p-kind">'+esc(T("rowGuard"))+'</td>';
      for(var dg=1;dg<=dim;dg++) h+='<td class="'+(wd.d[dg]?"":"p-absent")+'">'+(wd.d[dg]||"")+'</td>';
      h+='<td class="p-total">'+fmtNum(t.worked)+'</td></tr>';
    } else {
      h+='<tr class="p-duty"><td class="p-num" rowspan="2">'+(wi+1)+'</td><td class="pname" rowspan="2">'+esc(w.name)+'</td><td class="p-kind">'+esc(T("rowDuty"))+'</td>';
      for(var dd=1;dd<=dim;dd++) h+='<td class="'+(wd.d[dd]?"":"p-absent")+'">'+(wd.d[dd]||"")+'</td>';
      h+='<td class="p-total">'+fmtNum(t.duty)+'</td></tr>';
      h+='<tr class="p-sep"><td class="p-kind">'+esc(T("rowOt"))+'</td>';
      for(var dof=1;dof<=dim;dof++) h+='<td class="'+(wd.d[dof]?"":"p-absent")+'">'+(wd.o[dof]||"")+'</td>';
      h+='<td class="p-total">'+fmtNum(t.otDays)+'</td></tr>';
    }
  });

  h+='</tbody><tfoot><tr><td colspan="3" style="text-align:start;padding:4px 6px">'+esc(isGuards?T("dailyGuardCount"):T("dailyDutyCount"))+'</td>';
  for(var dh=1;dh<=dim;dh++) h+='<td>'+(headcount[dh]||"")+'</td>';
  h+='<td></td></tr></tfoot></table>';

  if(site.zone) h+='<div class="p-footer-zone">'+esc(site.zone)+'</div>';
  h+='<div class="p-note-wrap"><div class="p-note-lbl">'+esc(T("sheetNoteLabel"))+'</div><div class="p-note-val">'+esc(noteText)+'</div></div>';
  h+='<div class="psig">Designed By Mr.mstfa</div>';

  var pa = document.getElementById("printArea");
  pa.setAttribute("dir", isEn() ? "ltr" : "rtl");
  pa.innerHTML=h;
  document.body.classList.add("printing");
  window.scrollTo(0,0);
}

/* ---------- ملخص الشهر وطريقة الحساب ---------- */
function calcSectionHtml(){
  return '<details class="card" id="calcHelp"><summary>'+esc(T("calcDetailsTitle"))+'</summary>'+
     '<div class="calc-grid">'+
     '<div class="formula"><h3>'+esc(T("calcWorkersTitle"))+'</h3>'+
     esc(T("calcWorkersDuty"))+'<br>'+
     esc(T("calcWorkersOt"))+'<code>((COUNTIFS(OT,"&gt;=7")*12)+(COUNT(OT)*4))/8</code>'+
     '<span class="ex">'+esc(T("calcWorkersEx"))+'</span></div>'+
     '<div class="formula"><h3>'+esc(T("calcGuardsTitle"))+'</h3>'+
     esc(T("calcGuardsDesc"))+'<br>'+esc(T("calcGuardsFoot"))+'</div>'+
     '</div>'+
     '<p class="hint privacy-note">'+ICON.lock+'<span>'+esc(T("calcPrivacy"))+'</span></p></details>';
}

function sheetSummary(site,mk){
  var dim=daysInMonth(mk), isGuards=site.type==="guards";
  var rows=[], sum={duty:0,otDays:0,otCount:0,worked:0}, headcount=[], otcount=[];
  for(var i=0;i<=dim;i++){ headcount[i]=0; otcount[i]=0; }
  site.workers.forEach(function(w){
    var wd=workerData(site,mk,w.id,false), t=totals(site,wd);
    var n4=0,n16=0;
    for(var d=1;d<=dim;d++){
      if(wd.d[d]) headcount[d]++;
      if(!isGuards && wd.o[d]){ otcount[d]++; if(+wd.o[d]>=7) n16++; else n4++; }
    }
    sum.duty+=t.duty; sum.otDays+=t.otDays; sum.worked+=t.worked;
    rows.push({name:w.name,duty:t.duty,otDays:t.otDays,worked:t.worked,n4:n4,n16:n16,
      total:isGuards?t.worked:t.duty+t.otDays});
  });
  return {rows:rows,sum:sum,headcount:headcount,otcount:otcount,dim:dim,isGuards:isGuards};
}

function summaryHtml(site,mk){
  var s=sheetSummary(site,mk), g=s.isGuards;
  if(!site.workers.length) return "";
  var h='<section class="card summary" id="sheetSummary" aria-labelledby="sumTitle"><div class="rowflex">'+
    '<h2 id="sumTitle" class="grow">'+esc(T("summaryHeading",{month:monthLabel(mk)}))+'</h2>'+
    '<button class="btn small" data-act="export-summary">'+ICON.csv+' '+esc(T("exportSummaryCsv"))+'</button></div>';
  h+='<div class="stats" style="margin-top:10px">';
  if(g){
    var daysWith=0; for(var d=1;d<=s.dim;d++) if(s.headcount[d]) daysWith++;
    h+='<div class="stat"><b>'+fmtNum(s.sum.worked)+'</b><span>'+esc(T("sumWorkDays12"))+'</span></div>'+
       '<div class="stat s-amber"><b>'+site.workers.length+'</b><span>'+esc(T("filterGuards"))+'</span></div>'+
       '<div class="stat s-blue"><b>'+daysWith+'</b><span>'+esc(T("grandTotalDays"))+'</span></div>'+
       '<div class="stat s-violet"><b>'+fmtNum(daysWith?s.sum.worked/daysWith:0)+'</b><span>'+esc(T("sumAvgDuty"))+'</span></div>';
  } else {
    h+='<div class="stat"><b>'+fmtNum(s.sum.duty)+'</b><span>'+esc(T("sumDutyDays"))+'</span></div>'+
       '<div class="stat s-amber"><b>'+fmtNum(s.sum.otDays)+'</b><span>'+esc(T("sumOtDays"))+'</span></div>'+
       '<div class="stat s-blue"><b>'+fmtNum(s.sum.duty+s.sum.otDays)+'</b><span>'+esc(T("sumGrandTotal"))+'</span></div>'+
       '<div class="stat s-violet"><b>'+site.workers.length+'</b><span>'+esc(T("filterWorkers"))+'</span></div>';
  }
  h+='</div><div class="summary-scroll"><table class="sum"><thead><tr><th>'+esc(T("colNum"))+'</th><th class="nm">'+esc(T("colName"))+'</th>';
  h+= g ? '<th>'+esc(T("sumWorkDays12"))+'</th>'
        : '<th>'+esc(T("sumDutyDays"))+'</th><th>'+esc(T("sumOt4"))+'</th><th>'+esc(T("sumOt16"))+'</th><th>'+esc(T("sumOtDays"))+'</th><th>'+esc(T("sumGrandTotal"))+'</th>';
  h+='</tr></thead><tbody>';
  s.rows.forEach(function(r,i){
    h+='<tr><td>'+(i+1)+'</td><td class="nm">'+esc(r.name)+'</td>';
    h+= g ? '<td>'+fmtNum(r.worked)+'</td>' : '<td>'+fmtNum(r.duty)+'</td><td>'+r.n4+'</td><td>'+r.n16+'</td><td>'+fmtNum(r.otDays)+'</td><td><b>'+fmtNum(r.total)+'</b></td>';
    h+='</tr>';
  });
  h+='</tbody><tfoot><tr><td></td><td class="nm">'+esc(T("colTotal"))+'</td>';
  if(g) h+='<td>'+fmtNum(s.sum.worked)+'</td>';
  else {
    var a4=0,a16=0; s.rows.forEach(function(r){ a4+=r.n4; a16+=r.n16; });
    h+='<td>'+fmtNum(s.sum.duty)+'</td><td>'+a4+'</td><td>'+a16+'</td><td>'+fmtNum(s.sum.otDays)+'</td><td>'+fmtNum(s.sum.duty+s.sum.otDays)+'</td>';
  }
  h+='</tr></tfoot></table></div></section>';
  return h;
}

function refreshSummary(site){
  var old=document.getElementById("sheetSummary"); if(!old) return;
  var tmp=document.createElement("div"); tmp.innerHTML=summaryHtml(site,ui.month);
  if(tmp.firstChild) old.replaceWith(tmp.firstChild);
}

function exportSummaryCSV(){
  var site=siteById(ui.siteId), mk=ui.month, s=sheetSummary(site,mk), g=s.isGuards;
  var rows=[];
  rows.push([T("summaryHeading",{month:monthLabel(mk)})+" — "+site.name, g?T("typeGuards"):T("typeWorkers")]);
  rows.push(g ? [T("colNum"),T("colName"),T("sumWorkDays12")] : [T("colNum"),T("colName"),T("sumDutyDays"),T("sumOt4"),T("sumOt16"),T("sumOtDays"),T("sumGrandTotal")]);
  s.rows.forEach(function(r,i){
    rows.push(g ? [i+1,r.name,r.worked] : [i+1,r.name,r.duty,r.n4,r.n16,fmtNum(r.otDays),fmtNum(r.total)]);
  });
  if(g) rows.push(["",T("colTotal"),s.sum.worked]);
  else {
    var a4=0,a16=0; s.rows.forEach(function(r){ a4+=r.n4; a16+=r.n16; });
    rows.push(["",T("colTotal"),s.sum.duty,a4,a16,fmtNum(s.sum.otDays),fmtNum(s.sum.duty+s.sum.otDays)]);
  }
  rows.push([]);
  rows.push(["Designed By Mr.mstfa"]);
  var csv="\ufeff"+rows.map(function(r){ return r.map(csvCell).join(","); }).join("\r\n");
  downloadBlob(new Blob([csv],{type:"text/csv;charset=utf-8"}),
    "summary-"+site.name.replace(/[\\/:*?"<>|]/g,"-")+"-"+mk+".csv");
  toast(T("toastSummaryCsvExported"));
}
function rangeDays(dim){ var a=[]; for(var d=1;d<=dim;d++) a.push(d); return a; }

/* ---------- محللات استيراد Excel / CSV / PDF ---------- */
/* ---------- ماسح الأسماء: Excel / CSV / نص / PDF / صورة ---------- */
var HEADER_WORDS=["name","names","الاسم","الأسماء","الاسماء","designation","role","المسمى","الوظيفة",
  "total","الإجمالي","الاجمالي","التوتال","site","الموقع","month","الشهر","date","التاريخ",
  "signature","التوقيع","prepared","approved","checked","days","الأيام","الايام","shift","الوردية",
  "sn","s/n","no","الرقم","ملاحظات","remarks","attendance","الحضور","كشف","timesheet","salary","الراتب",
  "النوع","type","اليوم","day","المجموع","إجمالي أيام الشغل","دوتي","أوفرتايم","اوفرتايم","12 ساعة","duty","overtime"];
var MONTH_WORDS=["january","february","march","april","may","june","july","august","september","october","november","december",
  "jan","feb","mar","apr","jun","jul","aug","sep","sept","oct","nov","dec"].concat(MONTHS_AR);
function norm(s){ return String(s==null?"":s).trim().toLowerCase(); }
function isHeaderText(s){
  var n=norm(s); if(!n) return true;
  if(HEADER_WORDS.indexOf(n)>=0) return true;
  for(var i=0;i<MONTH_WORDS.length;i++) if(n.indexOf(MONTH_WORDS[i])>=0 && /20\d\d/.test(n)) return true;
  return false;
}
function looksLikeName(s){
  s=String(s==null?"":s).trim();
  if(s.length<3||s.length>60) return false;
  if(!/[A-Za-z\u0600-\u06FF]/.test(s)) return false;
  var digits=(s.match(/\d/g)||[]).length;
  if(digits>s.length/3) return false;
  if(isHeaderText(s)) return false;
  if(/^(duty|overtime|ot|دوتي|أوفرتايم|اوفرتايم|12 ساعة)$/i.test(s)) return false;
  return true;
}
function rowLabel(cells){
  for(var i=0;i<cells.length;i++){
    var n=norm(cells[i]); if(!n) continue;
    if(/^(duty|دوتي)$/.test(n)) return {kind:"duty",col:i};
    if(/^(overtime|ot|أوفرتايم|اوفرتايم)$/.test(n)) return {kind:"ot",col:i};
  }
  return null;
}
/* rows: مصفوفة صفوف، كل صف مصفوفة خلايا (نص/رقم/null) بترتيب الأعمدة */
function analyzeRows(rows){
  var dayCol={}; /* عمود -> رقم اليوم */
  rows.forEach(function(cells){
    var found={};
    cells.forEach(function(v,i){
      var n=+v;
      if(v!==""&&v!=null&&isFinite(n)&&n>=1&&n<=31&&Math.floor(n)===n) found[i]=n;
    });
    if(Object.keys(found).length>=20) dayCol=found;
  });
  var candidates=[], byName={}, current=null;
  function getCand(name,role){
    var key=name.trim().toLowerCase();
    if(byName[key]){ current=byName[key]; return current; }
    current={name:name.trim(),role:(role||"").trim(),duty:{},ot:{},days:{}};
    byName[key]=current; candidates.push(current);
    return current;
  }
  rows.forEach(function(cells){
    if(!cells) return;
    var label=rowLabel(cells);
    var numericDays={};
    cells.forEach(function(v,i){
      var n=+v;
      if(v===""||v==null||!isFinite(n)||n<=0) return;
      var day=dayCol[i];
      if(day) numericDays[day]=n;
    });
    var texts=[];
    cells.forEach(function(v,i){
      if(typeof v==="string"&&v.trim()&&isNaN(+v)) texts.push({col:i,text:v.trim()});
    });
    if(label){
      /* الاسم والتسمية في نفس الصف (زي تصدير CSV بتاعنا) */
      var nameBefore=null, roleBefore="";
      texts.forEach(function(t){
        if(t.col>=label.col) return;
        if(!nameBefore&&looksLikeName(t.text)) nameBefore=t;
        else if(nameBefore&&!roleBefore&&!isHeaderText(t.text)&&t.text.length<=40) roleBefore=t.text;
      });
      if(nameBefore) getCand(nameBefore.text,roleBefore);
      if(current){
        var target = label.kind==="duty" ? current.duty : current.ot;
        if(Object.keys(numericDays).length){
          for(var d in numericDays) target[d]=numericDays[d];
        } else {
          /* من غير صف أيام: القيم بعد عمود التسمية بالترتيب */
          var day=1;
          for(var i=label.col+1;i<cells.length&&day<=31;i++,day++){
            var n=+cells[i];
            if(cells[i]!==""&&cells[i]!=null&&isFinite(n)&&n>0) target[day]=n;
          }
        }
      }
      return;
    }
    var nameCell=null;
    for(var ti=0;ti<texts.length;ti++){
      if(looksLikeName(texts[ti].text)){ nameCell=texts[ti]; break; }
    }
    if(!nameCell) return;
    var role="";
    for(var tj=0;tj<texts.length;tj++){
      if(texts[tj]===nameCell) continue;
      if(!isHeaderText(texts[tj].text)&&texts[tj].text.length<=40){ role=texts[tj].text; break; }
    }
    var cand=getCand(nameCell.text,role);
    if(role&&!cand.role) cand.role=role;
    /* صف فيه اسم وقيم أيام كثيرة (حراس 12 أو دوتي 8) */
    var dayKeys=Object.keys(numericDays);
    if(dayKeys.length>=5){
      dayKeys.forEach(function(d){
        if(numericDays[d]>=7&&numericDays[d]!==8&&numericDays[d]!==12) cand.ot[d]=numericDays[d];
        else cand.days[d]=numericDays[d];
      });
    }
  });
  return candidates;
}
function parseDelimited(text){
  var lines=text.split(/\r?\n/).filter(function(l){ return l.trim(); });
  if(!lines.length) return [];
  var delim=",";
  ["\t",";",","].forEach(function(d){
    if(lines[0].split(d).length>lines[0].split(delim).length) delim=d;
  });
  var rows=lines.map(function(line){
    if(delim===","){
      var out=[],cur="",inQ=false;
      for(var i=0;i<line.length;i++){
        var c=line[i];
        if(inQ){ if(c==='"'){ if(line[i+1]==='"'){cur+='"';i++;} else inQ=false; } else cur+=c; }
        else if(c==='"') inQ=true;
        else if(c===","){ out.push(cur); cur=""; }
        else cur+=c;
      }
      out.push(cur); return out;
    }
    return line.split(delim);
  });
  return rows.map(function(r){ return r.map(function(v){
    v=String(v).trim();
    return v!==""&&isFinite(+v) ? +v : v;
  });});
}
function namesFromText(text){
  var out=[];
  text.split(/\r?\n/).forEach(function(line){
    line=line.replace(/^\s*[\d٠-٩]+[\s.\-\)]*/,"").trim();
    if(!line) return;
    var parts=line.split(/[,،\t|]/).map(function(s){return s.trim();}).filter(Boolean);
    if(parts.length&&looksLikeName(parts[0]))
      out.push({name:parts[0],role:parts[1]||"",duty:{},ot:{},days:{}});
  });
  return out;
}
/* فك ضغط ZIP داخل المتصفح لقراءة xlsx من غير مكتبات */
function inflate(bytes,format){
  var stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream(format));
  return new Response(stream).arrayBuffer().then(function(ab){ return new Uint8Array(ab); });
}
function unzip(buf){
  var view=new DataView(buf), bytes=new Uint8Array(buf);
  var eocd=-1;
  for(var i=buf.byteLength-22;i>=0;i--){
    if(view.getUint32(i,true)===0x06054b50){ eocd=i; break; }
  }
  if(eocd<0) return Promise.reject(new Error("zip"));
  var count=view.getUint16(eocd+10,true), cdOff=view.getUint32(eocd+16,true);
  var entries=[], pos=cdOff, dec=new TextDecoder();
  for(var e=0;e<count;e++){
    if(view.getUint32(pos,true)!==0x02014b50) break;
    var method=view.getUint16(pos+10,true);
    var compSize=view.getUint32(pos+20,true);
    var nameLen=view.getUint16(pos+28,true), extraLen=view.getUint16(pos+30,true), commentLen=view.getUint16(pos+32,true);
    var localOff=view.getUint32(pos+42,true);
    var name=dec.decode(bytes.subarray(pos+46,pos+46+nameLen));
    entries.push({name:name,method:method,compSize:compSize,localOff:localOff});
    pos+=46+nameLen+extraLen+commentLen;
  }
  var files={};
  var chain=Promise.resolve();
  entries.forEach(function(en){
    chain=chain.then(function(){
      var lnLen=view.getUint16(en.localOff+26,true), leLen=view.getUint16(en.localOff+28,true);
      var start=en.localOff+30+lnLen+leLen;
      var data=bytes.subarray(start,start+en.compSize);
      if(en.method===0){ files[en.name]=data; return; }
      return inflate(data,"deflate-raw").then(function(out){ files[en.name]=out; });
    });
  });
  return chain.then(function(){ return files; });
}
function colIndex(ref){
  var letters=ref.replace(/\d+/g,""), n=0;
  for(var i=0;i<letters.length;i++) n=n*26+(letters.charCodeAt(i)-64);
  return n-1;
}
function parseXlsx(buf){
  return unzip(buf).then(function(files){
    var dec=new TextDecoder(), shared=[];
    if(files["xl/sharedStrings.xml"]){
      var doc=new DOMParser().parseFromString(dec.decode(files["xl/sharedStrings.xml"]),"text/xml");
      var sis=doc.getElementsByTagName("si");
      for(var i=0;i<sis.length;i++){
        var ts=sis[i].getElementsByTagName("t"), txt="";
        for(var j=0;j<ts.length;j++) txt+=ts[j].textContent;
        shared.push(txt);
      }
    }
    var sheetNames=Object.keys(files).filter(function(n){ return /^xl\/worksheets\/sheet\d+\.xml$/.test(n); }).sort();
    if(!sheetNames.length) throw new Error("no sheet");
    var allRows=[];
    sheetNames.forEach(function(sn){
      var sdoc=new DOMParser().parseFromString(dec.decode(files[sn]),"text/xml");
      var rowEls=sdoc.getElementsByTagName("row");
      for(var r=0;r<rowEls.length;r++){
        var cells=[], cEls=rowEls[r].getElementsByTagName("c");
        for(var c=0;c<cEls.length;c++){
          var ref=cEls[c].getAttribute("r")||"", type=cEls[c].getAttribute("t")||"";
          var idx=ref?colIndex(ref):c, val=null;
          var vEl=cEls[c].getElementsByTagName("v")[0];
          var isEl=cEls[c].getElementsByTagName("is")[0];
          if(type==="s"&&vEl) val=shared[+vEl.textContent]||"";
          else if(type==="inlineStr"&&isEl){
            var ts2=isEl.getElementsByTagName("t"); val="";
            for(var k=0;k<ts2.length;k++) val+=ts2[k].textContent;
          }
          else if(vEl) val=isFinite(+vEl.textContent)?+vEl.textContent:vEl.textContent;
          cells[idx]=val;
        }
        for(var f=0;f<cells.length;f++) if(cells[f]===undefined) cells[f]=null;
        allRows.push(cells);
      }
    });
    return analyzeRows(allRows);
  });
}
/* استخراج نص PDF النصي (محاولة) — الممسوح ضوئياً لا يحتوي نصاً */
function parsePdf(buf){
  var bytes=new Uint8Array(buf);
  var latin=""; for(var i=0;i<bytes.length;i+=8192)
    latin+=String.fromCharCode.apply(null,bytes.subarray(i,i+8192));
  var streams=[], re=/stream\r?\n/g, m;
  while((m=re.exec(latin))){
    var start=m.index+m[0].length, end=latin.indexOf("endstream",start);
    if(end>start) streams.push(bytes.subarray(start,end));
  }
  var texts=[];
  var chain=Promise.resolve();
  streams.forEach(function(st){
    chain=chain.then(function(){
      return inflate(st,"deflate").catch(function(){ return st; }).then(function(out){
        var s=""; for(var i=0;i<out.length;i+=8192)
          s+=String.fromCharCode.apply(null,out.subarray(i,i+8192));
        if(s.indexOf("Tj")<0&&s.indexOf("TJ")<0) return;
        s=s.replace(/\)\s*Tj/g,")\n").replace(/T\*|Td|TD/g,"\n");
        var parts=s.match(/\((?:\\.|[^\\()])*\)/g)||[];
        parts.forEach(function(p){
          var t=p.slice(1,-1).replace(/\\([()\\])/g,"$1").replace(/\\n/g,"\n");
          if(t.trim()) texts.push(t);
        });
      });
    });
  });
  return chain.then(function(){
    var joined=texts.join("\n");
    var cands=namesFromText(joined);
    if(!cands.length) cands=namesFromText(texts.join(" "));
    return cands;
  });
}
var importCandidates=[];

var pendingCands=[];
function showImportPreview(cands,sourceLabel){
  pendingCands=cands;
  var h='<h2>'+esc(T("importPreviewTitle",{count:cands.length}))+'</h2>'+
    '<p class="hint">'+esc(sourceLabel)+'</p>';
  if(!cands.length){
    h+='<p class="hint">'+esc(T("importNoNames"))+'</p>';
  } else {
    cands.forEach(function(c,i){
      var dN=Object.keys(c.duty||{}).length, oN=Object.keys(c.ot||{}).length;
      h+='<div class="cand"><input type="checkbox" checked data-ci="'+i+'">'+
         '<input type="text" data-cn="'+i+'" value="'+esc(c.name)+'">'+
         (dN||oN?'<span class="det">'+dN+' '+esc(T("rowDuty"))+(oN?' · '+oN+' '+esc(T("rowOt")):'')+'</span>':'')+
         '</div>';
    });
  }
  h+='<div class="actions">'+(cands.length?'<button class="btn primary" data-act="import-confirm">'+esc(T("importSelectedBtn"))+'</button>':'')+
     '<button class="btn" data-act="close-modal">'+esc(T("cancelBtn"))+'</button></div>';
  openModal(h);
}

function handleScanFile(file){
  var name=file.name||"file", ext=name.split(".").pop().toLowerCase();
  if(/^(png|jpe?g|webp|gif|bmp|heic)$/i.test(ext) || (file.type && file.type.indexOf("image/")===0)){
    handleImage(file,name); return;
  }
  var r=new FileReader();
  if(ext==="xlsx"||ext==="xlsm"){
    r.onload=function(){
      parseXlsx(r.result).then(function(rows){ showImportPreview(analyzeRows(rows),name); })
        .catch(function(){ toast(T("importNoNames")); });
    };
    r.readAsArrayBuffer(file);
  } else if(ext==="pdf"){
    r.onload=function(){
      parsePdf(r.result).then(function(text){
        var cands=namesFromText(text);
        showImportPreview(cands,name);
      }).catch(function(){ toast(T("importNoNames")); });
    };
    r.readAsArrayBuffer(file);
  } else {
    r.onload=function(){
      var rows=parseDelimited(r.result);
      var cands=analyzeRows(rows);
      if(!cands.length) cands=namesFromText(r.result);
      showImportPreview(cands,name);
    };
    r.readAsText(file);
  }
}

function handleImage(file,name){
  var url=URL.createObjectURL(file);
  openModal('<h2>'+esc(T("scanModalTitle"))+'</h2>'+
    '<img src="'+url+'" alt="" style="max-width:100%;max-height:220px;border-radius:10px;border:1px solid var(--border);margin-bottom:8px">'+
    '<label for="pasteNames">'+esc(T("pasteNamesHeading"))+'</label>'+
    '<textarea id="pasteNames" placeholder="'+esc(T("bulkNamesPlaceholder"))+'"></textarea>'+
    '<div class="actions"><button class="btn primary" data-act="paste-import">'+esc(T("addBtn"))+'</button>'+
    '<button class="btn" data-act="close-modal">'+esc(T("cancelBtn"))+'</button></div>');
}

/* ---------- الأحداث ---------- */
document.addEventListener("click",function(ev){
  var td=ev.target.closest?ev.target.closest("[data-cell]"):null;
  if(td){ tapCell(td); return; }
  var el=ev.target.closest?ev.target.closest("[data-act]"):null;
  if(!el) return;
  var act=el.getAttribute("data-act"), id=el.getAttribute("data-id");
  var site=siteById(ui.siteId);

  if(act==="overlay"){ if(ev.target===el) closeModal(); }
  else if(act==="close-modal") closeModal();
  else if(act==="confirm-yes"){ closeModal(); if(confirmCb){ var cb=confirmCb; confirmCb=null; cb(); } }
  else if(act==="toggle-lang"){ closeModal(); if(I18N) I18N.toggleLang(); }
  else if(act==="theme") cycleTheme();
  else if(act==="menu") openMenu();
  else if(act==="home"){ ui.view="sites"; render(); }
  else if(act==="install" && deferredInstall){ deferredInstall.prompt(); deferredInstall=null; var ib=document.getElementById("installBtn"); if(ib) ib.hidden=true; closeModal(); }
  else if(act==="download-self") downloadSelf();
  else if(act==="backup") backupJSON();
  else if(act==="restore") document.getElementById("restoreFile").click();
  else if(act==="filter"){ ui.filter=el.getAttribute("data-val"); render(); }
  else if(act==="clear-search"){ ui.search=""; ui.filter="all"; render(); }
  else if(act==="add-site") addSiteModal();
  else if(act==="add-site-save"){
    var name=document.getElementById("nsName").value.trim();
    if(!name){ toast(T("toastSiteNameRequired")); return; }
    var zEl=document.getElementById("nsZone");
    var zone=zEl ? zEl.value.trim() : "";
    var s={id:uid(),name:name,zone:zone,type:document.getElementById("nsType").value,workers:[],data:{},notes:{}};
    state.sites.push(s); save("create-site", s); closeModal();
    ui.siteId=s.id; ui.view="sheet"; render();
    toast(T("toastAddedSite"));
  }
  else if(act==="demo") addDemo();
  else if(act==="open-site"){ ui.siteId=id; ui.view="sheet"; render(); }
  else if(act==="back"){ ui.view="sites"; render(); }
  else if(act==="rename-site"){
    var rs=siteById(id); if(!rs) return;
    openModal('<h2>'+esc(T("editSiteHeading"))+'</h2>'+
      '<label for="rnName">'+esc(T("siteNameLabel"))+'</label>'+
      '<input type="text" id="rnName" value="'+esc(rs.name)+'">'+
      '<label for="rnZone">'+esc(T("siteZoneLabel"))+'</label>'+
      '<input type="text" id="rnZone" value="'+esc(rs.zone||"")+'" placeholder="'+esc(T("siteZonePlaceholder"))+'">'+
      '<div class="actions"><button class="btn primary" data-act="rename-save" data-id="'+id+'">'+esc(T("saveBtn"))+'</button>'+
      '<button class="btn" data-act="close-modal">'+esc(T("cancelBtn"))+'</button></div>');
  }
  else if(act==="rename-save"){
    var rn=document.getElementById("rnName").value.trim();
    if(!rn){ toast(T("toastSiteNameRequired")); return; }
    var rs2=siteById(id); if(!rs2) return;
    rs2.name=rn;
    var rz=document.getElementById("rnZone");
    rs2.zone = rz ? rz.value.trim() : "";
    save("update-site", rs2); closeModal(); render();
    toast(T("toastUpdatedSite"));
  }
  else if(act==="delete-site"){
    var ds=siteById(id); if(!ds) return;
    confirmBox(T("confirmDeleteSiteTitle"), T("confirmDeleteSiteBody",{site:ds.name}), T("deleteBtn"), function(){
      state.sites=state.sites.filter(function(x){ return x.id!==id; });
      save("delete-site", ds); ui.view="sites"; render(); toast(T("toastDeletedSite"));
    });
  }
  else if(act==="month-prev"){ ui.month=shiftMonth(ui.month,-1); if(onMonthChangeHook) onMonthChangeHook(ui.month); renderSheet(); }
  else if(act==="month-next"){ ui.month=shiftMonth(ui.month,1); if(onMonthChangeHook) onMonthChangeHook(ui.month); renderSheet(); }
  else if(act==="fill-duty"){
    if(!site || !site.workers.length){ toast(T("noNamesYet")); return; }
    fillMonth("d",site.type==="guards"?12:8);
    toast(T("toastFilledMonth"));
  }
  else if(act==="fill-ot4"){
    if(!site || !site.workers.length){ toast(T("noNamesYet")); return; }
    confirmBox(T("fillOt4All"), T("fillOt4Full"), T("saveBtn"), function(){
      fillMonth("o",4); toast(T("toastFilledMonth"));
    });
  }
  else if(act==="clear-month"){
    if(!site) return;
    confirmBox(T("confirmClearMonthTitle"), T("confirmClearMonthBody",{month:monthLabel(ui.month),site:site.name}), T("confirmClearMonthOk"), function(){
      if(site.data) delete site.data[ui.month];
      if(site.notes) delete site.notes[ui.month];
      save("month", { site: site, month: ui.month }); renderSheet(); toast(T("toastClearedMonth"));
    });
  }
  else if(act==="fill-worker"){
    if(!site) return;
    fillMonth("d",site.type==="guards"?12:8,id);
    toast(T("toastFilledMonth"));
  }
  else if(act==="add-worker") addWorkerModal();
  else if(act==="add-worker-save"){
    var wn=document.getElementById("nwName").value.trim();
    if(!wn){ toast(T("toastNameRequired")); return; }
    var res=addWorkers([{name:wn}]);
    closeModal(); renderSheet();
    toast(res.added ? T("toastAddedWorkers",{added:res.added}) : T("toastNoNewWorkers"));
  }
  else if(act==="bulk-save"){
    var text=document.getElementById("bulkNames").value;
    var list=namesFromText(text);
    if(!list.length){ toast(T("toastNameRequired")); return; }
    var r2=addWorkers(list);
    closeModal(); renderSheet();
    toast(r2.skipped ? T("toastAddedWorkersSkipped",{added:r2.added,skipped:r2.skipped}) : T("toastAddedWorkers",{added:r2.added}));
  }
  else if(act==="edit-worker"){
    if(!site) return;
    var ew=site.workers.filter(function(w){return w.id===id;})[0];
    if(!ew) return;
    openModal('<h2>'+esc(T("editWorkerModalTitle"))+'</h2>'+
      '<label for="ewName">'+esc(T("nameLabel"))+'</label>'+
      '<input type="text" id="ewName" value="'+esc(ew.name)+'">'+
      '<div class="actions"><button class="btn primary" data-act="edit-worker-save" data-id="'+id+'">'+esc(T("saveBtn"))+'</button>'+
      '<button class="btn" data-act="close-modal">'+esc(T("cancelBtn"))+'</button></div>');
  }
  else if(act==="edit-worker-save"){
    var en=document.getElementById("ewName").value.trim();
    if(!en){ toast(T("toastNameRequired")); return; }
    var w2=site.workers.filter(function(w){return w.id===id;})[0];
    if(!w2) return;
    w2.name=en; delete w2.role;
    save("workers", { site: site, month: ui.month }); closeModal(); renderSheet();
    toast(T("toastUpdatedWorker"));
  }
  else if(act==="delete-worker"){
    if(!site) return;
    var dw=site.workers.filter(function(w){return w.id===id;})[0];
    if(!dw) return;
    confirmBox(T("confirmDeleteWorkerTitle"), T("confirmDeleteWorkerBody",{name:dw.name}), T("deleteBtn"), function(){
      site.workers=site.workers.filter(function(w){ return w.id!==id; });
      if(site.data) Object.keys(site.data).forEach(function(mk){ delete site.data[mk][id]; });
      save("workers", { site: site, month: ui.month }); renderSheet(); toast(T("toastDeletedWorker"));
    });
  }
  else if(act==="scan") document.getElementById("scanFile").click();
  else if(act==="paste-import"){
    var txt=document.getElementById("pasteNames").value;
    var cands=namesFromText(txt);
    if(!cands.length){ toast(T("toastNameRequired")); return; }
    showImportPreview(cands, T("pasteNamesHeading"));
  }
  else if(act==="import-confirm"){
    var chosen=[];
    document.querySelectorAll("#modalRoot input[data-ci]").forEach(function(cb){
      if(!cb.checked) return;
      var i=+cb.getAttribute("data-ci");
      var nm=document.querySelector('#modalRoot input[data-cn="'+i+'"]').value.trim();
      if(!nm) return;
      var c=pendingCands[i]||{};
      chosen.push({name:nm,duty:c.duty,ot:c.ot});
    });
    var r3=addWorkers(chosen);
    closeModal(); renderSheet();
    toast(r3.skipped ? T("toastAddedWorkersSkipped",{added:r3.added,skipped:r3.skipped}) : T("toastAddedWorkers",{added:r3.added}));
  }
  else if(act==="export-xlsx") exportXlsx();
  else if(act==="export-csv") exportCSV();
  else if(act==="export-summary") exportSummaryCSV();
  else if(act==="print-view") printView();
  else if(act==="exit-print"){ document.body.classList.remove("printing"); renderSheet(); }
});

document.getElementById("scanFile").addEventListener("change",function(){
  if(this.files&&this.files[0]) handleScanFile(this.files[0]);
  this.value="";
});
document.getElementById("restoreFile").addEventListener("change",function(){
  var f=this.files&&this.files[0]; this.value="";
  if(!f) return;
  f.text().then(function(text){
    var data=JSON.parse(text);
    if(!data||!Array.isArray(data.sites)) throw new Error("bad");
    confirmBox(T("confirmRestoreTitle"), T("confirmRestoreBody",{count:data.sites.length}), T("confirmRestoreOk"), function(){
      state=data; save(); ui.view="sites"; render(); toast(T("toastBackupRestored"));
    });
  }).catch(function(){ toast(T("toastBackupInvalid")); });
});
document.addEventListener("keydown",function(ev){
  if(ev.key==="Escape"){ closeModal(); return; }
  if((ev.key==="Enter"||ev.key===" ") && ev.target && ev.target.hasAttribute && ev.target.hasAttribute("data-cell")){
    ev.preventDefault(); tapCell(ev.target);
  }
});

window.addEventListener("beforeinstallprompt", function(e){
  e.preventDefault(); deferredInstall=e;
  var ib=document.getElementById("installBtn"); if(ib) ib.hidden=false;
});

/* ---------- OCR و Service Worker ---------- */
/* ---------- قراءة الصور (OCR) بـ Tesseract.js — تُحمَّل عند الطلب فقط وتُخزَّن أوفلاين ---------- */
var ocrWorkerPromise=null, ocrProgressCb=null;
function loadScriptOnce(src){
  return new Promise(function(res,rej){
    if(window.Tesseract){ res(); return; }
    var s=document.createElement("script"); s.src=src; s.async=true;
    s.onload=function(){ res(); }; s.onerror=function(){ rej(new Error("load "+src)); };
    document.head.appendChild(s);
  });
}
function getOcrWorker(){
  if(ocrWorkerPromise) return ocrWorkerPromise;
  var base=new URL("./assets/vendor/tesseract/", location.href).href;
  ocrWorkerPromise=loadScriptOnce(base+"tesseract.min.js").then(function(){
    return window.Tesseract.createWorker("ara+eng", 1, {
      workerPath: base+"worker.min.js",
      corePath: base,
      langPath: base+"lang",
      gzip: true,
      logger: function(m){ if(ocrProgressCb) ocrProgressCb(m); }
    });
  }).catch(function(e){ ocrWorkerPromise=null; throw e; });
  return ocrWorkerPromise;
}
var OCR_STATUS={ "loading tesseract core":"تحميل محرّك القراءة", "initializing tesseract":"تجهيز المحرّك",
  "loading language traineddata":"تحميل بيانات اللغة (أول مرة فقط)", "initializing api":"تجهيز اللغة", "recognizing text":"قراءة النص من الصورة" };
function ocrModal(url){
  openModal('<h2>قراءة صورة الكشف</h2>'+
    '<img src="'+url+'" alt="صورة الكشف المرفوعة" style="max-width:100%;max-height:220px;object-fit:contain;border-radius:10px;border:1px solid var(--border);display:block;margin:0 auto">'+
    '<p class="hint" id="ocrStatus" role="status" style="margin-top:10px">جاري تجهيز قراءة الصورة… أول مرة ممكن تاخد شوية وقت.</p>'+
    '<div class="ocr-prog" aria-hidden="true"><i id="ocrBar"></i></div>'+
    '<p class="hint">القراءة تتم داخل جهازك — الصورة ما بتطلع برّا. بعدها حتراجع الأسماء قبل الاستيراد.</p>');
}
function setOcrProgress(m){
  var st=document.getElementById("ocrStatus"), bar=document.getElementById("ocrBar");
  if(st) st.textContent=(OCR_STATUS[m.status]||"جاري العمل")+" — "+Math.round((m.progress||0)*100)+"٪";
  if(bar) bar.style.width=Math.round((m.progress||0)*100)+"%";
}
var ROLE_WORDS=["عامل","عاملة","مشرف","مشرفة","سائق","حارس","مهندس","فني","نجار","حداد","كهربائي","سباك","طباخ","مراقب","امين","أمين","محاسب","مساعد","رئيس","worker","supervisor","driver","guard","engineer","technician","helper","foreman","mason","carpenter","electrician","plumber","cleaner","labour","labor","operator","security"];
var OCR_SKIP=["attendance","sheet","timesheet","كشف","حضور","موقع","site","month","الشهر","total","المجموع","signature","التوقيع","الاسم","الأسماء","الاسماء","المسمى","name","designation"];
function candidatesFromOcr(text){
  var out=[], seen={};
  String(text||"").split(/\r?\n/).forEach(function(line){
    line=line.replace(/[|\[\]{}()_=~*#<>]/g," ").replace(/\s+/g," ").trim();
    if(!line) return;
    var low=line.toLowerCase();
    for(var s=0;s<OCR_SKIP.length;s++) if(low.indexOf(OCR_SKIP[s])>=0) return;
    /* شيل الترقيم في أول السطر والأرقام (أيام/ساعات) في آخره */
    line=line.replace(/^[\s\d٠-٩.\-\):,]+/,"");
    var toks=line.split(" ").filter(Boolean);
    while(toks.length && /^[\d٠-٩.,:\-]+$/.test(toks[toks.length-1])) toks.pop();
    while(toks.length && /^[\d٠-٩.,:\-]+$/.test(toks[0])) toks.shift();
    /* كلمات فيها حروف وأرقام ملزوقة غالباً ضوضاء */
    toks=toks.filter(function(t){ return !/\d/.test(t) || !/[A-Za-z\u0600-\u06FF]/.test(t); });
    var role="";
    if(toks.length>=2 && ROLE_WORDS.indexOf(toks[toks.length-1].toLowerCase())>=0) role=toks.pop();
    var name=toks.join(" ").replace(/^[,،.\-]+|[,،.\-]+$/g,"").trim();
    if(!looksLikeName(name) || name.replace(/[^A-Za-z\u0600-\u06FF]/g,"").length<3) return;
    if(isHeaderText(name)) return;
    var k=name.toLowerCase(); if(seen[k]) return; seen[k]=1;
    out.push({name:name,role:role,duty:{},ot:{},days:{}});
  });
  return out;
}
handleImage = function(file,name){
  var url=URL.createObjectURL(file);
  function manual(note){
    openModal('<h2>صورة الكشف</h2><p class="hint">'+esc(note)+'</p>'+
      '<img src="'+url+'" alt="صورة الكشف المرفوعة" style="max-width:100%;border-radius:10px;border:1px solid var(--border)">'+
      '<label for="pasteNames">اكتب أو الصق الأسماء — اسم في كل سطر</label>'+
      '<textarea id="pasteNames" placeholder="اسم في كل سطر"></textarea>'+
      '<div class="actions"><button class="btn primary" data-act="paste-import">قراءة الأسماء</button>'+
      '<button class="btn" data-act="close-modal">إلغاء</button></div>');
  }
  ocrModal(url);
  ocrProgressCb=setOcrProgress;
  getOcrWorker().then(function(worker){
    return worker.recognize(file);
  }).then(function(res){
    ocrProgressCb=null;
    var text=(res&&res.data&&res.data.text)||"";
    var cands=candidatesFromOcr(text);
    if(cands.length){
      showImportPreview(cands,name);
      toast("اقرأنا الصورة — راجع الأسماء وعدّل أي خطأ قبل الاستيراد");
    } else {
      manual("ما لقينا أسماء واضحة في الصورة. القراءة الآلية للصور تقريبية، فاكتب الأسماء من الصورة هنا:");
    }
  }).catch(function(){
    ocrProgressCb=null;
    /* احتياطي: كاشف النص المدمج في بعض المتصفحات، وإلا إدخال يدوي */
    if("TextDetector" in window){
      createImageBitmap(file).then(function(bmp){ return new window.TextDetector().detect(bmp); }).then(function(blocks){
        var cands=namesFromText(blocks.map(function(b){ return b.rawValue; }).join("\n"));
        if(cands.length) showImportPreview(cands,name);
        else manual("ما قدرنا نقرأ نص واضح من الصورة. اكتب الأسماء من الصورة هنا:");
      }).catch(function(){ manual("تعذّرت قراءة الصورة تلقائياً. اكتب الأسماء من الصورة هنا، أو ارفع ملف Excel/CSV:"); });
    } else {
      manual("تعذّرت قراءة الصورة تلقائياً (محرّك القراءة ما اتحمّل). اكتب الأسماء من الصورة هنا، أو ارفع ملف Excel/CSV/PDF نصي:");
    }
  });
};

window.addEventListener("appinstalled",function(){ deferredInstall=null; var b=document.getElementById("installBtn"); if(b) b.hidden=true; });
function updateOnline(){ document.body.classList.toggle("is-offline", !navigator.onLine); }
window.addEventListener("online",updateOnline); window.addEventListener("offline",updateOnline); updateOnline();
window.addEventListener("scroll",function(){
  var bar=document.getElementById("appbar"); if(bar) bar.classList.toggle("scrolled", window.scrollY>4);
},{passive:true});
if(window.matchMedia) matchMedia("(prefers-color-scheme: dark)").addEventListener("change",function(){ applyTheme(themePref()); });

/* ---------- Service Worker (أوفلاين) ---------- */
if("serviceWorker" in navigator && location.protocol.indexOf("http")===0){
  window.addEventListener("load",function(){
    navigator.serviceWorker.register("./sw.js?v=3.1.0",{scope:"./",updateViaCache:"none"}).then(function(reg){
      try{ reg.update(); }catch(e){}
      var refreshing=false;
      navigator.serviceWorker.addEventListener("controllerchange",function(){
        if(refreshing) return; refreshing=true; location.reload();
      });
      reg.addEventListener("updatefound",function(){
        var nw=reg.installing; if(!nw) return;
        nw.addEventListener("statechange",function(){
          if(nw.state==="installed" && navigator.serviceWorker.controller) showUpdateBar(nw);
        });
      });
    }).catch(function(){});
  });
}
function showUpdateBar(worker){
  if(document.getElementById("updateBar")) return;
  var d=document.createElement("div"); d.className="update-bar"; d.id="updateBar"; d.setAttribute("role","status");
  d.innerHTML='<span>'+esc(T("toastUpdateAvailable"))+'</span><button class="btn small primary" id="updateNow">'+esc(T("toastUpdateNow"))+'</button>';
  document.body.appendChild(d);
  document.getElementById("updateNow").addEventListener("click",function(){ worker.postMessage({type:"SKIP_WAITING"}); });
  navigator.serviceWorker.addEventListener("controllerchange",function(){ location.reload(); });
}

if(!window.KushufatFB) render();
