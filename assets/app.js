(function(){
"use strict";
var $=function(id){return document.getElementById(id)};
var esc=function(s){return String(s==null?"":s).replace(/[&<>"]/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]})};
var IN=function(n){return n==null?"\u2014":Number(n).toLocaleString("en-IN")};
var PCT=function(a,b){return b?Math.round(1000*a/b)/10+"%":"\u2014"};
var TODAY=(function(){var d=new Date();d.setHours(0,0,0,0);return d})();
var D={};
var F={cat:"all",state:"all",mode:"all",scope:"all",bio:false,q:""};
var CF={field:"All",q:"",gap:false};
var SS={state:"Karnataka",ayear:"2026",snap:"lat"};
var SCOPE={india:"All India",state:"State",uni:"University or private group"};

/* ---------- dates and status ---------- */
function pd(s){var p=s.split("-");return new Date(+p[0],+p[1]-1,+p[2])}
function dd(a,b){return Math.round((a-b)/86400000)}
function dmy(s){var a=String(s||"").match(/^(\d{4})-(\d{2})-(\d{2})/);if(a)return a[3]+"-"+a[2]+"-"+a[1];var t=new Date(s);if(isNaN(t))return s||"";return String(t.getDate()).padStart(2,"0")+"-"+String(t.getMonth()+1).padStart(2,"0")+"-"+t.getFullYear()}
function dmyt(s){var d=dmy(s);var m=String(s||"").match(/T(\d{2}:\d{2})/);return m?d+", "+m[1]+" IST":d}
function fmt(s){return pd(s).toLocaleDateString("en-IN",{day:"numeric",month:"short",year:"numeric"})}
function plural(n,w){return n+" "+w+(n===1?"":"s")}
function status(x){
  var o=x.o?pd(x.o):null,c=x.c?pd(x.c):null,e=x.e?pd(x.e):null;
  if(e&&e<TODAY)return{k:"done",t:"Exam held",r:9000};
  if(c&&c<TODAY&&!x.approx)return{k:"closed",t:"Registration closed",r:8000};
  if(x.openNow&&c)return{k:"open",t:"Open, closes about "+fmt(x.c),r:dd(c,TODAY)+100};
  if(o&&c&&o<=TODAY&&TODAY<=c&&!x.approx){var n=dd(c,TODAY);return{k:n<=14?"urgent":"open",t:n===0?"Closes today":"Open, "+plural(n,"day")+" left",r:n}}
  if(o&&o>TODAY){var m=dd(o,TODAY);return{k:"soon",t:(x.approx?"Expected in about ":"Opens in ")+plural(m,"day"),r:1000+m}}
  if(o&&x.approx&&o<=TODAY)return{k:"wait",t:"Should be opening, check site",r:500};
  return{k:"wait",t:"Awaiting notification",r:5000};
}
function tagCls(k){return k==="urgent"?"tag bad":k==="open"?"tag ok":"tag"}
function tag(text,cls){return '<span class="'+(cls||"tag")+'">'+esc(text)+"</span>"}
var CONF={confirmed:"Confirmed",partly:"Partly confirmed",expected:"Expected"};
function confTag(c){return tag(CONF[c]||c,c==="confirmed"?"tag ok":"tag")}
function scopeTag(x){
  if(x.scope==="state")return tag("State: "+x.state,"tag ok");
  return tag(SCOPE[x.scope]||"All India");
}
function meant(x){return (x.cats||[]).map(function(c){return tag(c)}).join(" ")+'<br><span class="mute">'+esc(x.use||x.f)+"</span>"}
function toast(msg){var t=$("toast");t.textContent=msg;clearTimeout(toast.h);toast.h=setTimeout(function(){t.textContent=""},3500)}
function exById(id){var r=null;D.exams.forEach(function(e){if(e.id===id)r=e});return r}

/* ---------- theme ---------- */
function getTheme(){try{return localStorage.getItem("theme")||""}catch(e){return""}}
function setTheme(v){
  var r=document.documentElement;
  if(v)r.setAttribute("data-theme",v);else r.removeAttribute("data-theme");
  try{if(v)localStorage.setItem("theme",v);else localStorage.removeItem("theme")}catch(e){}
}
function cycleTheme(){
  var order=["","light","dark"],i=order.indexOf(getTheme());
  setTheme(order[(i+1)%3]);
  var b=$("themeBtn");if(b)b.textContent="Theme: "+(getTheme()||"device");
}
setTheme(getTheme());

/* ---------- calendar ---------- */
function ics(x){
  var L=["BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//entrance-exams//EN"];
  (x.cal||[]).forEach(function(ev,i){
    var dt=ev[0].replace(/-/g,"");
    L.push("BEGIN:VEVENT","UID:"+x.id+i+"@entrance-exams","DTSTAMP:"+dt+"T000000Z","DTSTART;VALUE=DATE:"+dt,"SUMMARY:"+ev[1],"END:VEVENT");
  });
  L.push("END:VCALENDAR");
  var a=document.createElement("a");
  a.href=URL.createObjectURL(new Blob([L.join("\r\n")],{type:"text/calendar"}));
  a.download=x.id+".ics";a.click();
  toast("Calendar file downloaded.");
}

/* ---------- shared pieces ---------- */
function band(inner,cls){return '<section class="band sec'+(cls?" "+cls:"")+'"><div class="wrap">'+inner+"</div></section>"}
function statGrid(items,n){
  return '<div class="stats" style="--n:'+(n||items.length)+'">'+items.map(function(s){
    return '<div class="stat'+(s.bad?" bad":"")+'"><span>'+esc(s.l)+"</span><strong>"+esc(s.v)+"</strong><small>"+esc(s.s||"")+"</small></div>";
  }).join("")+"</div>";
}
function kv(pairs){
  return '<div class="scroll"><table><tbody>'+pairs.map(function(p){return '<tr><td class="k">'+esc(p[0])+"</td><td>"+esc(p[1])+"</td></tr>"}).join("")+"</tbody></table></div>";
}
function opt(a,cur){return a.map(function(o){return '<option value="'+esc(o[0])+'"'+(o[0]===cur?" selected":"")+">"+esc(o[1])+"</option>"}).join("")}
var NAV=[["exams","Exams","#/"],["before","Before the boards","#/before-boards"],["stats","Statistics","#/statistics"],["general","General","#/general"],["colleges","Colleges","#/colleges"]];
function header(title,lead,page){
  var nav='<nav class="act sp24" aria-label="Sections">'+NAV.map(function(n){
    return '<button type="button" class="'+(n[0]===page?"":"ghost")+'" data-go="'+n[2]+'"'+(n[0]===page?' aria-current="page"':"")+">"+esc(n[1])+"</button>";
  }).join("")+"</nav>";
  return band('<div class="top"><div><h1>'+esc(title)+'</h1><p class="lead">'+esc(lead)+'</p></div><button class="ghost" id="themeBtn" type="button" aria-label="Change theme">Theme: '+(getTheme()||"device")+"</button></div>"+nav);
}
function footer(){
  var m=D.meta||{};
  return band('<p class="mute">Exam data last researched '+esc(dmy(m.researched))+". Page rebuilt <span class=\"red\">"+esc(dmyt(m.built))+"</span>. Status and days left are worked out in your browser from today's date, so they are always current. Verify every date on the official site before you pay or apply.</p>"+
   '<p class="mute sp12">Course, college and career notes are from the family workbook and are not verified unless a row says so.</p>'+
   '<p class="red sp12">This is NOT an official website. It is built for my own consumption. Check every date, seat count and cut-off on the official site before you rely on it.</p>');
}
function wire(){
  var t=$("themeBtn");if(t)t.onclick=cycleTheme;
  document.querySelectorAll("[data-go]").forEach(function(b){b.onclick=function(){location.hash=b.getAttribute("data-go")}});
  document.querySelectorAll("tr.go").forEach(function(tr){tr.onclick=function(ev){if(ev.target.tagName!=="A")location.hash="#/exam/"+tr.getAttribute("data-id")}});
}
function exLink(x){return '<a href="#/exam/'+esc(x.id)+'">'+esc(x.n)+"</a>"}
function exams(){return D.exams.map(function(x){return{x:x,s:status(x)}}).sort(function(a,b){return a.s.r-b.s.r})}

/* ---------- 1. exams ---------- */
function examsPage(){
  var all=exams();
  var cnt=function(f){return all.filter(f).length};
  var h=header("Entrance exams after Std 12","Dates, mode, pattern and marks for the 2027 admission cycle. State exams are highlighted. Click any exam for its own page.","exams");
  h=h.replace(/(<p class="lead">[^<]*)(<\/p>)/,"$1 <span class=\"red\">Last rebuilt "+esc(dmyt(D.meta.built))+".</span>$2");
  h+=band(statGrid([
    {l:"Open now",v:String(cnt(function(i){return i.s.k==="open"||i.s.k==="urgent"})),s:"registration windows running"},
    {l:"Closing within 14 days",v:String(cnt(function(i){return i.s.k==="urgent"})),s:"apply first",bad:cnt(function(i){return i.s.k==="urgent"})>0},
    {l:"Opening within 30 days",v:String(cnt(function(i){return i.s.k==="soon"&&i.s.r<=1030})),s:"get documents ready"},
    {l:"All-India exams",v:String(cnt(function(i){return i.x.scope!=="state"})),s:"open to every state"},
    {l:"State exams",v:String(cnt(function(i){return i.x.scope==="state"})),s:"by state of study"}
  ]));
  h+=band("<h2>Apply first</h2><p class=\"mute\">Open now, or opening within 30 days.</p>"+actionsTable(all));
  h+=band("<h2>Find an exam</h2>"+
    '<div class="set sp12">'+
    '<label>Search<input id="q" type="search" placeholder="Exam, body, field or state" value="'+esc(F.q)+'"></label>'+
    '<label>Meant for<select id="fCat">'+opt([["all","Engineering, medical and other"],["Engineering","Engineering"],["Medical","Medical"],["Other","Other options"]],F.cat)+"</select></label>"+
    '<label>Scope<select id="fScope">'+opt([["all","All India and state"],["india","All India only"],["state","State exams only"],["uni","University or private group"]],F.scope)+"</select></label>"+
    '<label>Status<select id="fState">'+opt([["all","Any status"],["open","Open now"],["soon","Upcoming"],["closed","Closed or held"]],F.state)+"</select></label>"+
    '<label>Mode<select id="fMode">'+opt([["all","Any mode"],["online","Online"],["offline","Offline"],["hybrid","Mixed"],["tbd","Not confirmed"]],F.mode)+"</select></label>"+
    '<label class="chk" style="align-self:end"><input type="checkbox" id="fBio"'+(F.bio?" checked":"")+"> Biology (PCB) students only</label>"+
    "</div>"+
    '<div class="scroll sp12"><table><thead><tr><th>Exam</th><th>Scope</th><th>Meant for</th><th>Registration</th><th>Exam date</th><th>Mode</th><th>Status</th></tr></thead><tbody id="rows"></tbody></table></div>'+
    '<p class="mute sp12" id="count"></p>');
  h+=footer();
  $("app").innerHTML=h;wire();rows();
  $("q").oninput=function(){F.q=this.value;rows()};
  $("fCat").onchange=function(){F.cat=this.value;rows()};
  $("fScope").onchange=function(){F.scope=this.value;rows()};
  $("fState").onchange=function(){F.state=this.value;rows()};
  $("fMode").onchange=function(){F.mode=this.value;rows()};
  $("fBio").onchange=function(){F.bio=this.checked;rows()};
}
function actionsTable(all){
  var hot=all.filter(function(i){return i.s.k==="urgent"||i.s.k==="open"||(i.s.k==="soon"&&i.s.r<=1030)}).slice(0,10);
  if(!hot.length)return '<p class="sp12">Nothing is open right now. Check back as notifications come out.</p>';
  return '<div class="scroll sp12"><table><thead><tr><th>Exam</th><th>Scope</th><th>Meant for</th><th>Status</th><th>Registration</th></tr></thead><tbody>'+hot.map(function(i){
    return '<tr class="go'+(i.x.scope==="state"?" sel":"")+'" data-id="'+esc(i.x.id)+'"><td>'+exLink(i.x)+"</td><td>"+scopeTag(i.x)+"</td><td>"+meant(i.x)+"</td><td>"+tag(i.s.t,tagCls(i.s.k))+"</td><td>"+esc(i.x.reg)+"</td></tr>";
  }).join("")+"</tbody></table></div>";
}
function rows(){
  var tb=$("rows");if(!tb)return;
  var q=F.q.toLowerCase(),n=0,h="";
  exams().forEach(function(i){
    var x=i.x,s=i.s;
    if(F.cat!=="all"&&(x.cats||[]).indexOf(F.cat)<0)return;
    if(F.scope!=="all"&&x.scope!==F.scope)return;
    if(F.state==="open"&&!(s.k==="open"||s.k==="urgent"))return;
    if(F.state==="soon"&&!(s.k==="soon"||s.k==="wait"))return;
    if(F.state==="closed"&&!(s.k==="closed"||s.k==="done"))return;
    if(F.mode!=="all"&&x.mk!==F.mode)return;
    if(F.bio&&!x.bio)return;
    if(q&&(x.n+" "+x.b+" "+x.f+" "+(x.use||"")+" "+(x.state||"")).toLowerCase().indexOf(q)<0)return;
    n++;
    h+='<tr class="go'+(x.scope==="state"?" sel":"")+'" data-id="'+esc(x.id)+'"><td><a href="#/exam/'+esc(x.id)+'"><b>'+esc(x.n)+'</b></a><br><span class="mute">'+esc(x.b)+"</span></td><td>"+scopeTag(x)+"</td><td>"+meant(x)+"</td><td>"+esc(x.reg)+"</td><td>"+esc(x.ex)+"</td><td>"+esc(x.m)+"</td><td>"+tag(s.t,tagCls(s.k))+" "+confTag(x.conf)+"</td></tr>";
  });
  tb.innerHTML=h||'<tr><td colspan="7">No exam matches. Clear a filter.</td></tr>';
  $("count").textContent=plural(n,"exam")+" shown.";
  wire();
}

/* ---------- 2. before the boards ---------- */
var BS={id:null};
function curBoard(){var L=D.meta.boardList,id=BS.id||D.meta.boardDefault,b=L[0];L.forEach(function(x){if(x.id===id)b=x});return b}
function beforePage(){
  var B=curBoard(),bs=pd(B.start),all=exams();
  var held=all.filter(function(i){return i.x.e&&pd(i.x.e)<bs}).sort(function(a,b){return pd(a.x.e)-pd(b.x.e)});
  var apply=all.filter(function(i){
    var x=i.x;return x.c&&pd(x.c)<bs&&(!x.e||pd(x.e)>=bs)&&i.s.k!=="closed"&&i.s.k!=="done";
  }).sort(function(a,b){return pd(a.x.c)-pd(b.x.c)});
  var ahead=held.filter(function(i){return i.s.k!=="done"}).length;
  var h=header("Before the board exams","Exams you can sit, and forms you must file, before "+B.name+" starts on "+dmy(B.start)+".","before");
  h+=band('<div class="set"><label>Your board<select id="bSel">'+opt(D.meta.boardList.map(function(b){return[b.id,b.name+" (starts "+dmy(b.start)+")"]}),B.id)+"</select></label></div>");
  h+=band(statGrid([
    {l:"Days to the boards",v:String(Math.max(0,dd(bs,TODAY))),s:B.name+", "+dmy(B.start)},
    {l:"Exams before the boards",v:String(held.length),s:"held between now and then, or already held"},
    {l:"Still ahead",v:String(ahead),s:"not yet taken"},
    {l:"Forms to file first",v:String(apply.length),s:"close before the boards",bad:apply.length>0}
  ])+'<p class="mute sp12">'+esc(B.note)+"</p>");
  h+=band("<h2>Exams held before the boards</h2><p class=\"mute\">Your workbook's list: NIT (JEE Main), UCEED, CLAT, NLU Delhi (AILET), NIFT. NID DAT prelims and SLAT also fall here.</p>"+
    '<div class="scroll sp12"><table><thead><tr><th>Exam date</th><th>Exam</th><th>Scope</th><th>Meant for</th><th>Mode</th><th>Status</th></tr></thead><tbody>'+held.map(function(i){
      return '<tr class="go'+(i.x.scope==="state"?" sel":"")+'" data-id="'+esc(i.x.id)+'"><td class="n" style="text-align:left">'+(i.x.e?esc(fmt(i.x.e)):"")+"</td><td>"+exLink(i.x)+"</td><td>"+scopeTag(i.x)+"</td><td>"+meant(i.x)+"</td><td>"+esc(i.x.m)+"</td><td>"+tag(i.s.t,tagCls(i.s.k))+"</td></tr>";
    }).join("")+"</tbody></table></div>");
  h+=band("<h2>Forms to file before the boards</h2><p class=\"mute\">The exam is after the boards, but registration closes before "+esc(dmy(B.start))+". Dates marked Expected are projections.</p>"+
    (apply.length?'<div class="scroll sp12"><table><thead><tr><th>Registration closes</th><th>Exam</th><th>Scope</th><th>Meant for</th><th>Exam date</th><th>Status</th></tr></thead><tbody>'+apply.map(function(i){
      return '<tr class="go'+(i.x.scope==="state"?" sel":"")+'" data-id="'+esc(i.x.id)+'"><td>'+esc(fmt(i.x.c))+(i.x.approx?" "+tag("Expected"):"")+"</td><td>"+exLink(i.x)+"</td><td>"+scopeTag(i.x)+"</td><td>"+meant(i.x)+"</td><td>"+esc(i.x.ex)+"</td><td>"+tag(i.s.t,tagCls(i.s.k))+"</td></tr>";
    }).join("")+"</tbody></table></div>":'<p class="sp12">Nothing is waiting.</p>'));
  h+=footer();
  $("app").innerHTML=h;wire();
  $("bSel").onchange=function(){BS.id=this.value;beforePage()};
}

/* ---------- 3. statistics ---------- */
function statsPage(){
  var h=header("Statistics","How many students sit NEET, JEE Main and JEE Advanced, how many seats there are, and how both moved year by year.","stats");
  h+=band(glance());
  h+=band(glossary());
  h+=band(neetBlock());
  h+=band(seatStates());
  h+=band(jeeBlock());
  h+=band(instBlock());
  h+=band(cutoffBlock());
  h+=band("<h2>By state</h2><p class=\"mute\">NEET UG 2025 and 2026 for one state, with that state's own entrance exams.</p>"+
    '<div class="set sp12"><label>State<select id="sState">'+opt(D.states.rows.filter(function(r){return r.s.indexOf("Others")<0}).map(function(r){return[r.s,r.s]}),SS.state)+"</select></label></div>"+
    '<div id="stateOut" class="sp24"></div>');
  h+=band("<h2>All states</h2><div class=\"set sp12\"><label>Year<select id=\"aYear\">"+opt(D.states.years.slice().reverse().map(function(y){return[y,"NEET UG "+y]}),SS.ayear)+"</select></label></div><div id=\"allStates\"></div>");
  h+=footer();
  $("app").innerHTML=h;wire();
  $("sState").onchange=function(){SS.state=this.value;stateOut()};
  $("aYear").onchange=function(){SS.ayear=this.value;allStates()};
  $("snap").onchange=function(){SS.snap=this.value;seatTable()};
  stateOut();allStates();seatTable();
}
function glossary(){
  return "<h2>What the words mean</h2>"+kv([
    ["Registered","Filled in the application form and paid. Not everyone who registers sits the exam."],
    ["Appeared","Actually sat the exam. For JEE Advanced, sat both papers."],
    ["Qualified","Scored at or above the exam's cut-off. For NEET this means eligible for counselling. It does not mean a seat was won."],
    ["Qualified of appeared","Qualified divided by appeared: roughly how many in every 100 test-takers cleared the cut-off."],
    ["Qualifying cut-off","The lowest mark or percentile that still counts as qualified. It decides who may go to counselling or sit the next exam, not who gets a seat. Seats are won on rank, using each college's own closing rank."],
    ["Appeared per seat","Appeared divided by seats. It shows how crowded the race is, not a student's chance, because many candidates are also after other courses."],
    ["YoY","Year on year: the change from the year before, in per cent."]
  ]);
}
function srow(list,y){var r=null;list.forEach(function(x){if(x.y===y)r=x});return r}
var YRS=["2022","2023","2024","2025","2026"];
function yoy(a,b){if(a==null||b==null||!a)return null;return Math.round(1000*(b-a)/a)/10}
function yoyTxt(p){return p==null?"":(p>0?"+":(p<0?"\u2212":""))+Math.abs(p)+"%"}
function spark(v){
  var pts=v.map(function(x,i){return x==null?null:[i,x]}).filter(Boolean);
  if(pts.length<2)return"";
  var lo=Math.min.apply(null,pts.map(function(p){return p[1]})),hi=Math.max.apply(null,pts.map(function(p){return p[1]})),W=96,H=28,rg=hi-lo||1;
  var d=pts.map(function(p){return (4+p[0]*(W-8)/(v.length-1)).toFixed(1)+","+(H-4-(p[1]-lo)*(H-8)/rg).toFixed(1)}).join(" ");
  var l=pts[pts.length-1],cx=4+l[0]*(W-8)/(v.length-1),cy=H-4-(l[1]-lo)*(H-8)/rg;
  return '<svg width="'+W+'" height="'+H+'" viewBox="0 0 '+W+" "+H+'" role="img" aria-label="Trend 2022 to 2026"><polyline points="'+d+'" fill="none" stroke="var(--action)" stroke-width="1.5"/><circle cx="'+cx.toFixed(1)+'" cy="'+cy.toFixed(1)+'" r="2.5" fill="var(--action)"/></svg>';
}
/* one row per measure, one column per year, YoY under each value */
function trendTable(rows,note){
  var h='<div class="scroll sp12"><table><thead><tr><th>Measure</th>'+YRS.map(function(y){return '<th style="text-align:right">'+y+"</th>"}).join("")+'<th style="text-align:right">2022 to 2026</th><th>Trend</th></tr></thead><tbody>';
  rows.forEach(function(r){
    var v=r.v;
    h+='<tr><td><b>'+esc(r.l)+"</b>"+(r.d?'<br><span class="mute">'+esc(r.d)+"</span>":"")+"</td>"+
      v.map(function(x,i){
        var p=i?(r.abs?(v[i-1]==null||x==null?null:Math.round(100*(x-v[i-1]))/100):yoy(v[i-1],x)):null;
        return '<td class="n">'+(x==null?"\u2014":(r.f?r.f(x):IN(x)))+(p==null?"":'<br><span class="mute">'+(r.abs?(p>0?"+":(p<0?"\u2212":""))+Math.abs(p)+" pts":yoyTxt(p))+"</span>")+"</td>";
      }).join("")+
      '<td class="n">'+(function(){var a=v[0],b=v[v.length-1];if(r.abs){var q=a==null||b==null?null:Math.round(100*(b-a))/100;return q==null?"\u2014":(q>0?"+":(q<0?"\u2212":""))+Math.abs(q)+" pts"}var p=yoy(a,b);return p==null?"\u2014":yoyTxt(p)})()+"</td><td>"+spark(v)+"</td></tr>";
  });
  return h+"</tbody></table></div>"+(note||"");
}
function col(list,k){return YRS.map(function(y){var r=srow(list,y);return r?r[k]:null})}
function pctV(a,b){return a.map(function(x,i){return x==null||b[i]==null?null:Math.round(1000*x/b[i])/10})}
function src(t){return '<p class="src">Sources: '+t.src.map(function(s){return '<a href="'+esc(s[1])+'" target="_blank" rel="noopener">'+esc(s[0])+"</a>"}).join("")+"</p>"}
function glance(){
  var S=D.stats,N=S.tables[0].rows,JM=S.tables[1].rows,JA=S.tables[2].rows,mb=S.seats.mbbs.rows,jo=S.seats.josaa.rows;
  function tile(l,cur,prev,sub,fmtf){var p=yoy(prev,cur);return {l:l,v:(fmtf||IN)(cur),s:(p==null?"":"vs 2025: "+yoyTxt(p)+(sub?". ":""))+(sub||"")}}
  var n=srow(N,"2026"),n5=srow(N,"2025"),m=srow(mb,"2026"),m5=srow(mb,"2025"),jm=srow(JM,"2026"),jm5=srow(JM,"2025"),ja=srow(JA,"2026"),ja5=srow(JA,"2025"),j=srow(jo,"2026"),j5=srow(jo,"2025");
  var jt=j.iit+j.nit+j.iiit+j.gfti,jt5=j5.iit+j5.nit+j5.iiit+j5.gfti;
  var perM=n.appeared/m.total,perM5=n5.appeared/m5.total,perI=ja.appeared/j.iit,perI5=ja5.appeared/j5.iit;
  var r1=function(x){return String(Math.round(x))};
  return "<h2>Latest year at a glance</h2><p class=\"mute\">The 2026 exams, with the change from 2025 in each tile. The tables below show all five years side by side.</p>"+
   '<h2 class="sp24" style="font-size:18px">NEET UG 2026 and MBBS seats 2026-27</h2><div class="sp12">'+statGrid([
    tile("NEET UG 2026, appeared",n.appeared,n5.appeared,"of "+IN(n.registered)+" registered"),
    tile("MBBS seats 2026-27, all",m.total,m5.total,IN(m.govt)+" government, "+IN(m.pvt)+" private"),
    tile("NEET UG 2026, appeared per MBBS seat",perM,perM5,"all seats",r1),
    tile("NEET UG 2026, appeared per government seat",n.appeared/m.govt,n5.appeared/m5.govt,"government colleges only",r1)
   ],4)+"</div>"+
   '<h2 class="sp24" style="font-size:18px">JEE 2026 and JoSAA seats 2026</h2><div class="sp12">'+statGrid([
    tile("JEE Main 2026, registered",jm.registered,jm5.registered,"each student counted once"),
    tile("JEE Advanced 2026, appeared",ja.appeared,ja5.appeared,IN(ja.qualified)+" qualified"),
    tile("JoSAA seats 2026, all",jt,jt5,"IIT "+IN(j.iit)+" (incl. 125 at IISc), NIT "+IN(j.nit)+", IIIT "+IN(j.iiit)+", GFTI "+IN(j.gfti)),
    tile("JEE Advanced 2026, appeared per IIT seat",perI,perI5,IN(j.iit)+" IIT seats",r1)
   ],4)+"</div>";
}

function seatStates(){
  var M=D.mbbs_states;
  return "<h2>MBBS seats by state, government and private, "+esc(M.year)+"</h2><p class=\"mute\">Where the seats are, split between government and private colleges. Candidates per seat divides NEET UG 2026 appeared (by the state the student registered in) by the seats in that state. It is a rough guide only, because many students study outside their home state.</p>"+
   '<div class="set sp12"><label>Seat count<select id="snap">'+opt([["lat",M.labels.lat],["ini",M.labels.ini]],SS.snap)+"</select></label></div>"+
   '<div id="seatOut" class="sp12"></div>';
}
function appearedFor(name){
  var a=0;
  D.states.rows.forEach(function(r){
    if(r.s===name||(name==="Dadra & Nagar Haveli"&&r.s==="Daman & Diu"))a+=r.y["2026"][1];
  });
  return a;
}
function seatTable(){
  var M=D.mbbs_states,k=SS.snap,R=M.rows.slice().sort(function(a,b){return (b[k][0]+b[k][1])-(a[k][0]+a[k][1])});
  var T=M.totals[k],all=T[0]+T[1],max=R[0][k][0]+R[0][k][1];
  var h='<div class="scroll"><table><thead><tr><th>State or UT</th><th style="text-align:right">Government seats</th><th style="text-align:right">Private seats</th><th style="text-align:right">All seats</th><th style="text-align:right">Private share</th><th style="text-align:right">Share of India</th><th style="text-align:right">NEET 2026 appeared per seat</th><th class="barcol"><span class="mute">Government and private</span></th></tr></thead><tbody>';
  R.forEach(function(r){
    var g=r[k][0],p=r[k][1],t=g+p,ap=appearedFor(r.s);
    h+="<tr><td>"+esc(r.s)+'</td><td class="n">'+IN(g)+'</td><td class="n">'+IN(p)+'</td><td class="n">'+IN(t)+'</td><td class="n">'+PCT(p,t)+'</td><td class="n">'+PCT(t,all)+'</td><td class="n">'+(ap?(Math.round(10*ap/t)/10):"\u2014")+'</td><td class="barcol"><span style="display:flex;height:10px;width:'+Math.max(3,Math.round(100*t/max))+'%" aria-hidden="true"><span style="flex:'+g+';background:var(--action)"></span><span style="flex:'+p+';background:color-mix(in srgb,var(--action) 30%,var(--surface))"></span></span></td></tr>';
  });
  h+='<tr><td><b>All India (listed colleges)</b></td><td class="n"><b>'+IN(T[0])+'</b></td><td class="n"><b>'+IN(T[1])+'</b></td><td class="n"><b>'+IN(all)+'</b></td><td class="n"><b>'+PCT(T[1],all)+'</b></td><td class="n">100%</td><td class="n"></td><td></td></tr>';
  h+='</tbody></table></div><p class="mute sp12">Bar: dark part is government seats, light part is private seats. '+esc(M.note)+"</p>"+src(M);
  $("seatOut").innerHTML=h;
}

function instTable(list,total,label){
  var max=list[0].seats;
  return '<div class="scroll sp12"><table><thead><tr><th>'+label+'</th><th>Place</th><th>State</th><th style="text-align:right">Seats 2026</th><th style="text-align:right">Share of all JoSAA seats</th><th class="barcol"><span class="mute">Seats</span></th></tr></thead><tbody>'+
   list.map(function(r){return "<tr><td>"+esc(r.n)+"</td><td>"+esc(r.p||"")+"</td><td>"+esc(r.s)+'</td><td class="n">'+IN(r.seats)+'</td><td class="n">'+(Math.round(1000*r.seats/total)/10)+'%</td><td class="barcol"><span class="cell-bar" style="width:'+Math.max(2,Math.round(100*r.seats/max))+'%" aria-hidden="true"></span></td></tr>'}).join("")+"</tbody></table></div>";
}
function instBlock(){
  var J=D.josaa_institutes,T=J.totals,all=D.stats.seats.josaa.rows.filter(function(r){return r.y==="2026"})[0];
  var tot=all.iit+all.nit+all.iiit+all.gfti;
  var iits=J.iit.concat([{n:"IISc Bengaluru",p:J.iisc_place,s:"Karnataka",seats:J.iisc}]);
  var h="<h2>Seats in each IIT and NIT, 2026</h2><p class=\"mute\">JoSAA 2026 seats by institute. IITs fill through JEE Advanced rank, NITs through JEE Main rank. In NITs about half the seats go to students from the NIT's own state.</p>"+
   '<h2 class="sp24" style="font-size:18px">IITs: '+IN(T.iit)+" seats in 23 IITs, plus "+IN(J.iisc)+" at IISc</h2>"+instTable(iits.slice().sort(function(a,b){return b.seats-a.seats}),tot,"Institute")+
   '<p class="mute sp12">'+esc(J.note_iit)+"</p>"+
   '<h2 class="sp24" style="font-size:18px">NITs: about '+IN(T.nit_listed)+" seats listed of "+IN(T.nit_official)+"</h2>"+instTable(J.nit,tot,"Institute")+
   '<p class="mute sp12">'+esc(J.note_nit)+"</p><p class=\"mute sp12\">"+esc(J.note_iiit)+"</p>"+src(J);
  return h;
}

function cutoffBlock(){
  var C=D.cutoffs;
  var f1=function(x){return String(x)};
  var nr=[
    {l:"General and EWS, 50th percentile",d:"Lowest qualifying mark out of 720",v:C.neet.gen,f:f1},
    {l:"OBC, SC and ST, 40th percentile",d:"Lowest qualifying mark out of 720",v:C.neet.obc,f:f1}
  ];
  var jm=C.jeemain.rows.map(function(r){return{l:r[0],d:"Percentile",v:r.slice(1),f:function(x){return x.toFixed(2)},abs:true}});
  var ja=[
    {l:"Common rank list (open)",d:"Minimum aggregate marks out of 360",v:C.jeeadv.crl,f:f1},
    {l:"OBC-NCL and EWS",d:"Minimum aggregate marks out of 360",v:C.jeeadv.obc,f:f1},
    {l:"SC, ST and disability lists",d:"Minimum aggregate marks out of 360",v:C.jeeadv.sc,f:f1},
    {l:"Minimum in each subject, common list",d:"Out of 120 per subject",v:C.jeeadv.crl_subj,f:f1}
  ];
  return "<h2>Qualifying cut-offs, 2022 to 2026</h2><p class=\"mute\">The cut-off is the line you must clear to qualify. It is not the cut-off for a seat. The small figure under each number is the change from the year before.</p>"+
   '<h2 class="sp24" style="font-size:18px">NEET UG qualifying marks</h2>'+trendTable(nr,'<p class="mute sp12">'+esc(C.neet.note)+"</p>"+src(C.neet))+
   '<h2 class="sp24" style="font-size:18px">JEE Main cut-off for JEE Advanced (percentile)</h2>'+trendTable(jm,'<p class="mute sp12">'+esc(C.jeemain.note)+"</p>"+src(C.jeemain))+
   '<h2 class="sp24" style="font-size:18px">JEE Advanced qualifying marks</h2>'+trendTable(ja,'<p class="mute sp12">'+esc(C.jeeadv.note)+"</p>"+src(C.jeeadv));
}
function neetBlock(){
  var S=D.stats,N=S.tables[0],mb=S.seats.mbbs,M=mb.rows;
  var reg=col(N.rows,"registered"),app=col(N.rows,"appeared"),q=col(N.rows,"qualified"),tot=col(M,"total"),gv=col(M,"govt"),pv=col(M,"pvt");
  var rows=[
    {l:"Registered",d:"Filled the form",v:reg},
    {l:"Appeared",d:"Sat the exam",v:app},
    {l:"Qualified",d:"Above the cut-off, not a seat",v:q},
    {l:"Qualified of appeared",d:"Qualified divided by appeared",v:pctV(q,app),f:function(x){return x+"%"}},
    {l:"MBBS seats, all",d:"Health Ministry total",v:tot},
    {l:"MBBS seats, government",d:"2022 and 2023: about, single source",v:gv},
    {l:"MBBS seats, private",d:"Split not found for 2022 and 2023",v:pv},
    {l:"Appeared per MBBS seat",d:"All seats",v:app.map(function(a,i){return tot[i]?Math.round(a/tot[i]):null}),f:function(x){return String(x)}},
    {l:"Appeared per government seat",d:"Government seats only",v:app.map(function(a,i){return gv[i]?Math.round(a/gv[i]):null}),f:function(x){return String(x)}}
  ];
  return "<h2>NEET UG and MBBS seats, 2022 to 2026</h2><p class=\"mute\">Each year's NEET is matched with the MBBS seats of the session that follows it (2022 with 2022-23, and so on). The small figure under each number is the change from the year before.</p>"+
    trendTable(rows,'<p class="mute sp12">'+esc(N.note)+" "+esc(mb.note)+"</p>"+src(N)+src(mb));
}
function jeeBlock(){
  var S=D.stats,JM=S.tables[1],JA=S.tables[2],jo=S.seats.josaa,O=jo.rows;
  var reg=col(JM.rows,"registered"),s1=col(JM.rows,"s1"),s2=col(JM.rows,"s2"),ar=col(JA.rows,"registered"),aa=col(JA.rows,"appeared"),aq=col(JA.rows,"qualified");
  var iit=col(O,"iit"),nit=col(O,"nit"),iiit=col(O,"iiit"),gf=col(O,"gfti"),tot=iit.map(function(_,i){return iit[i]+nit[i]+iiit[i]+gf[i]});
  var rows=[
    {l:"JEE Main, registered",d:"Each student counted once",v:reg},
    {l:"JEE Main, Session 1 appeared",v:s1},
    {l:"JEE Main, Session 2 appeared",v:s2},
    {l:"JEE Advanced, registered",v:ar},
    {l:"JEE Advanced, appeared",d:"Both papers",v:aa},
    {l:"JEE Advanced, qualified",d:"Eligible for IIT counselling",v:aq},
    {l:"IIT seats",d:"Through JoSAA",v:iit},
    {l:"NIT seats",v:nit},
    {l:"IIIT seats",v:iiit},
    {l:"GFTI seats",d:"Other government institutes",v:gf},
    {l:"All JoSAA seats",v:tot},
    {l:"JEE Main registered per seat",d:"All JoSAA seats",v:reg.map(function(r,i){return Math.round(10*r/tot[i])/10}),f:function(x){return String(x)}},
    {l:"JEE Advanced appeared per IIT seat",v:aa.map(function(a,i){return Math.round(10*a/iit[i])/10}),f:function(x){return String(x)}}
  ];
  return "<h2>JEE and IIT, NIT, IIIT seats, 2022 to 2026</h2><p class=\"mute\">JEE Main 2022 was held in June and July, so its two sessions are not comparable with later years. The small figure under each number is the change from the year before.</p>"+
    trendTable(rows,'<p class="mute sp12">'+esc(JM.note)+" "+esc(JA.note)+" "+esc(jo.note)+"</p>"+src(JM)+src(JA)+src(jo));
}
function stateRow(name){var r=null;D.states.rows.forEach(function(x){if(x.s===name)r=x});return r}
function sum(year,i){var t=0;D.states.rows.forEach(function(x){t+=x.y[year][i]});return t}
function placeTable(s){
  var P=D.mbbs_places,L=P.states[s];if(!L)return"";
  var tg=0,tp=0,tn=0;L.forEach(function(x){tg+=x[1];tp+=x[2];tn+=x[3]});
  var mx=Math.max.apply(null,L.map(function(x){return x[1]+x[2]}));
  return '<h2 class="sp24" style="font-size:18px">MBBS seats by district in '+esc(s)+'</h2><p class="mute sp12">'+esc(P.note)+"</p>"+
   '<div class="scroll sp12"><table><thead><tr><th>District</th><th>Towns in the NMC list</th><th style="text-align:right">Colleges</th><th style="text-align:right">Government seats</th><th style="text-align:right">Private seats</th><th style="text-align:right">All seats</th><th>Share</th></tr></thead><tbody>'+
   L.map(function(x){var t=x[1]+x[2];return "<tr><td>"+((x[0].indexOf("Not given")===0||x[0].indexOf("not identified")>0)?'<span class="mute">'+esc(x[0])+"</span>":"<b>"+esc(x[0])+"</b>")+'</td><td class="mute">'+esc(x[4])+'</td><td class="n">'+x[3]+'</td><td class="n">'+IN(x[1])+'</td><td class="n">'+IN(x[2])+'</td><td class="n">'+IN(t)+'</td><td><span class="cell-bar"><span class="barcol" style="width:'+Math.round(100*t/mx)+'%"></span></span></td></tr>'}).join("")+
   '<tr><td><b>Total</b></td><td></td><td class="n"><b>'+tn+'</b></td><td class="n"><b>'+IN(tg)+'</b></td><td class="n"><b>'+IN(tp)+'</b></td><td class="n"><b>'+IN(tg+tp)+"</b></td><td></td></tr></tbody></table></div>"+src(P);
}
function stateOut(){
  var r=stateRow(SS.state),T=D.states.rows.filter(function(x){return x.s.indexOf("Others")<0});
  var y1="2025",y2="2026",a=r.y[y1],b=r.y[y2];
  var rank=T.slice().sort(function(p,q){return q.y[y2][0]-p.y[y2][0]}).map(function(x){return x.s}).indexOf(SS.state)+1;
  function chg(p,q){return p?((q>=p?"+":"")+(Math.round(1000*(q-p)/p)/10)+"%"):"\u2014"}
  var rows2=[
    ["Registered","Filled in the NEET UG form",IN(a[0]),IN(b[0]),chg(a[0],b[0])],
    ["Appeared","Sat the exam",IN(a[1]),IN(b[1]),chg(a[1],b[1])],
    ["Qualified","Scored at or above the cut-off; eligible for counselling, not a seat",IN(a[2]),IN(b[2]),chg(a[2],b[2])],
    ["Qualified of appeared","Qualified divided by appeared",PCT(a[2],a[1]),PCT(b[2],b[1]),""],
    ["Share of India, registered","This state's share of all registrations",PCT(a[0],sum(y1,0)),PCT(b[0],sum(y2,0)),""]
  ];
  var ms=null;D.mbbs_states.rows.forEach(function(x){if(x.s===SS.state)ms=x});
  var mrows="";
  if(ms){
    var g=ms.lat[0],p=ms.lat[1],ap=appearedFor(SS.state);
    mrows='<h2 class="sp24" style="font-size:18px">MBBS seats in '+esc(SS.state)+", "+esc(D.mbbs_states.year)+'</h2><div class="sp12">'+statGrid([
      {l:"Government seats",v:IN(g),s:"NMC list, 21-11-2026"},
      {l:"Private seats",v:IN(p),s:PCT(p,g+p)+" of the state's seats"},
      {l:"All MBBS seats",v:IN(g+p),s:PCT(g+p,D.mbbs_states.totals.lat[0]+D.mbbs_states.totals.lat[1])+" of India's listed seats"},
      {l:"NEET UG 2026 appeared per seat",v:ap?String(Math.round(10*ap/(g+p))/10):"\u2014",s:"students registered here, seats here"}
    ],4)+"</div>"+placeTable(SS.state);
  }else{
    mrows='<p class="mute sp12">No MBBS college is listed in '+esc(SS.state)+" for 2026-27.</p>";
  }
  var h='<p class="sp12"><b>'+esc(SS.state)+"</b> ranks "+rank+" of "+T.length+" states and UTs by NEET UG "+y2+" registrations.</p>"+
   '<div class="scroll sp12"><table><thead><tr><th>Measure</th><th>What it means</th><th style="text-align:right">NEET UG '+y1+'</th><th style="text-align:right">NEET UG '+y2+'</th><th style="text-align:right">Change</th></tr></thead><tbody>'+
   rows2.map(function(r){return "<tr><td><b>"+esc(r[0])+'</b></td><td class="mute">'+esc(r[1])+'</td><td class="n">'+r[2]+'</td><td class="n">'+r[3]+'</td><td class="n">'+r[4]+"</td></tr>"}).join("")+"</tbody></table></div>";
  h+=mrows;
  var st=D.exams.filter(function(x){return x.scope==="state"&&x.state===SS.state});
  h+='<h2 class="sp24" style="font-size:18px">Entrance exams from '+esc(SS.state)+"</h2>";
  if(st.length){
    h+='<div class="scroll sp12"><table><thead><tr><th>Exam</th><th>Meant for</th><th>Registration</th><th>Exam date</th><th>Status</th></tr></thead><tbody>'+st.map(function(x){var s=status(x);
      return '<tr class="go sel" data-id="'+esc(x.id)+'"><td>'+exLink(x)+'<br><span class="mute">'+esc(x.b)+"</span></td><td>"+meant(x)+"</td><td>"+esc(x.reg)+"</td><td>"+esc(x.ex)+"</td><td>"+tag(s.t,tagCls(s.k))+"</td></tr>";
    }).join("")+"</tbody></table></div>";
  }else{
    h+='<p class="sp12">No state-level exam from '+esc(SS.state)+" is on the list yet. Its students use the all-India exams on the Exams page.</p>";
  }
  h+='<p class="mute sp12">All-India exams (NEET, JEE, CUET and the rest) are open to students from every state.</p>';
  $("stateOut").innerHTML=h;wire();
}
function allStates(){
  var y=SS.ayear,T=D.states.rows.slice().sort(function(a,b){return b.y[y][0]-a.y[y][0]}),max=T[0].y[y][0];
  var h='<div class="scroll sp12"><table><thead><tr><th>State</th><th style="text-align:right">Registered '+y+'</th><th style="text-align:right">Appeared '+y+'</th><th style="text-align:right">Qualified '+y+'</th><th style="text-align:right">Qualified of appeared</th><th class="barcol"><span class="mute">Registered</span></th></tr></thead><tbody>';
  T.forEach(function(r){var v=r.y[y];
    h+="<tr><td>"+esc(r.s)+'</td><td class="n">'+IN(v[0])+'</td><td class="n">'+IN(v[1])+'</td><td class="n">'+IN(v[2])+'</td><td class="n">'+PCT(v[2],v[1])+'</td><td class="barcol"><span class="cell-bar" style="width:'+Math.max(2,Math.round(100*v[0]/max))+'%" aria-hidden="true"></span></td></tr>';
  });
  h+="</tbody></table></div>";
  h+='<p class="mute sp12">'+esc(D.states.note)+" The state rows add up to the national totals. State-wise JEE Main candidate counts were not in the sources I checked (NTA publishes state-wise toppers, not candidate volumes).</p>";
  h+='<p class="src">Sources: '+D.states.src.map(function(s){return '<a href="'+esc(s[1])+'" target="_blank" rel="noopener">'+esc(s[0])+"</a>"}).join("")+"</p>";
  $("allStates").innerHTML=h;
}

/* ---------- 4. which route fits ---------- */
function routeHtml(){
  var C=D.careers,h="";
  h+=band("<h2>Choose the route that fits the student</h2>"+
   '<div class="two sp12"><div class="confirm"><b>NEET suits a student who</b><ul><li>loves biology and human care</li><li>can study long hours, consistently</li><li>handles emotional pressure</li><li>has a family that can support them until about 35</li></ul><p class="mute sp12">NEET allows unlimited attempts.</p></div>'+
   '<div class="confirm"><b>JEE suits a student who</b><ul><li>likes Maths and problem solving</li><li>wants to start earning early</li><li>can keep upgrading skills</li><li>likes innovation and technology</li></ul><p class="mute sp12">JEE Main can be attempted in three consecutive years.</p></div></div>'+
   '<div class="confirm sp12"><b>Rule of thumb</b><ul><li>What subject excites the child naturally?</li><li>Can the family support this path, emotionally and financially?</li><li>Is the child choosing this willingly?</li><li>NEET is not better, and JEE is not easier.</li></ul></div>');
  h+=band("<h2>Biology without Maths: other careers</h2><p class=\"mute\">Fields and roles are from the workbook. The entrance route column is a general guide, so check each college.</p>"+
   '<div class="scroll sp12"><table><thead><tr><th>Field</th><th>Courses</th><th>Where it can lead</th><th>Usual entrance route</th></tr></thead><tbody>'+C.cats.map(function(c){
    return "<tr><td><b>"+esc(c.cat)+"</b></td><td>"+esc(c.opts.join(", "))+"</td><td>"+esc(c.lead)+"</td><td>"+esc(c.route)+"</td></tr>";
   }).join("")+"</tbody></table></div>"+
   '<div class="confirm sp12"><b>Points in the notes, not verified</b><ul>'+C.claims.map(function(c){return "<li>"+esc(c)+"</li>"}).join("")+"</ul></div>");
  return h;
}

/* ---------- 5. colleges ---------- */
function testChips(r){
  if(!r.t.length&&!r.ex.length)return tag("Test not noted","tag bad");
  var out=[];
  r.t.forEach(function(t){
    var dup=r.ex.some(function(id){var x=exById(id);return x&&x.n.toLowerCase().indexOf(t.toLowerCase().split(" ")[0])===0});
    if(!dup)out.push(tag(t,r.tv==="check"?"tag":"tag ok"));
  });
  r.ex.forEach(function(id){var x=exById(id);if(x)out.push('<a href="#/exam/'+esc(id)+'">'+esc(x.n)+"</a>")});
  return out.join(" ")+(r.tv==="check"?'<span class="mute" style="display:block;margin-top:6px">Usual route. Not yet checked on the college\'s own page.</span>':"");
}
function collegesPage(){
  var K=D.colleges,rowsAll=K.rows;
  var noted=rowsAll.filter(function(r){return r.t.length||r.ex.length}).length;
  var h=header("Colleges to look at","Your own shortlist, grouped by field. Each card shows what you noted, with the exam linked where the page has it.","colleges");
  h+=band(statGrid([
    {l:"Colleges and options",v:String(rowsAll.length),s:"in your shortlist"},
    {l:"Entrance test noted",v:String(noted),s:"with an exam or a note"},
    {l:"Test still to find",v:String(rowsAll.length-noted),s:"no test in your sheet",bad:rowsAll.length-noted>0},
    {l:"Fields",v:String(K.fields.length),s:"see the chips below"}
  ])+'<p class="mute sp12">Sit before the boards (from your sheet): '+esc(K.before_boards)+'. See <a href="#/before-boards">Before the boards</a> for dates.</p>');
  h+=band('<h2>Which exam gets me into this college?</h2><p class="mute">Type a college name, such as CECRI, NIT Surathkal, IIT Madras, IISER Pune or a medical college. It covers '+IN(D.college_index.rows.length)+' institutes and the cards below.</p>'+
    '<div class="set"><label>College name<input id="fq" type="search" placeholder="Start typing a college name" autocomplete="off"></label></div><div id="fout" class="sp12"></div>');
  h+=band('<div class="set"><label>Search<input id="cq" type="search" placeholder="College, course or test" value="'+esc(CF.q)+'"></label></div>'+
    '<div class="act sp12" id="cchips" role="group" aria-label="Filter by field"></div>'+
    '<label class="chk"><input type="checkbox" id="cgap"'+(CF.gap?" checked":"")+"> Show only colleges with no test noted yet</label>"+
    '<div id="cout" class="sp12"></div>');
  h+=footer();
  $("app").innerHTML=h;wire();
  $("fq").oninput=function(){findOut(this.value)};
  $("cq").oninput=function(){CF.q=this.value;collegeOut()};
  $("cgap").onchange=function(){CF.gap=this.checked;collegeOut()};
  collegeOut();
}
function findOut(q){
  var o=$("fout"),CI=D.college_index;q=(q||"").trim().toLowerCase();
  if(q.length<2){o.innerHTML="";return}
  var toks=q.split(/\s+/);
  function hit(s){s=s.toLowerCase();return toks.every(function(t){return s.indexOf(t)>=0})}
  var res=[];
  CI.rows.forEach(function(r){
    if(!hit(r.n+" "+r.s+" "+(r.p||"")))return;
    var K=CI.kinds[r.k],route=typeof K.r==="string"?K.r:K.r[r.m]||"";
    res.push({n:r.n,w:(r.p?r.p+", ":"")+r.s,c:K.course+(r.seats?" ("+IN(r.seats)+" seats)":""),ex:K.ex,r:route,u:r.k==="cecri"?"check":""});
  });
  D.colleges.rows.forEach(function(r){
    if(!hit(r.c+" "+r.t.join(" ")))return;
    if(res.some(function(z){return z.n.toLowerCase().indexOf(r.c.toLowerCase().split(" ")[0])===0&&z.n.toLowerCase()===r.c.toLowerCase()}))return;
    res.push({n:r.c,w:r.loc||"From your shortlist",c:r.p.map(function(p){return p[0]}).join(", "),ex:r.ex,t:r.t,r:r.n||"",u:r.tv==="check"?"check":""});
  });
  if(!res.length){o.innerHTML='<p class="sp12">No college matches. The list covers the medical colleges, IITs, NITs, IISERs and the cards below. A college that is not here has not been added yet.</p>';return}
  var shown=res.slice(0,30);
  o.innerHTML='<div class="scroll"><table><thead><tr><th>College</th><th>Course</th><th>Exam to get in</th><th>How the seats are filled</th></tr></thead><tbody>'+
   shown.map(function(z){
     var ex=(z.ex||[]).map(function(id){var x=exById(id);return x?'<a href="#/exam/'+esc(id)+'">'+esc(x.n)+"</a>":""}).filter(Boolean).join("<br>");
     var tt=(z.t||[]).filter(function(t){return !(z.ex||[]).some(function(id){var x=exById(id);return x&&x.n.toLowerCase().indexOf(t.toLowerCase().split(" ")[0])===0})}).map(function(t){return esc(t)}).join("<br>");
     return "<tr><td><b>"+esc(z.n)+'</b><br><span class="mute">'+esc(z.w)+"</span></td><td>"+esc(z.c)+"</td><td>"+(ex+(ex&&tt?"<br>":"")+tt||'<span class="mute">Not noted</span>')+'</td><td class="mute">'+esc(z.r)+(z.u?" Not yet checked on the college's own page.":"")+"</td></tr>";
   }).join("")+"</tbody></table></div>"+(res.length>30?'<p class="mute sp12">Showing 30 of '+res.length+". Type more of the name to narrow it down.</p>":"")+
   '<p class="mute sp12">'+esc(CI.note)+"</p>";
}
var GF="All";
function generalPage(){
  var G=D.general;
  var h=header("General","Plain answers to the questions that come up again and again: which route fits the student, who runs which exam, what qualified means, and how the routes differ for engineering, medical and other courses.","general");
  h+=band('<div class="act" id="gchips" role="group" aria-label="Filter by area"></div>');
  h+='<div id="groute"></div>'+band('<div id="gout"></div>');
  h+=footer();$("app").innerHTML=h;wire();generalOut();
}
function generalOut(){
  var G=D.general,chips=$("gchips");
  chips.innerHTML=["All","Which route fits"].concat(G.sections.map(function(s){return s.t})).map(function(f){
    return '<button type="button" class="'+(f===GF?"":"ghost")+'" data-f="'+esc(f)+'">'+esc(f)+"</button>";
  }).join("");
  chips.querySelectorAll("button").forEach(function(b){b.onclick=function(){GF=b.getAttribute("data-f");generalOut()}});
  var h="";
  $("groute").innerHTML=(GF==="All"||GF==="Which route fits")?routeHtml():"";
  G.sections.forEach(function(s){
    if(GF!=="All"&&GF!==s.t)return;
    h+='<h2 class="sp24">'+esc(s.t)+' <span class="mute">'+s.items.length+"</span></h2><div class=\"tiles sp12\">"+s.items.map(function(i){
      return '<div class="tile"><b>'+esc(i.q)+"</b>"+i.a.map(function(p){return '<p class="sp8">'+esc(p)+"</p>"}).join("")+
       (i.l.length?'<p class="sp8">'+i.l.map(function(l){return '<a href="'+esc(l[1])+'">'+esc(l[0])+"</a>"}).join(" &middot; ")+"</p>":"")+
       (i.v?'<p class="sp8">'+tag("Check","tag")+' <span class="mute">From my own knowledge or reports that differ. Confirm on the official page.</span></p>':"")+"</div>";
    }).join("")+"</div>";
  });
  $("gout").innerHTML=h+'<p class="mute sp12">'+esc(G.note)+"</p>";
}
function collegeOut(){
  var K=D.colleges,q=CF.q.toLowerCase();
  var chips=$("cchips");
  chips.innerHTML=["All"].concat(K.fields).map(function(f){
    return '<button type="button" class="'+(f===CF.field?"":"ghost")+'" data-f="'+esc(f)+'">'+esc(f)+"</button>";
  }).join("");
  chips.querySelectorAll("button").forEach(function(b){b.onclick=function(){CF.field=b.getAttribute("data-f");collegeOut()}});
  var h="",n=0;
  K.fields.forEach(function(f){
    if(CF.field!=="All"&&CF.field!==f)return;
    var list=K.rows.filter(function(r){
      if(r.f!==f)return false;
      if(CF.gap&&(r.t.length||r.ex.length))return false;
      if(q&&(r.c+" "+r.t.join(" ")+" "+r.n+" "+r.p.map(function(p){return p.join(" ")}).join(" ")).toLowerCase().indexOf(q)<0)return false;
      return true;
    });
    if(!list.length)return;
    n+=list.length;
    h+='<h2 class="sp24">'+esc(f)+' <span class="mute">'+list.length+"</span></h2>";
    h+='<div class="tiles sp12">'+list.map(function(r){
      var progs=r.p.length?'<ul class="progs">'+r.p.map(function(p){return "<li>"+esc(p[0])+(p[1]?' <span class="mute">'+esc(p[1])+"</span>":"")+"</li>"}).join("")+"</ul>":"";
      return '<div class="tile"><b>'+esc(r.c)+"</b>"+progs+'<p class="sp8">'+testChips(r)+"</p>"+(r.n?'<p class="mute sp8">'+esc(r.n)+"</p>":"")+(r.v?'<p class="sp8">'+tag("Checked","tag ok")+" "+esc(r.v.replace(/^Checked [^:]*:\s*/,""))+"</p>":"")+"</div>";
    }).join("")+"</div>";
  });
  $("cout").innerHTML=(h||'<p class="sp12">Nothing matches. Clear a filter.</p>')+'<p class="mute sp12">'+plural(n,"card")+" shown.</p>";
}

/* ---------- exam detail ---------- */
function actionText(x,s){
  var site=x.url?" on the official site":"";
  if(s.k==="urgent"||s.k==="open")return"Apply now"+site+". Registration: "+x.reg+". Keep Class 10 and 12 marksheets, ID, photo and signature ready.";
  if(s.k==="soon")return"Registration has not opened. "+x.reg+". Get marksheets, ID, photo and signature ready, and add a calendar reminder.";
  if(s.k==="closed")return"Registration is closed. Watch the official site for correction windows, admit cards and results.";
  if(s.k==="done")return"The exam is over. Next: result, counselling and seat allotment"+site+".";
  return"Wait for the official notification and check the site regularly.";
}
function detailPage(x){
  var s=status(x);
  var h=band('<div class="top"><div><p><a href="#/">&larr; All exams</a></p><h1 class="sp12">'+esc(x.n)+'</h1><p class="lead">'+esc(x.b)+" \u00b7 "+esc(x.f)+'</p><p class="sp12">'+scopeTag(x)+" "+confTag(x.conf)+'</p></div><button class="ghost" id="themeBtn" type="button">Theme: '+(getTheme()||"device")+"</button></div>"+
    '<div class="sp24">'+statGrid([
      {l:"Status",v:s.t,s:CONF[x.conf]||x.conf},
      {l:"Exam date",v:x.ex,s:""},
      {l:"Mode",v:x.m,s:""}
    ],3).replace(/<strong>/g,'<strong style="white-space:normal;font-size:20px">')+"</div>");
  h+=band('<div class="confirm"><b>What to do</b><p class="sp12">'+esc(actionText(x,s))+"</p></div>");
  h+=band("<h2>Key dates</h2>"+kv([["Registration",x.reg],["Exam date",x.ex],["Mode",x.m],["Conducted by",x.b],["Scope",x.scope==="state"?"State exam, "+x.state:SCOPE[x.scope]]]));
  h+=band("<h2>Pattern and marks</h2>"+(x.d?kv(x.d):'<div class="confirm sp12">Not yet researched. Check the official bulletin.</div>'));
  if(x.cmp)h+=band("<h2>Session 1 and Session 2</h2>"+'<div class="scroll sp12"><table><thead><tr><th></th><th>Session 1</th><th>Session 2</th></tr></thead><tbody>'+x.cmp.map(function(r){return'<tr><td class="k">'+esc(r[0])+"</td><td>"+esc(r[1])+"</td><td>"+esc(r[2])+"</td></tr>"}).join("")+"</tbody></table></div>");
  if(/^neet-ug/.test(x.id)){
    var mb=D.stats.seats.mbbs.rows.filter(function(r){return r.y==="2026"})[0],ml=D.mbbs_states.totals.lat;
    h+=band("<h2>MBBS seats, government and private</h2>"+statGrid([
      {l:"Government seats, 2026-27",v:IN(ml[0]),s:"NMC college list, 21-11-2026"},
      {l:"Private seats, 2026-27",v:IN(ml[1]),s:PCT(ml[1],ml[0]+ml[1])+" of the listed seats"},
      {l:"All MBBS seats (Health Ministry)",v:IN(mb.total),s:"includes AIIMS, JIPMER and similar"}
    ],3)+'<p class="sp12"><a href="#/statistics">See the split state by state and the five-year trend</a></p>');
  }
  if(x.courses){
    h+=band("<h2>Which courses need NEET UG</h2><p class=\"mute\">For MBBS, BDS and the AYUSH courses NEET is needed for the All India quota and for the state quota. I found no state that is exempt. Nursing and allied health courses are where states differ.</p>"+
     '<div class="scroll sp12"><table><thead><tr><th>Course</th><th>All India quota</th><th>State quota</th><th>Note</th></tr></thead><tbody>'+
     x.courses.map(function(r){return "<tr><td><b>"+esc(r[0])+"</b></td><td>"+esc(r[1])+"</td><td>"+esc(r[2])+'</td><td class="mute">'+esc(r[3])+"</td></tr>"}).join("")+"</tbody></table></div>"+src({src:x.courses_src}));
  }
  if(x.rounds){
    var R=x.rounds;
    h+=band("<h2>Counselling rounds</h2>"+
     '<div class="confirm"><b>This differs from state to state.</b><p class="sp12">The 15% All India quota is run by MCC on one national schedule. The 85% state quota and private seats are run by each state on its own dates, under its own round names and rules. Always follow your own state\'s notice, not the national dates.</p></div>'+
     '<h2 class="sp24" style="font-size:18px">MCC (All India quota)</h2><div class="scroll sp12"><table><thead><tr><th>Round</th><th>What happens</th><th>2026 dates</th></tr></thead><tbody>'+
     R.mcc.map(function(r){return "<tr><td><b>"+esc(r[0])+"</b></td><td>"+esc(r[1])+"</td><td>"+esc(r[2])+"</td></tr>"}).join("")+"</tbody></table></div>"+
     '<p class="mute sp12">'+esc(R.mcc_note)+"</p>"+
     '<h2 class="sp24" style="font-size:18px">MCC compared with the states</h2><div class="scroll sp12"><table><thead><tr><th></th><th>MCC</th><th>State counselling</th></tr></thead><tbody>'+
     R.diff.map(function(r){return '<tr><td class="k">'+esc(r[0])+"</td><td>"+esc(r[1])+'</td><td class="stt">'+esc(r[2])+"</td></tr>"}).join("")+"</tbody></table></div>"+
     '<h2 class="sp24" style="font-size:18px">Who runs the state rounds</h2><div class="scroll sp12"><table><thead><tr><th>State</th><th>Authority</th><th>Rounds</th><th>Note</th></tr></thead><tbody>'+
     R.states.map(function(r){return "<tr><td><b>"+esc(r[0])+"</b></td><td>"+esc(r[1])+"</td><td>"+(r[2]==="Not checked"?'<span class="mute">Not checked</span>':esc(r[2]))+'</td><td class="mute">'+esc(r[3])+"</td></tr>"}).join("")+"</tbody></table></div>"+
     '<p class="mute sp12">Round names are confirmed only for Karnataka and Maharashtra. For every other state, check the state notice before you assume the rounds match MCC.</p>'+src(R));
  }
  if(x.id==="iiser-iat-2027"){
    var I=D.iiser;
    h+=band("<h2>The seven IISERs</h2><p class=\"mute\">"+esc(I.channel)+"</p>"+
     '<div class="scroll sp12"><table><thead><tr><th>Institute</th><th>Place</th><th>State</th><th>Programmes</th><th style="text-align:right">Seats '+I.year+'</th></tr></thead><tbody>'+
     I.rows.map(function(r){return "<tr><td>"+esc(r.n)+"</td><td>"+esc(r.p)+"</td><td>"+esc(r.s)+"</td><td>"+esc(r.prog)+'</td><td class="n">'+IN(r.seats)+"</td></tr>"}).join("")+
     '<tr><td><b>All seven</b></td><td></td><td></td><td></td><td class="n"><b>'+IN(I.total)+"</b></td></tr></tbody></table></div>"+
     '<p class="mute sp12">'+esc(I.note)+"</p>"+src(I));
  }
  if(/^jee-(main|advanced)/.test(x.id)){
    var j=D.stats.seats.josaa.rows.filter(function(r){return r.y==="2026"})[0];
    h+=band("<h2>Seats through JoSAA, 2026</h2>"+statGrid([
      {l:"IIT seats",v:IN(j.iit),s:"23 IITs and IISc, through JEE Advanced"},
      {l:"NIT seats",v:IN(j.nit),s:"through JEE Main"},
      {l:"IIIT seats",v:IN(j.iiit),s:"through JEE Main"},
      {l:"Other GFTI seats",v:IN(j.gfti),s:"through JEE Main"}
    ],4)+'<p class="sp12"><a href="#/statistics">See the seats in each IIT and NIT</a></p>');
  }
  h+=band("<h2>Notes</h2><p>"+esc(x.note)+'</p><div class="act sp12">'+(x.url?'<a href="'+esc(x.url)+'" target="_blank" rel="noopener"><button type="button">Open the official site</button></a>':"")+(x.cal?'<button class="ghost" id="calBtn" type="button">Add key dates to calendar</button>':"")+"</div>");
  h+=footer();
  $("app").innerHTML=h;wire();
  var cb=$("calBtn");if(cb)cb.onclick=function(){ics(x)};
}

/* ---------- routing ---------- */
function route(){
  var hs=location.hash.replace(/^#\/?/,""),x=null,title="Entrance exams after Std 12";
  if(hs.indexOf("exam/")===0)x=exById(hs.slice(5));
  else if(hs&&!/^(before-boards|statistics|general|colleges)$/.test(hs))x=exById(hs);
  if(x){document.title=x.n+" \u00b7 "+title;detailPage(x)}
  else if(hs==="before-boards"){document.title="Before the boards \u00b7 "+title;beforePage()}
  else if(hs==="statistics"){document.title="Statistics \u00b7 "+title;statsPage()}
  else if(hs==="general"||hs==="guide"){document.title="General \u00b7 "+title;generalPage()}
  else if(hs==="colleges"){document.title="Colleges \u00b7 "+title;collegesPage()}
  else{document.title=title;examsPage()}
  window.scrollTo(0,0);
}
function fail(e){
  $("app").innerHTML=band('<div class="err"><b>The data could not be loaded.</b><p class="sp12">Open this page through its web address, not as a file. To test on your computer run <code>python3 -m http.server</code> in this folder and open <code>http://localhost:8000</code>. ('+esc(e&&e.message||e)+")</p></div>");
}
var names=["exams","stats","careers","colleges","states","meta","mbbs_states","josaa_institutes","iiser","cutoffs","mbbs_places","college_index","general"];
Promise.all(names.map(function(n){return fetch("data/"+n+".json",{cache:"no-cache"}).then(function(r){if(!r.ok)throw new Error(n+".json "+r.status);return r.json()})}))
 .then(function(a){names.forEach(function(n,i){D[n]=a[i]});window.addEventListener("hashchange",route);route()})
 .catch(fail);
})();
