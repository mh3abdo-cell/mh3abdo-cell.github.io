"use strict";
/* كشوفات المواقع — نسخة ملف واحد تعمل أوفلاين. البيانات تُحفظ في متصفح الجهاز (localStorage). */
var LS_KEY = "kshwft-offline-v1";
var MONTHS_AR = ["يناير","فبراير","مارس","أبريل","مايو","يونيو","يوليو","أغسطس","سبتمبر","أكتوبر","نوفمبر","ديسمبر"];
var DOW_AR = ["أحد","اثنين","ثلاثاء","أربعاء","خميس","جمعة","سبت"];

function uid(){ return Date.now().toString(36) + Math.random().toString(36).slice(2,8); }
function esc(s){ return String(s==null?"":s).replace(/[&<>"']/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c];}); }
function pad2(n){ return (n<10?"0":"")+n; }
function monthKeyOf(d){ return d.getFullYear()+"-"+pad2(d.getMonth()+1); }
function daysInMonth(mk){ var p=mk.split("-"); return new Date(+p[0],+p[1],0).getDate(); }
function monthLabel(mk){ var p=mk.split("-"); return MONTHS_AR[+p[1]-1]+" "+p[0]; }
function shiftMonth(mk,delta){ var p=mk.split("-"); var d=new Date(+p[0],+p[1]-1+delta,1); return monthKeyOf(d); }
function fmtNum(n){ return (Math.round(n*100)/100).toString().replace(/\.0+$/,"").replace(/(\.\d)0$/,"$1"); }

var state = load() || { sites: [] };
var ui = { view:"sites", siteId:null, month:monthKeyOf(new Date()), search:"", filter:"all" };

function load(){
  try{ var raw = localStorage.getItem(LS_KEY); if(!raw) return null; var s = JSON.parse(raw);
    if(s && Array.isArray(s.sites)) return s; }catch(e){}
  return null;
}
var onSaveHook = null;
var onMonthChangeHook = null;
function save(kind, payload){
  if(onSaveHook){
    var handled = onSaveHook(kind, payload);
    if(handled) return;
  }
  try{ localStorage.setItem(LS_KEY, JSON.stringify(state)); }
  catch(e){ toast("تعذّر الحفظ في المتصفح — نزّل نسخة احتياطية"); }
}
function siteById(id){ for(var i=0;i<state.sites.length;i++) if(state.sites[i].id===id) return state.sites[i]; return null; }
function monthData(site,mk,create){
  if(!site.data) site.data = {};
  if(!site.data[mk] && create) site.data[mk] = {};
  return site.data[mk] || {};
}
function workerData(site,mk,wid,create){
  var md = monthData(site,mk,create);
  if(!md[wid] && create) md[wid] = { d:{}, o:{} };
  return md[wid] || { d:{}, o:{} };
}
/* حسابات الكشف:
   عمال: أيام الدوتي = عدد خانات الدوتي. أيام الأوفرتايم = ((عدد أوفرتايم>=7)*12 + عدد الأوفرتايم*4)/8
   حراس: إجمالي أيام الشغل = عدد خانات 12. */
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
  var t=document.getElementById("toast"); t.querySelector("span").textContent=msg; t.hidden=false;
  clearTimeout(toastTimer); toastTimer=setTimeout(function(){ t.hidden=true; },3400);
}
/* ---------- نوافذ منبثقة ---------- */
function openModal(html){
  document.getElementById("modalRoot").innerHTML =
    '<div class="overlay" data-act="overlay"><div class="modal" role="dialog" aria-modal="true">'+html+'</div></div>';
  var f = document.querySelector(".modal input[type=text], .modal textarea, .modal select");
  if(f) setTimeout(function(){ f.focus(); },60);
}
function closeModal(){ document.getElementById("modalRoot").innerHTML=""; }
var confirmCb=null;
function confirmBox(title,body,okLabel,cb){
  confirmCb=cb;
  openModal('<h2>'+esc(title)+'</h2><p class="hint">'+esc(body)+'</p>'+
    '<div class="actions"><button class="btn danger" data-act="confirm-yes">'+esc(okLabel)+'</button>'+
    '<button class="btn" data-act="close-modal">إلغاء</button></div>');
}

/* ---------- تنزيل ملفات ---------- */
function downloadBlob(blob,filename){
  var a=document.createElement("a");
  a.href=URL.createObjectURL(blob); a.download=filename;
  document.body.appendChild(a); a.click();
  setTimeout(function(){ URL.revokeObjectURL(a.href); a.remove(); },800);
}
function downloadSelf(){
  if(location.protocol.indexOf("http")===0 && window.fetch){
    Promise.all([
      fetch("./index.html").then(function(r){ if(!r.ok) throw new Error("x"); return r.text(); }),
      fetch("./assets/css/app.css").then(function(r){ return r.text(); }),
      fetch("./assets/js/app.js").then(function(r){ return r.text(); }),
      fetch("./icons/icon.svg").then(function(r){ return r.blob(); }).then(blobToDataURL).catch(function(){ return ""; })
    ]).then(function(p){
      var html=p[0];
      html=html.replace(/<link rel="stylesheet" href=".\/assets\/css\/app.css" \/?>/, function(){ return "<style>\n"+p[1].replace(/url\("\.\.\/fonts\/[^)]*\)/g,"local(\'Cairo\')")+"\n</style>"; });
      html=html.replace(/<script src=".\/assets\/js\/app.js"><\/script>/, function(){ return "<script>\n"+p[2].replace(/<\/script/g,"<\\/script")+"\n<\/script>"; });
      html=html.replace(/\s*<link rel="(manifest|preload)"[^>]*>/g,"");
      html=html.replace(/<link rel="(icon|apple-touch-icon)"[^>]*>/g, function(){ return p[3] ? '<link rel="icon" href="'+p[3]+'" />' : ""; });
      if(p[3]) html=html.replace(/<img src=".\/icons\/icon.svg"/, '<img src="'+p[3]+'"');
      html=html.replace("<title>كشوفات المواقع</title>","<title>كشوفات المواقع — نسخة ملف واحد</title>");
      downloadBlob(new Blob(["<!doctype html>\n"+html.replace(/^<!doctype html>\s*/i,"")],{type:"text/html;charset=utf-8"}),"كشوفات-المواقع.html");
      toast("نزلت نسخة ملف واحد — تفتح من جهازك وتشتغل من غير نت");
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
  downloadBlob(new Blob([html],{type:"text/html;charset=utf-8"}),"كشوفات-المواقع.html");
  toast("نزل الملف — افتحه من جهازك ويشتغل من غير نت");
}
function backupJSON(){
  downloadBlob(new Blob([JSON.stringify(state,null,1)],{type:"application/json"}),
    "كشوفات-المواقع-نسخة-احتياطية-"+monthKeyOf(new Date())+".json");
  toast("نزلت النسخة الاحتياطية");
}

/* ---------- عرض المواقع ---------- */
function render(){
  document.body.classList.remove("printing");
  if(ui.view==="sheet" && siteById(ui.siteId)) renderSheet();
  else { ui.view="sites"; renderSites(); }
  window.scrollTo(0,0);
}
function renderSites(){
  var mk=ui.month;
  var totalWorkers=0,totalGuards=0;
  state.sites.forEach(function(s){ if(s.type==="guards") totalGuards+=s.workers.length; else totalWorkers+=s.workers.length; });
  var q=ui.search.trim().toLowerCase();
  var list=state.sites.filter(function(s){
    if(ui.filter!=="all" && s.type!==ui.filter) return false;
    if(q && s.name.toLowerCase().indexOf(q)<0) return false;
    return true;
  }).sort(function(a,b){ return a.name.localeCompare(b.name,"ar"); });

  var h='';
  h+='<header class="top"><div><h1>كشوفات المواقع</h1>'+
     '<p class="sub">نسخة ملف واحد تشتغل أوفلاين — البيانات محفوظة في هذا الجهاز</p></div>'+
     '<div class="toolbar">'+
       '<button class="btn primary" data-act="download-self">⬇ تحميل هذا الملف</button>'+
       '<button class="btn" data-act="backup">نسخة احتياطية</button>'+
       '<button class="btn" data-act="restore">استعادة</button>'+
     '</div></header>';

  h+='<div class="stats">'+
     '<div class="stat"><b>'+state.sites.length+'</b><span>موقع</span></div>'+
     '<div class="stat"><b>'+totalWorkers+'</b><span>عامل (دوتي + أوفرتايم)</span></div>'+
     '<div class="stat"><b>'+totalGuards+'</b><span>حارس أمن 12 ساعة</span></div>'+
     '<div class="stat"><b>'+esc(monthLabel(mk))+'</b><span>شهر المتابعة</span></div></div>';

  h+='<div class="rowflex" style="margin-top:14px">'+
     '<input type="search" id="siteSearch" class="grow" placeholder="ابحث عن موقع…" value="'+esc(ui.search)+'" aria-label="بحث عن موقع">'+
     '<div class="chips" role="group" aria-label="نوع الكشف">'+
       chip("all","الكل")+chip("workers","عمال")+chip("guards","حراس")+
     '</div>'+
     '<button class="btn primary" data-act="add-site">+ موقع جديد</button></div>';

  if(!state.sites.length){
    h+='<div class="card empty"><h2>لسه ما في مواقع</h2>'+
       '<p>أضف أول موقع واختر نوع كشفه: عمال بدوتي وأوفرتايم، أو حراس أمن 12 ساعة.<br>'+
       'تقدر تضيف الأسماء بالجملة أو تمسحها من ملف Excel / CSV / PDF.</p>'+
       '<div class="rowflex" style="justify-content:center;margin-top:14px">'+
       '<button class="btn primary" data-act="add-site">+ إضافة موقع</button>'+
       '<button class="btn" data-act="demo">تجربة بموقع مثال</button></div></div>';
  } else if(!list.length){
    h+='<div class="card empty"><h2>لا نتائج</h2><p>ما في موقع يطابق البحث أو الفلتر.</p></div>';
  } else {
    h+='<div class="sites">';
    list.forEach(function(s){
      var pct=completion(s,mk);
      h+='<article class="site"><div class="rowflex"><h3 class="grow">'+esc(s.name)+'</h3>'+
         '<span class="badge '+s.type+'">'+(s.type==="guards"?"حراس 12 ساعة":"عمال دوتي + أوفرتايم")+'</span></div>'+
         '<div class="meta">'+s.workers.length+' '+(s.type==="guards"?"حارس":"عامل")+' · إدخال '+esc(monthLabel(mk))+': '+pct+'٪</div>'+
         '<div class="bar" aria-hidden="true"><i style="width:'+pct+'%"></i></div>'+
         '<div class="rowflex"><button class="btn primary grow" data-act="open-site" data-id="'+s.id+'">فتح الكشف</button>'+
         '<button class="btn" data-act="rename-site" data-id="'+s.id+'" aria-label="تعديل الاسم">✎</button>'+
         '<button class="btn danger" data-act="delete-site" data-id="'+s.id+'" aria-label="حذف الموقع">حذف</button></div></article>';
    });
    h+='</div>';
  }

  h+='<details class="card"><summary>طريقة الحساب</summary>'+
     '<div class="formula" style="margin-top:10px">'+
     '<b>كشف العمال:</b> أيام الدوتي = عدد خانات الدوتي (8).<br>'+
     'أيام الأوفرتايم = <code>((COUNTIFS(الأوفرتايم,"&gt;=7")*12)+(COUNT(الأوفرتايم)*4))/8</code><br>'+
     'يوم أوفرتايم 4 = نصف يوم، ويوم 16 (شغل 24 ساعة) = يومان.<br>'+
     '<b>كشف الحراس:</b> التوتال = عدد أيام الشغل (12 ساعة)، مع عدد الحراس في كل يوم أسفل الكشف.</div>'+
     '<p class="hint">البيانات تُحفظ تلقائياً في متصفح هذا الجهاز. لو غيّرت الجهاز أو مسحت بيانات المتصفح، استعدها من «نسخة احتياطية».</p></details>';

  document.getElementById("app").innerHTML=h;
  var si=document.getElementById("siteSearch");
  if(si) si.addEventListener("input",function(){
    ui.search=si.value; var pos=si.selectionStart; renderSites();
    var n=document.getElementById("siteSearch"); n.focus(); try{n.setSelectionRange(pos,pos);}catch(e){}
  });
}
function chip(val,label){
  return '<button class="chip" data-act="filter" data-val="'+val+'" aria-pressed="'+(ui.filter===val)+'">'+label+'</button>';
}
function addSiteModal(){
  openModal('<h2>موقع جديد</h2>'+
    '<label for="nsName">اسم الموقع</label><input type="text" id="nsName" placeholder="مثال: بنسون">'+
    '<label for="nsType">نوع الكشف</label><select id="nsType">'+
    '<option value="workers">عمال — دوتي 8 + أوفرتايم 4 / 16</option>'+
    '<option value="guards">حراس أمن — دوام 12 ساعة</option></select>'+
    '<div class="actions"><button class="btn primary" data-act="add-site-save">إضافة الموقع</button>'+
    '<button class="btn" data-act="close-modal">إلغاء</button></div>');
}
function addDemo(){
  var mk=ui.month, dim=daysInMonth(mk);
  var s={id:uid(),name:"موقع مثال — للتجربة (احذفه متى شئت)",type:"workers",workers:[],data:{}};
  ["عامل مثال ١","عامل مثال ٢","عامل مثال ٣"].forEach(function(n,i){
    var w={id:uid(),name:n,role:"عامل"}; s.workers.push(w);
    var wd={d:{},o:{}};
    for(var d=1;d<=Math.min(dim,26);d++){ if(d%7!==6) wd.d[d]=8; }
    wd.o[3]=4; wd.o[10]=4; if(i===0) wd.o[17]=16;
    if(!s.data[mk]) s.data[mk]={};
    s.data[mk][w.id]=wd;
  });
  state.sites.push(s); save("create-site", s);
  ui.siteId=s.id; ui.view="sheet"; render();
  toast("ده موقع مثال للتجربة — عدّل أو احذفه براحتك");
}
/* ---------- عرض الكشف الشهري ---------- */
function renderSheet(){
  var site=siteById(ui.siteId), mk=ui.month, dim=daysInMonth(mk);
  var p=mk.split("-"), year=+p[0], mon=+p[1]-1;
  var isGuards = site.type==="guards";
  var pct=completion(site,mk);

  var h='';
  h+='<header class="top"><div>'+
     '<button class="btn small" data-act="back">→ كل المواقع</button>'+
     '<h1 style="margin-top:8px">'+esc(site.name)+'</h1>'+
     '<p class="sub"><span class="badge '+site.type+'">'+(isGuards?"حراس أمن 12 ساعة":"عمال دوتي + أوفرتايم")+'</span> '+
     site.workers.length+' '+(isGuards?"حارس":"عامل")+' · إدخال الشهر '+pct+'٪</p></div>'+
     '<div class="toolbar">'+
       '<button class="btn" data-act="scan">مسح Excel / PDF / صورة</button>'+
       '<button class="btn" data-act="export-csv">تصدير CSV</button>'+
       '<button class="btn" data-act="print-view">عرض الطباعة</button>'+
       '<button class="btn primary" data-act="add-worker">+ '+(isGuards?"حارس":"عامل")+'</button>'+
     '</div></header>';

  h+='<div class="rowflex" style="margin:10px 0">'+
     '<div class="monthnav"><button class="btn" data-act="month-prev" aria-label="الشهر السابق">‹ السابق</button>'+
     '<span class="mname">'+esc(monthLabel(mk))+'</span>'+
     '<button class="btn" data-act="month-next" aria-label="الشهر التالي">التالي ›</button>'+
     '<input type="month" id="monthPick" value="'+mk+'" aria-label="اختر الشهر"></div>'+
     '<span class="grow"></span>'+
     '<button class="btn small" data-act="fill-duty">تعبئة الشهر '+(isGuards?"(12 للكل)":"(دوتي للكل)")+'</button>'+
     (isGuards?"":'<button class="btn small" data-act="fill-ot4">أوفرتايم 4 للكل</button>')+
     '<button class="btn small danger" data-act="clear-month">مسح الشهر</button></div>';

  h+='<div class="legend">'+(isGuards
      ? '<span><i class="sw" style="background:var(--green-bg)"></i>12 = يوم شغل — اضغط الخانة للتبديل</span>'
      : '<span><i class="sw" style="background:var(--green-bg)"></i>8 دوتي</span>'+
        '<span><i class="sw" style="background:var(--ot-bg)"></i>4 أوفرتايم = نصف يوم</span>'+
        '<span><i class="sw" style="background:var(--amber)"></i>16 = شغل 24 ساعة = يومان</span>'+
        '<span>اضغط خانة الأوفرتايم للتبديل: فارغ ← 4 ← 16 ← فارغ</span>')+
     '</div>';

  if(!site.workers.length){
    h+='<div class="card empty"><h2>ما في أسماء في هذا الموقع بعد</h2>'+
       '<p>أضف الأسماء واحداً واحداً أو بالجملة، أو امسحها من ملف Excel / CSV / PDF / صورة الكشف.</p>'+
       '<div class="rowflex" style="justify-content:center;margin-top:14px">'+
       '<button class="btn primary" data-act="add-worker">+ إضافة أسماء</button>'+
       '<button class="btn" data-act="scan">مسح ملف</button></div></div>';
    document.getElementById("app").innerHTML=h;
    bindMonthPick(); return;
  }

  h+='<div class="sheet-scroll"><table class="sheet" id="sheetTable"><thead><tr>'+
     '<th class="sticky-name">الاسم</th>';
  for(var d=1;d<=dim;d++){
    var dow=new Date(year,mon,d).getDay();
    h+='<th class="'+(dow===5?"fri":"")+'">'+d+'<span class="dow">'+DOW_AR[dow]+'</span></th>';
  }
  h+='<th class="sticky-total">التوتال</th></tr></thead><tbody>';

  var headcount=[]; for(var i=0;i<=dim;i++) headcount[i]=0;
  var sumDuty=0,sumOt=0,sumWorked=0;

  site.workers.forEach(function(w,wi){
    var wd=workerData(site,mk,w.id,false), t=totals(site,wd);
    sumDuty+=t.duty; sumOt+=t.otDays; sumWorked+=t.worked;
    for(var d2=1;d2<=dim;d2++) if(wd.d[d2]) headcount[d2]++;

    var nameCell='<td class="sticky-name" rowspan="'+(isGuards?1:2)+'">'+
      '<div class="wname">'+(wi+1)+'. '+esc(w.name)+'</div>'+
      (w.role?'<div class="wrole">'+esc(w.role)+'</div>':"")+
      '<div class="rowflex" style="gap:4px;margin-top:4px">'+
      '<button class="btn small" data-act="fill-worker" data-id="'+w.id+'" title="تعبئة الشهر لهذا الاسم">تعبئة</button>'+
      '<button class="btn small" data-act="edit-worker" data-id="'+w.id+'" title="تعديل الاسم">✎</button>'+
      '<button class="btn small danger" data-act="delete-worker" data-id="'+w.id+'" title="حذف">✕</button></div></td>';

    if(isGuards){
      h+='<tr>'+nameCell;
      for(var dg=1;dg<=dim;dg++) h+=cellHtml(w.id,"d",dg,wd.d[dg],year,mon);
      h+='<td class="sticky-total" data-total="'+w.id+'">'+fmtNum(t.worked)+'<span class="tot-sub">يوم شغل</span></td></tr>';
    } else {
      h+='<tr>'+nameCell;
      for(var dd=1;dd<=dim;dd++) h+=cellHtml(w.id,"d",dd,wd.d[dd],year,mon);
      h+='<td class="sticky-total" rowspan="2" data-total="'+w.id+'">'+totalHtml(t)+'</td></tr>';
      h+='<tr class="worker-sep">';
      for(var dof=1;dof<=dim;dof++) h+=cellHtml(w.id,"o",dof,wd.o[dof],year,mon);
      h+='</tr>';
    }
  });

  h+='</tbody><tfoot><tr><td class="sticky-name">'+(isGuards?"عدد الحراس في اليوم":"عدد الدوتي في اليوم")+'</td>';
  for(var dh=1;dh<=dim;dh++) h+='<td data-headcount="'+dh+'">'+(headcount[dh]||"")+'</td>';
  h+='<td class="sticky-total" id="grandTotal">'+(isGuards
      ? fmtNum(sumWorked)+'<span class="tot-sub">إجمالي أيام</span>'
      : fmtNum(sumDuty)+' دوتي<span class="tot-sub">'+fmtNum(sumOt)+' أوفرتايم</span>')+
     '</td></tr></tfoot></table></div>';

  h+='<p class="hint">'+(isGuards
      ? 'التوتال لكل حارس = عدد أيام الشغل. الصف الأخير يبين عدد الحراس الموجودين في كل يوم.'
      : 'صف الدوتي فوق وصف الأوفرتايم تحته لكل عامل. أيام الأوفرتايم = ((عدد أيام 16 × 12) + (عدد أيام الأوفرتايم × 4)) ÷ 8.')+
     ' كل تعديل يُحفظ تلقائياً في هذا الجهاز.</p>';

  document.getElementById("app").innerHTML=h;
  bindMonthPick();
}
function cellHtml(wid,kind,day,val,year,mon){
  var dow=new Date(year,mon,day).getDay();
  var cls="cell"+(dow===5?" fri":"");
  if(val){
    if(kind==="o") cls+= (+val>=7?" ot16":" ot4");
    else cls+= " duty-on";
  }
  var who=workerNameById(wid);
  var kindLabel = kind==="o" ? "أوفرتايم" : "دوام";
  return '<td class="'+cls+'" data-cell data-w="'+wid+'" data-kind="'+kind+'" data-day="'+day+'" '+
         'tabindex="0" role="button" aria-pressed="'+(val?"true":"false")+'" aria-label="'+esc(who)+' — يوم '+day+' — '+kindLabel+(val?": "+val:": فارغ")+'">'+(val?esc(val):"")+'</td>';
}
function totalHtml(t){
  return fmtNum(t.duty)+' دوتي<span class="tot-sub">'+fmtNum(t.otDays)+' أوفرتايم</span>';
}
function bindMonthPick(){
  var mp=document.getElementById("monthPick");
  if(mp) mp.addEventListener("change",function(){ if(mp.value){ ui.month=mp.value; if(onMonthChangeHook) onMonthChangeHook(ui.month); renderSheet(); }});
}
/* تحديث خانة واحدة وتوتالها من غير إعادة رسم الجدول كله */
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
  tmp.innerHTML="<tr>"+cellHtml(wid,kind,+day,next,+p[0],+p[1]-1)+"</tr>";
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
  var cell=document.querySelector('[data-total="'+wid+'"]');
  if(cell) cell.innerHTML = site.type==="guards"
    ? fmtNum(t.worked)+'<span class="tot-sub">يوم شغل</span>' : totalHtml(t);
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
    ? fmtNum(sumWorked)+'<span class="tot-sub">إجمالي أيام</span>'
    : fmtNum(sumDuty)+' دوتي<span class="tot-sub">'+fmtNum(sumOt)+' أوفرتايم</span>';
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
  openModal('<h2>إضافة '+(isGuards?"حراس":"عمال")+' — '+esc(site.name)+'</h2>'+
    '<label for="nwName">الاسم</label><input type="text" id="nwName" placeholder="اسم '+(isGuards?"الحارس":"العامل")+'">'+
    '<label for="nwRole">المسمى / الوظيفة (اختياري)</label><input type="text" id="nwRole" placeholder="'+(isGuards?"حارس أمن":"عامل")+'">'+
    '<div class="actions"><button class="btn primary" data-act="add-worker-save">إضافة</button>'+
    '<button class="btn" data-act="close-modal">إلغاء</button></div>'+
    '<hr style="border:none;border-top:1px solid var(--border);margin:18px 0">'+
    '<label for="bulkNames">أو أضف بالجملة — اسم في كل سطر (والمسمى بعد فاصلة)</label>'+
    '<textarea id="bulkNames" placeholder="أحمد محمد, عامل&#10;خالد علي, مشرف"></textarea>'+
    '<div class="actions"><button class="btn primary" data-act="bulk-save">إضافة الكل</button></div>');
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
    var w={id:uid(),name:name,role:(item.role||"").trim()};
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
/* ---------- تصدير CSV وطباعة ---------- */
function csvCell(v){
  v=String(v==null?"":v);
  return /[",\n]/.test(v) ? '"'+v.replace(/"/g,'""')+'"' : v;
}
function exportCSV(){
  var site=siteById(ui.siteId), mk=ui.month, dim=daysInMonth(mk), isGuards=site.type==="guards";
  var rows=[];
  rows.push([site.name, monthLabel(mk), isGuards?"كشف حراس أمن 12 ساعة":"كشف عمال دوتي + أوفرتايم"]);
  var head=["#","الاسم","المسمى","النوع"];
  for(var d=1;d<=dim;d++) head.push(d);
  head.push(isGuards?"إجمالي أيام الشغل":"التوتال");
  rows.push(head);
  var headcount=[]; for(var i=0;i<=dim;i++) headcount[i]=0;
  site.workers.forEach(function(w,wi){
    var wd=workerData(site,mk,w.id,false), t=totals(site,wd);
    for(var d2=1;d2<=dim;d2++) if(wd.d[d2]) headcount[d2]++;
    if(isGuards){
      var r=[wi+1,w.name,w.role||"","12 ساعة"];
      for(var dg=1;dg<=dim;dg++) r.push(wd.d[dg]||"");
      r.push(t.worked); rows.push(r);
    } else {
      var rd=[wi+1,w.name,w.role||"","دوتي"];
      for(var dd=1;dd<=dim;dd++) rd.push(wd.d[dd]||"");
      rd.push(t.duty); rows.push(rd);
      var ro=["","","","أوفرتايم"];
      for(var dof=1;dof<=dim;dof++) ro.push(wd.o[dof]||"");
      ro.push(fmtNum(t.otDays)); rows.push(ro);
    }
  });
  var hr=["","","",isGuards?"عدد الحراس في اليوم":"عدد الدوتي في اليوم"];
  for(var dh=1;dh<=dim;dh++) hr.push(headcount[dh]||"");
  hr.push(""); rows.push(hr);
  rows.push(["designed by Mr.mstfa"]);
  var csv="\ufeff"+rows.map(function(r){ return r.map(csvCell).join(","); }).join("\r\n");
  downloadBlob(new Blob([csv],{type:"text/csv;charset=utf-8"}),
    site.name.replace(/[\\/:*?"<>|]/g,"-")+"-"+mk+".csv");
  toast("نزل ملف CSV — يفتح في Excel");
}
function printView(){
  var site=siteById(ui.siteId), mk=ui.month, dim=daysInMonth(mk), isGuards=site.type==="guards";
  var h='<div class="rowflex" style="margin-bottom:12px">'+
    '<button class="btn primary" data-act="exit-print">رجوع للكشف</button>'+
    '<span class="hint">للطباعة أو حفظ PDF: استخدم طباعة المتصفح (Ctrl+P على الكمبيوتر، أو «مشاركة ← طباعة» على الجوال) وانت في العرض ده — حيطلع الكشف بس بتوقيعك.</span></div>';
  h+='<h2>'+esc(site.name)+' — '+esc(monthLabel(mk))+'</h2>'+
     '<div class="pmeta">'+(isGuards?"كشف حراس أمن — دوام 12 ساعة":"كشف عمال — دوتي 8 + أوفرتايم 4 / 16")+'</div>';
  h+='<table><thead><tr><th>#</th><th>الاسم</th><th>المسمى</th><th>النوع</th>';
  for(var d=1;d<=dim;d++) h+='<th>'+d+'</th>';
  h+='<th>التوتال</th></tr></thead><tbody>';
  var headcount=[]; for(var i=0;i<=dim;i++) headcount[i]=0;
  site.workers.forEach(function(w,wi){
    var wd=workerData(site,mk,w.id,false), t=totals(site,wd);
    for(var d2=1;d2<=dim;d2++) if(wd.d[d2]) headcount[d2]++;
    if(isGuards){
      h+='<tr><td>'+(wi+1)+'</td><td class="pname">'+esc(w.name)+'</td><td>'+esc(w.role||"")+'</td><td>12 ساعة</td>';
      for(var dg=1;dg<=dim;dg++) h+='<td>'+(wd.d[dg]||"")+'</td>';
      h+='<td><b>'+fmtNum(t.worked)+'</b></td></tr>';
    } else {
      h+='<tr><td rowspan="2">'+(wi+1)+'</td><td class="pname" rowspan="2">'+esc(w.name)+'</td><td rowspan="2">'+esc(w.role||"")+'</td><td>دوتي</td>';
      for(var dd=1;dd<=dim;dd++) h+='<td>'+(wd.d[dd]||"")+'</td>';
      h+='<td><b>'+fmtNum(t.duty)+'</b></td></tr><tr><td>أوفرتايم</td>';
      for(var dof=1;dof<=dim;dof++) h+='<td>'+(wd.o[dof]||"")+'</td>';
      h+='<td><b>'+fmtNum(t.otDays)+'</b></td></tr>';
    }
  });
  h+='<tr><td colspan="4"><b>'+(isGuards?"عدد الحراس في اليوم":"عدد الدوتي في اليوم")+'</b></td>';
  for(var dh=1;dh<=dim;dh++) h+='<td><b>'+(headcount[dh]||"")+'</b></td>';
  h+='<td></td></tr></tbody></table>';
  h+='<div class="psig">designed by Mr.mstfa</div>';
  document.getElementById("printArea").innerHTML=h;
  document.body.classList.add("printing");
  window.scrollTo(0,0);
}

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
function showImportPreview(cands,sourceLabel){
  var site=siteById(ui.siteId);
  var existing={};
  site.workers.forEach(function(w){ existing[w.name.trim().toLowerCase()]=1; });
  importCandidates=cands;
  if(!cands.length){
    openModal('<h2>مسح الأسماء</h2><p class="hint">ما قدرنا نقرأ أسماء من '+esc(sourceLabel)+
      '. لو الملف PDF ممسوح ضوئياً أو صورة، جرّب ملف Excel/CSV، أو الصق الأسماء هنا:</p>'+
      '<textarea id="pasteNames" placeholder="اسم في كل سطر"></textarea>'+
      '<div class="actions"><button class="btn primary" data-act="paste-import">قراءة الأسماء الملصقة</button>'+
      '<button class="btn" data-act="close-modal">إلغاء</button></div>');
    return;
  }
  var h='<h2>معاينة الاستيراد — '+esc(sourceLabel)+'</h2>'+
    '<p class="hint">راجع الأسماء وعدّلها واختار اللي يدخل موقع «'+esc(site.name)+'» لشهر '+esc(monthLabel(ui.month))+
    '. الأسماء الموجودة أصلاً ما حتتكرر.</p>'+
    '<div class="rowflex"><button class="btn small" data-act="cand-all">اختيار الكل</button>'+
    '<button class="btn small" data-act="cand-none">إلغاء الاختيار</button>'+
    '<span class="meta">'+cands.length+' اسم</span></div>';
  cands.forEach(function(c,i){
    var dup=existing[c.name.trim().toLowerCase()];
    var det=[];
    var nd=Object.keys(c.days||{}).length+Object.keys(c.duty||{}).length;
    var no=Object.keys(c.ot||{}).length;
    if(nd) det.push(nd+" يوم");
    if(no) det.push(no+" أوفرتايم");
    if(dup) det.push("موجود أصلاً");
    h+='<div class="cand"><input type="checkbox" data-cand-check="'+i+'" '+(dup?"":"checked")+' aria-label="اختيار '+esc(c.name)+'">'+
       '<input type="text" data-cand-name="'+i+'" value="'+esc(c.name)+'" aria-label="الاسم">'+
       '<input type="text" class="role" data-cand-role="'+i+'" value="'+esc(c.role||"")+'" placeholder="المسمى" aria-label="المسمى">'+
       (det.length?'<span class="det">'+esc(det.join(" · "))+'</span>':"")+'</div>';
  });
  h+='<div class="actions"><button class="btn primary" data-act="import-save">استيراد المختار</button>'+
     '<button class="btn" data-act="close-modal">إلغاء</button></div>';
  openModal(h);
}
function handleScanFile(file){
  var name=file.name||"الملف", lower=name.toLowerCase();
  toast("بنقرأ "+name+"…");
  if(file.type.indexOf("image/")===0){
    handleImage(file,name); return;
  }
  file.arrayBuffer().then(function(buf){
    if(/\.xlsx$/.test(lower)) return parseXlsx(buf);
    if(/\.pdf$/.test(lower)) return parsePdf(buf);
    if(/\.(csv|txt)$/.test(lower)||file.type.indexOf("text")===0){
      var text=new TextDecoder().decode(buf);
      var rows=parseDelimited(text);
      var cands=analyzeRows(rows);
      return cands.length?cands:namesFromText(text);
    }
    if(/\.xls$/.test(lower)) throw new Error("xls-old");
    /* محاولة أخيرة: xlsx ولا نص */
    return parseXlsx(buf).catch(function(){
      return namesFromText(new TextDecoder().decode(buf));
    });
  }).then(function(cands){
    showImportPreview(cands||[],name);
  }).catch(function(err){
    if(err&&err.message==="xls-old")
      toast("ملف .xls القديم ما بيقرأ هنا — احفظه .xlsx أو CSV من Excel وجرّب تاني");
    else showImportPreview([],name);
  });
}
function handleImage(file,name){
  var url=URL.createObjectURL(file);
  function manual(note){
    openModal('<h2>صورة الكشف</h2><p class="hint">'+esc(note)+'</p>'+
      '<img src="'+url+'" alt="صورة الكشف المرفوعة" style="max-width:100%;border-radius:10px;border:1px solid var(--border)">'+
      '<label for="pasteNames">اكتب أو الصق الأسماء — اسم في كل سطر</label>'+
      '<textarea id="pasteNames" placeholder="اسم في كل سطر"></textarea>'+
      '<div class="actions"><button class="btn primary" data-act="paste-import">قراءة الأسماء</button>'+
      '<button class="btn" data-act="close-modal">إلغاء</button></div>');
  }
  if("TextDetector" in window){
    createImageBitmap(file).then(function(bmp){
      return new window.TextDetector().detect(bmp);
    }).then(function(blocks){
      var text=blocks.map(function(b){ return b.rawValue; }).join("\n");
      var cands=namesFromText(text);
      if(cands.length) showImportPreview(cands,name);
      else manual("المتصفح ما قدر يقرأ نص واضح من الصورة. اكتب الأسماء من الصورة هنا:");
    }).catch(function(){
      manual("قراءة النص من الصور غير متاحة في هذا المتصفح أوفلاين. اكتب الأسماء من الصورة هنا، أو ارفع ملف Excel/CSV للقراءة التلقائية:");
    });
  } else {
    manual("قراءة النص من الصور (OCR) غير متاحة في هذا المتصفح أوفلاين. اكتب الأسماء من الصورة هنا، أو ارفع ملف Excel/CSV/PDF نصي للقراءة التلقائية:");
  }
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
  else if(act==="download-self") downloadSelf();
  else if(act==="backup") backupJSON();
  else if(act==="restore") document.getElementById("restoreFile").click();
  else if(act==="filter"){ ui.filter=el.getAttribute("data-val"); renderSites(); }
  else if(act==="add-site") addSiteModal();
  else if(act==="add-site-save"){
    var name=document.getElementById("nsName").value.trim();
    if(!name){ toast("اكتب اسم الموقع"); return; }
    var s={id:uid(),name:name,type:document.getElementById("nsType").value,workers:[],data:{}};
    state.sites.push(s); save("create-site", s); closeModal();
    ui.siteId=s.id; ui.view="sheet"; render();
    toast("اتضاف موقع «"+name+"»");
  }
  else if(act==="demo") addDemo();
  else if(act==="open-site"){ ui.siteId=id; ui.view="sheet"; render(); }
  else if(act==="back"){ ui.view="sites"; render(); }
  else if(act==="rename-site"){
    var rs=siteById(id);
    openModal('<h2>تعديل اسم الموقع</h2><label for="rnName">الاسم</label>'+
      '<input type="text" id="rnName" value="'+esc(rs.name)+'">'+
      '<div class="actions"><button class="btn primary" data-act="rename-save" data-id="'+id+'">حفظ</button>'+
      '<button class="btn" data-act="close-modal">إلغاء</button></div>');
  }
  else if(act==="rename-save"){
    var rn=document.getElementById("rnName").value.trim();
    if(!rn){ toast("اكتب الاسم"); return; }
    var rs2=siteById(id); rs2.name=rn; save("update-site", rs2); closeModal(); render();
  }
  else if(act==="delete-site"){
    var ds=siteById(id);
    confirmBox("حذف الموقع","حيتحذف موقع «"+ds.name+"» وكل كشوفاته نهائياً من هذا الجهاز.","حذف نهائي",function(){
      state.sites=state.sites.filter(function(x){ return x.id!==id; });
      save("delete-site", ds); ui.view="sites"; render(); toast("اتحذف الموقع");
    });
  }
  else if(act==="month-prev"){ ui.month=shiftMonth(ui.month,-1); if(onMonthChangeHook) onMonthChangeHook(ui.month); renderSheet(); }
  else if(act==="month-next"){ ui.month=shiftMonth(ui.month,1); if(onMonthChangeHook) onMonthChangeHook(ui.month); renderSheet(); }
  else if(act==="fill-duty"){
    if(!site.workers.length){ toast("ما في أسماء بعد"); return; }
    fillMonth("d",site.type==="guards"?12:8);
    toast("اتعبّى الشهر كله — عدّل أيام الغياب بالضغط عليها");
  }
  else if(act==="fill-ot4"){
    if(!site.workers.length){ toast("ما في أسماء بعد"); return; }
    confirmBox("أوفرتايم 4 للكل","حيتسجل أوفرتايم 4 في كل أيام الشهر لكل العمال، وحيستبدل أي 16 موجودة.","تعبئة",function(){
      fillMonth("o",4); toast("اتسجل أوفرتايم 4 للكل");
    });
  }
  else if(act==="clear-month"){
    confirmBox("مسح الشهر","حتتمسح كل خانات "+monthLabel(ui.month)+" في موقع «"+site.name+"».","مسح",function(){
      if(site.data) delete site.data[ui.month];
      save("month", { site: site, month: ui.month }); renderSheet(); toast("اتمسح الشهر");
    });
  }
  else if(act==="fill-worker"){
    var fw=site.workers.filter(function(w){return w.id===id;})[0];
    fillMonth("d",site.type==="guards"?12:8,id);
    toast("اتعبّى شهر "+(fw?fw.name:""));
  }
  else if(act==="add-worker") addWorkerModal();
  else if(act==="add-worker-save"){
    var wn=document.getElementById("nwName").value.trim();
    if(!wn){ toast("اكتب الاسم"); return; }
    var res=addWorkers([{name:wn,role:document.getElementById("nwRole").value}]);
    closeModal(); renderSheet();
    toast(res.added?"اتضاف "+wn:"الاسم موجود أصلاً في الموقع");
  }
  else if(act==="bulk-save"){
    var text=document.getElementById("bulkNames").value;
    var list=namesFromText(text);
    if(!list.length){ toast("اكتب أسماء — اسم في كل سطر"); return; }
    var r2=addWorkers(list);
    closeModal(); renderSheet();
    toast("اتضاف "+r2.added+" اسم"+(r2.skipped?"، واتخطى "+r2.skipped+" موجود أصلاً":""));
  }
  else if(act==="edit-worker"){
    var ew=site.workers.filter(function(w){return w.id===id;})[0];
    openModal('<h2>تعديل الاسم</h2><label for="ewName">الاسم</label>'+
      '<input type="text" id="ewName" value="'+esc(ew.name)+'">'+
      '<label for="ewRole">المسمى</label><input type="text" id="ewRole" value="'+esc(ew.role||"")+'">'+
      '<div class="actions"><button class="btn primary" data-act="edit-worker-save" data-id="'+id+'">حفظ</button>'+
      '<button class="btn" data-act="close-modal">إلغاء</button></div>');
  }
  else if(act==="edit-worker-save"){
    var en=document.getElementById("ewName").value.trim();
    if(!en){ toast("اكتب الاسم"); return; }
    var w2=site.workers.filter(function(w){return w.id===id;})[0];
    w2.name=en; w2.role=document.getElementById("ewRole").value.trim();
    save("workers", { site: site, month: ui.month }); closeModal(); renderSheet();
  }
  else if(act==="delete-worker"){
    var dw=site.workers.filter(function(w){return w.id===id;})[0];
    confirmBox("حذف الاسم","حيتحذف «"+dw.name+"» وكشوفاته من هذا الموقع.","حذف",function(){
      site.workers=site.workers.filter(function(w){ return w.id!==id; });
      if(site.data) Object.keys(site.data).forEach(function(mk){ delete site.data[mk][id]; });
      save("workers", { site: site, month: ui.month }); renderSheet(); toast("اتحذف الاسم");
    });
  }
  else if(act==="scan") document.getElementById("scanFile").click();
  else if(act==="paste-import"){
    var pt=document.getElementById("pasteNames").value;
    var cands=namesFromText(pt);
    if(!cands.length){ toast("ما لقينا أسماء — اسم في كل سطر"); return; }
    showImportPreview(cands,"النص الملصق");
  }
  else if(act==="cand-all"||act==="cand-none"){
    document.querySelectorAll("[data-cand-check]").forEach(function(c){ c.checked=(act==="cand-all"); });
  }
  else if(act==="import-save"){
    var chosen=[];
    importCandidates.forEach(function(c,i){
      var chk=document.querySelector('[data-cand-check="'+i+'"]');
      if(!chk||!chk.checked) return;
      chosen.push({
        name:document.querySelector('[data-cand-name="'+i+'"]').value,
        role:document.querySelector('[data-cand-role="'+i+'"]').value,
        duty:c.duty,ot:c.ot,days:c.days
      });
    });
    if(!chosen.length){ toast("اختار اسم واحد على الأقل"); return; }
    var r3=addWorkers(chosen);
    closeModal(); renderSheet();
    toast("استوردنا "+r3.added+" اسم"+(r3.skipped?"، واتخطى "+r3.skipped+" موجود أصلاً":""));
  }
  else if(act==="export-csv") exportCSV();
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
    confirmBox("استعادة نسخة احتياطية",
      "حتحل النسخة الاحتياطية ("+data.sites.length+" موقع) محل البيانات الحالية في هذا الجهاز.","استعادة",function(){
        state=data; save(); ui.view="sites"; render(); toast("اتستعادت النسخة الاحتياطية");
      });
  }).catch(function(){ toast("الملف ده ما نسخة احتياطية صالحة"); });
});
document.addEventListener("keydown",function(ev){
  if(ev.key==="Escape"){ closeModal(); return; }
  if((ev.key==="Enter"||ev.key===" ") && ev.target && ev.target.hasAttribute && ev.target.hasAttribute("data-cell")){
    ev.preventDefault(); tapCell(ev.target);
  }
});

/* =====================================================================
   تحسينات النسخة المنشورة (التصميم، PWA، الملخص، OCR) — منطق الحساب كما هو
   ===================================================================== */
var ICON = {
  sheet:'<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2.5"/><path d="M3 10h18M8 3v4M16 3v4M7 14h3M12 14h3M7 17.5h3"/></svg>',
  backup:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12"/><path d="m7 10 5 5 5-5"/><path d="M5 21h14"/></svg>',
  restore:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21V9"/><path d="m7 14 5-5 5 5"/><path d="M5 3h14"/></svg>',
  file:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/></svg>',
  scan:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2"/><path d="M4 12h16"/></svg>',
  csv:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12"/><path d="m7 10 5 5 5-5"/><path d="M5 21h14"/></svg>',
  print:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 9V3h10v6"/><rect x="3" y="9" width="18" height="8" rx="2"/><path d="M7 14h10v7H7z"/></svg>',
  lock:'<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" style="stroke:currentColor;fill:none;stroke-width:1.9;stroke-linecap:round;flex:0 0 auto;margin-top:3px"><rect x="4" y="10" width="16" height="11" rx="2.5"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg>'
};
function workerNameById(wid){
  var site=siteById(ui.siteId); if(!site) return "";
  for(var i=0;i<site.workers.length;i++) if(site.workers[i].id===wid) return site.workers[i].name;
  return "";
}

/* ---------- المظهر ---------- */
var THEME_KEY="kushufat-theme";
function themePref(){ try{ var t=localStorage.getItem(THEME_KEY); return (t==="dark"||t==="light")?t:"auto"; }catch(e){ return "auto"; } }
function applyTheme(t){
  var root=document.documentElement;
  if(t==="dark"||t==="light") root.setAttribute("data-theme",t); else root.removeAttribute("data-theme");
  try{ if(t==="auto") localStorage.removeItem(THEME_KEY); else localStorage.setItem(THEME_KEY,t); }catch(e){}
  var dark = t==="dark" || (t==="auto" && window.matchMedia && matchMedia("(prefers-color-scheme: dark)").matches);
  var m=document.querySelector('meta[name="theme-color"]'); if(m) m.setAttribute("content", dark?"#0c1210":"#0b6b4f");
  var b=document.getElementById("themeBtn");
  if(b) b.setAttribute("aria-label","المظهر: "+(t==="auto"?"تلقائي حسب الجهاز":t==="dark"?"داكن":"فاتح")+" — اضغط للتغيير");
}
function cycleTheme(){
  var cur=themePref(), next=cur==="auto"?"light":cur==="light"?"dark":"auto";
  applyTheme(next);
  toast("المظهر: "+(next==="auto"?"تلقائي حسب الجهاز":next==="dark"?"داكن":"فاتح"));
}

/* ---------- قائمة الأدوات ---------- */
var deferredInstall=null;
function openMenu(){
  openModal('<h2>الأدوات</h2><div class="menu-list">'+
    '<button class="btn" data-act="backup">'+ICON.backup+' نسخة احتياطية (تنزيل ملف JSON)</button>'+
    '<button class="btn" data-act="restore">'+ICON.restore+' استعادة نسخة احتياطية</button>'+
    '<button class="btn" data-act="download-self">'+ICON.file+' تحميل نسخة ملف واحد (تفتح بدون إنترنت)</button>'+
    (deferredInstall?'<button class="btn primary" data-act="install">تثبيت التطبيق على الجهاز</button>':
      '<p class="hint" style="margin:4px 2px">لتثبيت التطبيق: من قائمة المتصفح اختر «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية». بعدها يفتح بدون إنترنت.</p>')+
    '</div><p class="hint" style="margin-top:12px">البيانات محفوظة في متصفح هذا الجهاز فقط. خذ نسخة احتياطية بين فترة والتانية.</p>'+
    '<div class="actions"><button class="btn" data-act="close-modal">إغلاق</button></div>');
}

/* ---------- عرض المواقع (تصميم جديد، نفس البيانات) ---------- */
renderSites = function(){
  var mk=ui.month;
  var totalWorkers=0,totalGuards=0;
  state.sites.forEach(function(s){ if(s.type==="guards") totalGuards+=s.workers.length; else totalWorkers+=s.workers.length; });
  var q=ui.search.trim().toLowerCase();
  var list=state.sites.filter(function(s){
    if(ui.filter!=="all" && s.type!==ui.filter) return false;
    if(q && s.name.toLowerCase().indexOf(q)<0) return false;
    return true;
  }).sort(function(a,b){ return a.name.localeCompare(b.name,"ar"); });

  var h='<div class="view">';
  h+='<div class="page-head"><div><h1>المواقع</h1>'+
     '<p class="sub">كشوف شهرية للعمال (دوتي + أوفرتايم) وحراس الأمن 12 ساعة</p></div>'+
     '<div class="toolbar">'+
       '<button class="btn" data-act="backup">'+ICON.backup+' نسخة احتياطية</button>'+
       '<button class="btn" data-act="restore">'+ICON.restore+' استعادة</button>'+
       '<button class="btn primary" data-act="add-site">+ موقع جديد</button>'+
     '</div></div>';

  h+='<div class="stats">'+
     '<div class="stat"><b>'+state.sites.length+'</b><span>موقع</span></div>'+
     '<div class="stat s-blue"><b>'+totalWorkers+'</b><span>عامل (دوتي + أوفرتايم)</span></div>'+
     '<div class="stat s-amber"><b>'+totalGuards+'</b><span>حارس أمن 12 ساعة</span></div>'+
     '<div class="stat s-violet"><b style="font-size:1.2rem">'+esc(monthLabel(mk))+'</b><span>شهر المتابعة</span></div></div>';

  h+='<div class="rowflex" style="margin-top:14px">'+
     '<input type="search" id="siteSearch" class="grow" placeholder="ابحث عن موقع…" value="'+esc(ui.search)+'" aria-label="بحث عن موقع">'+
     '<div class="chips" role="group" aria-label="نوع الكشف">'+
       chip("all","الكل")+chip("workers","عمال")+chip("guards","حراس")+
     '</div></div>';

  if(!state.sites.length){
    h+='<div class="card empty"><div class="empty-ico">'+ICON.sheet+'</div><h2>لسه ما في مواقع</h2>'+
       '<p>أضف أول موقع واختر نوع كشفه: عمال بدوتي وأوفرتايم، أو حراس أمن 12 ساعة.<br>'+
       'تقدر تضيف الأسماء بالجملة أو تمسحها من ملف Excel / CSV / PDF / صورة.</p>'+
       '<div class="rowflex" style="justify-content:center;margin-top:14px">'+
       '<button class="btn primary" data-act="add-site">+ إضافة موقع</button>'+
       '<button class="btn" data-act="demo">تجربة بموقع مثال</button></div></div>';
  } else if(!list.length){
    h+='<div class="card empty"><div class="empty-ico">'+ICON.sheet+'</div><h2>لا نتائج</h2><p>ما في موقع يطابق البحث أو الفلتر.</p>'+
       '<div class="rowflex" style="justify-content:center;margin-top:10px"><button class="btn" data-act="clear-search">مسح البحث والفلتر</button></div></div>';
  } else {
    h+='<div class="sites">';
    list.forEach(function(s,idx){
      var pct=completion(s,mk);
      var initial=(s.name.trim().charAt(0)||"م");
      h+='<article class="site '+s.type+'" style="--i:'+idx+'"><div class="site-top">'+
         '<div class="avatar" aria-hidden="true">'+esc(initial)+'</div>'+
         '<div class="grow" style="min-width:0"><h3>'+esc(s.name)+'</h3>'+
         '<span class="badge '+s.type+'">'+(s.type==="guards"?"حراس 12 ساعة":"عمال دوتي + أوفرتايم")+'</span></div></div>'+
         '<div class="meta">'+s.workers.length+' '+(s.type==="guards"?"حارس":"عامل")+' · إدخال '+esc(monthLabel(mk))+'</div>'+
         '<div class="prog"><div class="bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+pct+'" aria-label="نسبة إدخال الشهر"><i style="width:'+pct+'%"></i></div><b>'+pct+'٪</b></div>'+
         '<div class="site-actions"><button class="btn primary grow" data-act="open-site" data-id="'+s.id+'">فتح الكشف</button>'+
         '<button class="btn" data-act="rename-site" data-id="'+s.id+'" aria-label="تعديل اسم '+esc(s.name)+'" title="تعديل الاسم">✎</button>'+
         '<button class="btn danger" data-act="delete-site" data-id="'+s.id+'" aria-label="حذف '+esc(s.name)+'">حذف</button></div></article>';
    });
    h+='</div>';
  }

  h+=calcSectionHtml();
  h+='</div>';
  document.getElementById("app").innerHTML=h;
  var si=document.getElementById("siteSearch");
  if(si) si.addEventListener("input",function(){
    ui.search=si.value; var pos=si.selectionStart; renderSites();
    var n=document.getElementById("siteSearch"); n.focus(); try{n.setSelectionRange(pos,pos);}catch(e){}
  });
};
function calcSectionHtml(){
  return '<details class="card" id="calcHelp"><summary>طريقة الحساب</summary>'+
     '<div class="calc-grid">'+
     '<div class="formula"><h3>كشف العمال — دوتي + أوفرتايم</h3>'+
     '<b>أيام الدوتي</b> = عدد خانات الدوتي (8).<br>'+
     '<b>أيام الأوفرتايم</b> = <code>((COUNTIFS(OT,"&gt;=7")*12)+(COUNT(OT)*4))/8</code><br>'+
     'يعني: أوفرتايم 4 = نصف يوم، وأوفرتايم 16 (شغل 24 ساعة) = يومان.'+
     '<span class="ex">مثال: 20 يوم دوتي + 6 أيام أوفرتايم 4 + يوم أوفرتايم 16 ← الأوفرتايم = ((1×12)+(7×4))÷8 = 5 أيام.</span></div>'+
     '<div class="formula"><h3>كشف حراس الأمن — 12 ساعة</h3>'+
     '<b>التوتال</b> = عدد أيام الشغل (الخانات المكتوب فيها 12).<br>'+
     'الصف الأخير أسفل الكشف يبين <b>عدد الحراس في كل يوم</b>.'+
     '<span class="ex">اضغط الخانة مرة للتسجيل ومرة تانية للمسح.</span></div>'+
     '</div>'+
     '<p class="hint privacy-note">'+ICON.lock+'<span>البيانات تُحفظ تلقائياً في متصفح هذا الجهاز ولا تُرسل لأي مكان. لو غيّرت الجهاز أو مسحت بيانات المتصفح، استعدها من «نسخة احتياطية».</span></p></details>';
}

/* ---------- ملخص الشهر ---------- */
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
    rows.push({name:w.name,role:w.role||"",duty:t.duty,otDays:t.otDays,worked:t.worked,n4:n4,n16:n16,
      total:isGuards?t.worked:t.duty+t.otDays});
  });
  return {rows:rows,sum:sum,headcount:headcount,otcount:otcount,dim:dim,isGuards:isGuards};
}
function summaryHtml(site,mk){
  var s=sheetSummary(site,mk), g=s.isGuards;
  if(!site.workers.length) return "";
  var h='<section class="card summary" id="sheetSummary" aria-labelledby="sumTitle"><div class="rowflex">'+
    '<h2 id="sumTitle" class="grow">ملخص '+esc(monthLabel(mk))+'</h2>'+
    '<button class="btn small" data-act="export-summary">'+ICON.csv+' تصدير الملخص CSV</button></div>';
  h+='<div class="stats" style="margin-top:10px">';
  if(g){
    var daysWith=0; for(var d=1;d<=s.dim;d++) if(s.headcount[d]) daysWith++;
    h+='<div class="stat"><b>'+fmtNum(s.sum.worked)+'</b><span>إجمالي أيام الشغل</span></div>'+
       '<div class="stat s-amber"><b>'+site.workers.length+'</b><span>حارس</span></div>'+
       '<div class="stat s-blue"><b>'+daysWith+'</b><span>أيام فيها حراس</span></div>'+
       '<div class="stat s-violet"><b>'+fmtNum(daysWith?s.sum.worked/daysWith:0)+'</b><span>متوسط الحراس في اليوم</span></div>';
  } else {
    h+='<div class="stat"><b>'+fmtNum(s.sum.duty)+'</b><span>إجمالي أيام الدوتي</span></div>'+
       '<div class="stat s-amber"><b>'+fmtNum(s.sum.otDays)+'</b><span>إجمالي أيام الأوفرتايم</span></div>'+
       '<div class="stat s-blue"><b>'+fmtNum(s.sum.duty+s.sum.otDays)+'</b><span>الإجمالي (دوتي + أوفرتايم)</span></div>'+
       '<div class="stat s-violet"><b>'+site.workers.length+'</b><span>عامل</span></div>';
  }
  h+='</div><div class="summary-scroll"><table class="sum"><thead><tr><th>#</th><th class="nm">الاسم</th>';
  h+= g ? '<th>أيام الشغل (12)</th>' : '<th>أيام الدوتي</th><th>أوفرتايم 4</th><th>أوفرتايم 16</th><th>أيام الأوفرتايم</th><th>الإجمالي</th>';
  h+='</tr></thead><tbody>';
  s.rows.forEach(function(r,i){
    h+='<tr><td>'+(i+1)+'</td><td class="nm">'+esc(r.name)+(r.role?'<div class="wrole">'+esc(r.role)+'</div>':"")+'</td>';
    h+= g ? '<td>'+fmtNum(r.worked)+'</td>' : '<td>'+fmtNum(r.duty)+'</td><td>'+r.n4+'</td><td>'+r.n16+'</td><td>'+fmtNum(r.otDays)+'</td><td><b>'+fmtNum(r.total)+'</b></td>';
    h+='</tr>';
  });
  h+='</tbody><tfoot><tr><td></td><td class="nm">الإجمالي</td>';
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
  rows.push(["ملخص شهري — "+site.name, monthLabel(mk), g?"كشف حراس أمن 12 ساعة":"كشف عمال دوتي + أوفرتايم"]);
  rows.push(g ? ["#","الاسم","المسمى","أيام الشغل (12)"] : ["#","الاسم","المسمى","أيام الدوتي","أيام أوفرتايم 4","أيام أوفرتايم 16","أيام الأوفرتايم","الإجمالي (دوتي + أوفرتايم)"]);
  s.rows.forEach(function(r,i){
    rows.push(g ? [i+1,r.name,r.role,r.worked] : [i+1,r.name,r.role,r.duty,r.n4,r.n16,fmtNum(r.otDays),fmtNum(r.total)]);
  });
  if(g) rows.push(["","","الإجمالي",s.sum.worked]);
  else {
    var a4=0,a16=0; s.rows.forEach(function(r){ a4+=r.n4; a16+=r.n16; });
    rows.push(["","","الإجمالي",s.sum.duty,a4,a16,fmtNum(s.sum.otDays),fmtNum(s.sum.duty+s.sum.otDays)]);
  }
  rows.push([]);
  rows.push([g?"عدد الحراس في اليوم":"عدد الدوتي في اليوم"].concat(rangeDays(s.dim)));
  var hc=[""]; for(var d=1;d<=s.dim;d++) hc.push(s.headcount[d]||0); rows.push(hc);
  if(!g){ rows.push(["عدد الأوفرتايم في اليوم"].concat(rangeDays(s.dim))); var oc=[""]; for(var d2=1;d2<=s.dim;d2++) oc.push(s.otcount[d2]||0); rows.push(oc); }
  rows.push([]);
  rows.push(["designed by Mr.mstfa"]);
  var csv="\ufeff"+rows.map(function(r){ return r.map(csvCell).join(","); }).join("\r\n");
  downloadBlob(new Blob([csv],{type:"text/csv;charset=utf-8"}),
    "ملخص-"+site.name.replace(/[\\/:*?"<>|]/g,"-")+"-"+mk+".csv");
  toast("نزل ملخص الشهر CSV");
}
function rangeDays(dim){ var a=[]; for(var d=1;d<=dim;d++) a.push(d); return a; }

/* ---------- عرض الكشف الشهري (تصميم جديد، نفس الجدول والحسابات) ---------- */
renderSheet = function(){
  var site=siteById(ui.siteId), mk=ui.month, dim=daysInMonth(mk);
  var p=mk.split("-"), year=+p[0], mon=+p[1]-1;
  var isGuards = site.type==="guards";
  var pct=completion(site,mk);
  var now=new Date(), todayD = (now.getFullYear()===year && now.getMonth()===mon) ? now.getDate() : 0;

  var h='<div class="view">';
  h+='<header class="top" style="display:block"><button class="btn small back-btn" data-act="back" aria-label="الرجوع لكل المواقع">→ كل المواقع</button>'+
     '<div class="page-head"><div>'+
     '<h1>'+esc(site.name)+'</h1>'+
     '<p class="sub"><span class="badge '+site.type+'">'+(isGuards?"حراس أمن 12 ساعة":"عمال دوتي + أوفرتايم")+'</span> '+
     site.workers.length+' '+(isGuards?"حارس":"عامل")+' · إدخال الشهر '+pct+'٪</p></div>'+
     '<div class="toolbar">'+
       '<button class="btn" data-act="scan">'+ICON.scan+' مسح Excel / PDF / صورة</button>'+
       '<button class="btn" data-act="export-csv">'+ICON.csv+' تصدير CSV</button>'+
       '<button class="btn" data-act="print-view">'+ICON.print+' عرض الطباعة</button>'+
       '<button class="btn primary" data-act="add-worker">+ '+(isGuards?"حارس":"عامل")+'</button>'+
     '</div></div></header>';

  h+='<div class="sheet-bar">'+
     '<div class="monthnav"><button class="btn nav-arrow" data-act="month-prev" aria-label="الشهر السابق" title="الشهر السابق">‹</button>'+
     '<span class="mname" aria-live="polite">'+esc(monthLabel(mk))+'</span>'+
     '<button class="btn nav-arrow" data-act="month-next" aria-label="الشهر التالي" title="الشهر التالي">›</button>'+
     '<input type="month" id="monthPick" value="'+mk+'" aria-label="اختر الشهر"></div>'+
     '<span class="grow"></span>'+
     '<button class="btn small" data-act="fill-duty">تعبئة الشهر '+(isGuards?"(12 للكل)":"(دوتي للكل)")+'</button>'+
     (isGuards?"":'<button class="btn small" data-act="fill-ot4">أوفرتايم 4 للكل</button>')+
     '<button class="btn small danger" data-act="clear-month">مسح الشهر</button></div>';

  h+='<div class="legend">'+(isGuards
      ? '<span class="lg"><i class="sw" style="background:var(--green-bg);color:var(--accent-strong)">12</i>يوم شغل — اضغط الخانة للتبديل</span>'
      : '<span class="lg"><i class="sw" style="background:var(--green-bg);color:var(--accent-strong)">8</i>دوتي</span>'+
        '<span class="lg"><i class="sw" style="background:var(--ot-bg);color:var(--amber)">4</i>أوفرتايم = نصف يوم</span>'+
        '<span class="lg"><i class="sw" style="background:var(--amber-solid);color:#fff">16</i>شغل 24 ساعة = يومان</span>'+
        '<span>اضغط خانة الأوفرتايم للتبديل: فارغ ← 4 ← 16 ← فارغ</span>')+
     '</div>';

  if(!site.workers.length){
    h+='<div class="card empty"><div class="empty-ico">'+ICON.sheet+'</div><h2>ما في أسماء في هذا الموقع بعد</h2>'+
       '<p>أضف الأسماء واحداً واحداً أو بالجملة، أو امسحها من ملف Excel / CSV / PDF / صورة الكشف.</p>'+
       '<div class="rowflex" style="justify-content:center;margin-top:14px">'+
       '<button class="btn primary" data-act="add-worker">+ إضافة أسماء</button>'+
       '<button class="btn" data-act="scan">مسح ملف</button></div></div></div>';
    document.getElementById("app").innerHTML=h;
    bindMonthPick(); return;
  }

  h+='<div class="sheet-scroll" role="region" aria-label="كشف '+esc(monthLabel(mk))+'" tabindex="0"><table class="sheet" id="sheetTable"><thead><tr>'+
     '<th class="sticky-name" scope="col">الاسم</th>';
  for(var d=1;d<=dim;d++){
    var dow=new Date(year,mon,d).getDay();
    h+='<th scope="col" class="'+(dow===5?"fri ":"")+(d===todayD?"today":"")+'">'+d+'<span class="dow">'+DOW_AR[dow]+'</span></th>';
  }
  h+='<th class="sticky-total" scope="col">التوتال</th></tr></thead><tbody>';

  var headcount=[]; for(var i=0;i<=dim;i++) headcount[i]=0;
  var sumDuty=0,sumOt=0,sumWorked=0;

  site.workers.forEach(function(w,wi){
    var wd=workerData(site,mk,w.id,false), t=totals(site,wd);
    sumDuty+=t.duty; sumOt+=t.otDays; sumWorked+=t.worked;
    for(var d2=1;d2<=dim;d2++) if(wd.d[d2]) headcount[d2]++;

    var nameCell='<td class="sticky-name" rowspan="'+(isGuards?1:2)+'">'+
      '<div class="wname">'+(wi+1)+'. '+esc(w.name)+'</div>'+
      (w.role?'<div class="wrole">'+esc(w.role)+'</div>':"")+
      '<div class="wtools">'+
      '<button class="btn small" data-act="fill-worker" data-id="'+w.id+'" title="تعبئة الشهر لهذا الاسم" aria-label="تعبئة شهر '+esc(w.name)+'">تعبئة</button>'+
      '<button class="btn small" data-act="edit-worker" data-id="'+w.id+'" title="تعديل الاسم" aria-label="تعديل '+esc(w.name)+'">✎</button>'+
      '<button class="btn small danger" data-act="delete-worker" data-id="'+w.id+'" title="حذف" aria-label="حذف '+esc(w.name)+'">✕</button></div></td>';

    if(isGuards){
      h+='<tr class="worker-sep">'+nameCell;
      for(var dg=1;dg<=dim;dg++) h+=cellHtml(w.id,"d",dg,wd.d[dg],year,mon);
      h+='<td class="sticky-total" data-total="'+w.id+'">'+fmtNum(t.worked)+'<span class="tot-sub">يوم شغل</span></td></tr>';
    } else {
      h+='<tr class="duty-row">'+nameCell;
      for(var dd=1;dd<=dim;dd++) h+=cellHtml(w.id,"d",dd,wd.d[dd],year,mon);
      h+='<td class="sticky-total" rowspan="2" data-total="'+w.id+'">'+totalHtml(t)+'</td></tr>';
      h+='<tr class="worker-sep">';
      for(var dof=1;dof<=dim;dof++) h+=cellHtml(w.id,"o",dof,wd.o[dof],year,mon);
      h+='</tr>';
    }
  });

  h+='</tbody><tfoot><tr><td class="sticky-name">'+(isGuards?"عدد الحراس في اليوم":"عدد الدوتي في اليوم")+'</td>';
  for(var dh=1;dh<=dim;dh++) h+='<td data-headcount="'+dh+'">'+(headcount[dh]||"")+'</td>';
  h+='<td class="sticky-total" id="grandTotal">'+(isGuards
      ? fmtNum(sumWorked)+'<span class="tot-sub">إجمالي أيام</span>'
      : fmtNum(sumDuty)+' دوتي<span class="tot-sub">'+fmtNum(sumOt)+' أوفرتايم</span>')+
     '</td></tr></tfoot></table></div>';

  h+='<p class="hint">'+(isGuards
      ? 'التوتال لكل حارس = عدد أيام الشغل. الصف الأخير يبين عدد الحراس الموجودين في كل يوم.'
      : 'صف الدوتي فوق وصف الأوفرتايم تحته لكل عامل. أيام الأوفرتايم = ((عدد أيام 16 × 12) + (عدد أيام الأوفرتايم × 4)) ÷ 8.')+
     ' كل تعديل يُحفظ تلقائياً في هذا الجهاز. اسحب الجدول يمين ويسار لباقي الأيام.</p>';

  h+=summaryHtml(site,mk);
  h+=calcSectionHtml();
  h+='</div>';
  document.getElementById("app").innerHTML=h;
  bindMonthPick();
};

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

/* ---------- أحداث إضافية ---------- */
document.addEventListener("click",function(ev){
  var el=ev.target.closest?ev.target.closest("[data-act]"):null;
  if(!el) return;
  var act=el.getAttribute("data-act");
  if(act==="theme") cycleTheme();
  else if(act==="menu") openMenu();
  else if(act==="home"){ closeModal(); ui.view="sites"; render(); }
  else if(act==="export-summary") exportSummaryCSV();
  else if(act==="clear-search"){ ui.search=""; ui.filter="all"; renderSites(); }
  else if(act==="install"){
    closeModal();
    if(deferredInstall){ deferredInstall.prompt(); deferredInstall.userChoice.then(function(){ deferredInstall=null; var b=document.getElementById("installBtn"); if(b) b.hidden=true; }); }
  }
  else if(act==="restore"||act==="backup"||act==="download-self"){ if(el.closest(".menu-list")) closeModal(); }
});
window.addEventListener("beforeinstallprompt",function(ev){
  ev.preventDefault(); deferredInstall=ev;
  var b=document.getElementById("installBtn"); if(b) b.hidden=false;
});
window.addEventListener("appinstalled",function(){ deferredInstall=null; var b=document.getElementById("installBtn"); if(b) b.hidden=true; toast("اتثبت التطبيق على جهازك"); });
function updateOnline(){ document.body.classList.toggle("is-offline", !navigator.onLine); }
window.addEventListener("online",updateOnline); window.addEventListener("offline",updateOnline); updateOnline();
window.addEventListener("scroll",function(){
  var bar=document.getElementById("appbar"); if(bar) bar.classList.toggle("scrolled", window.scrollY>4);
},{passive:true});
applyTheme(themePref());
if(window.matchMedia) matchMedia("(prefers-color-scheme: dark)").addEventListener("change",function(){ applyTheme(themePref()); });

/* ---------- Service Worker (أوفلاين) ---------- */
if("serviceWorker" in navigator && location.protocol.indexOf("http")===0){
  window.addEventListener("load",function(){
    navigator.serviceWorker.register("./sw.js",{scope:"./"}).then(function(reg){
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
  d.innerHTML='<span>في نسخة جديدة من التطبيق.</span><button class="btn small primary" id="updateNow">تحديث</button>';
  document.body.appendChild(d);
  document.getElementById("updateNow").addEventListener("click",function(){ worker.postMessage({type:"SKIP_WAITING"}); });
  navigator.serviceWorker.addEventListener("controllerchange",function(){ location.reload(); });
}

if(!window.KushufatFB) render();
