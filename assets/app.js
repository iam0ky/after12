(function(){
"use strict";
var $=function(id){return document.getElementById(id)};
var esc=function(s){return String(s==null?"":s).replace(/[&<>"]/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]})};
var IN=function(n){return n==null?"\u2014":Number(n).toLocaleString("en-IN")};
var PCT=function(a,b){return b?Math.round(1000*a/b)/10+"%":"\u2014"};
var TODAY=(function(){var d=new Date();d.setHours(0,0,0,0);return d})();
var D={};
var F={field:"All",state:"all",mode:"all",scope:"all",bio:false,q:""};
var CF={field:"All",q:"",gap:false};
var SS={state:"Karnataka"};
var SCOPE={india:"All India",state:"State",uni:"University or private group"};

/* ---------- dates and status ---------- */
function pd(s){var p=s.split("-");return new Date(+p[0],+p[1]-1,+p[2])}
function dd(a,b){return Math.round((a-b)/86400000)}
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
var NAV=[["exams","Exams","#/"],["before","Before the boards","#/before-boards"],["stats","Statistics","#/statistics"],["guide","Which route fits","#/guide"],["colleges","Colleges","#/colleges"]];
function header(title,lead,page){
  var nav='<nav class="act sp24" aria-label="Sections">'+NAV.map(function(n){
    return '<button type="button" class="'+(n[0]===page?"":"ghost")+'" data-go="'+n[2]+'"'+(n[0]===page?' aria-current="page"':"")+">"+esc(n[1])+"</button>";
  }).join("")+"</nav>";
  return band('<div class="top"><div><h1>'+esc(title)+'</h1><p class="lead">'+esc(lead)+'</p></div><button class="ghost" id="themeBtn" type="button" aria-label="Change theme">Theme: '+(getTheme()||"device")+"</button></div>"+nav);
}
function footer(){
  var m=D.meta||{};
  return band('<p class="mute">Exam data last researched '+esc(m.researched||"")+". Page rebuilt "+esc(m.built||"")+". Status and days left are worked out in your browser from today's date, so they are always current. Verify every date on the official site before you pay or apply.</p>"+
   '<p class="mute sp12">Course, college and career notes are from the family workbook and are not verified unless a row says so.</p>');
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
  h+=band(statGrid([
    {l:"Open now",v:String(cnt(function(i){return i.s.k==="open"||i.s.k==="urgent"})),s:"registration windows running"},
    {l:"Closing within 14 days",v:String(cnt(function(i){return i.s.k==="urgent"})),s:"apply first",bad:cnt(function(i){return i.s.k==="urgent"})>0},
    {l:"Opening within 30 days",v:String(cnt(function(i){return i.s.k==="soon"&&i.s.r<=1030})),s:"get documents ready"},
    {l:"All-India exams",v:String(cnt(function(i){return i.x.scope!=="state"})),s:"open to every state"},
    {l:"State exams",v:String(cnt(function(i){return i.x.scope==="state"})),s:"by state of study"}
  ]));
  h+=band("<h2>Apply first</h2><p class=\"mute\">Open now, or opening within 30 days.</p>"+actionsTable(all));
  var fields=[["All","All"]],seen={};D.exams.forEach(function(x){if(!seen[x.f]){seen[x.f]=1;fields.push([x.f,x.f])}});
  h+=band("<h2>Find an exam</h2>"+
    '<div class="set sp12">'+
    '<label>Search<input id="q" type="search" placeholder="Exam, body, field or state" value="'+esc(F.q)+'"></label>'+
    '<label>Field<select id="fField">'+opt(fields,F.field)+"</select></label>"+
    '<label>Scope<select id="fScope">'+opt([["all","All India and state"],["india","All India only"],["state","State exams only"],["uni","University or private group"]],F.scope)+"</select></label>"+
    '<label>Status<select id="fState">'+opt([["all","Any status"],["open","Open now"],["soon","Upcoming"],["closed","Closed or held"]],F.state)+"</select></label>"+
    '<label>Mode<select id="fMode">'+opt([["all","Any mode"],["online","Online"],["offline","Offline"],["hybrid","Mixed"],["tbd","Not confirmed"]],F.mode)+"</select></label>"+
    '<label class="chk" style="align-self:end"><input type="checkbox" id="fBio"'+(F.bio?" checked":"")+"> Biology (PCB) students only</label>"+
    "</div>"+
    '<div class="scroll sp12"><table><thead><tr><th>Exam</th><th>Scope</th><th>Field</th><th>Registration</th><th>Exam date</th><th>Mode</th><th>Status</th></tr></thead><tbody id="rows"></tbody></table></div>'+
    '<p class="mute sp12" id="count"></p>');
  h+=band("<h2>Not yet researched</h2><p class=\"mute\">WBJEE (West Bengal), GUJCET (Gujarat), OJEE (Odisha), other state CETs, ISI, CMI, NATA, AFCAT, INET, NCHM JEE, NPAT, Christ University, SEED, and state nursing and law CETs.</p>");
  h+=footer();
  $("app").innerHTML=h;wire();rows();
  $("q").oninput=function(){F.q=this.value;rows()};
  $("fField").onchange=function(){F.field=this.value;rows()};
  $("fScope").onchange=function(){F.scope=this.value;rows()};
  $("fState").onchange=function(){F.state=this.value;rows()};
  $("fMode").onchange=function(){F.mode=this.value;rows()};
  $("fBio").onchange=function(){F.bio=this.checked;rows()};
}
function actionsTable(all){
  var hot=all.filter(function(i){return i.s.k==="urgent"||i.s.k==="open"||(i.s.k==="soon"&&i.s.r<=1030)}).slice(0,10);
  if(!hot.length)return '<p class="sp12">Nothing is open right now. Check back as notifications come out.</p>';
  return '<div class="scroll sp12"><table><thead><tr><th>Exam</th><th>Scope</th><th>Status</th><th>Registration</th></tr></thead><tbody>'+hot.map(function(i){
    return '<tr class="go'+(i.x.scope==="state"?" sel":"")+'" data-id="'+esc(i.x.id)+'"><td>'+exLink(i.x)+"</td><td>"+scopeTag(i.x)+"</td><td>"+tag(i.s.t,tagCls(i.s.k))+"</td><td>"+esc(i.x.reg)+"</td></tr>";
  }).join("")+"</tbody></table></div>";
}
function rows(){
  var tb=$("rows");if(!tb)return;
  var q=F.q.toLowerCase(),n=0,h="";
  exams().forEach(function(i){
    var x=i.x,s=i.s;
    if(F.field!=="All"&&x.f!==F.field)return;
    if(F.scope!=="all"&&x.scope!==F.scope)return;
    if(F.state==="open"&&!(s.k==="open"||s.k==="urgent"))return;
    if(F.state==="soon"&&!(s.k==="soon"||s.k==="wait"))return;
    if(F.state==="closed"&&!(s.k==="closed"||s.k==="done"))return;
    if(F.mode!=="all"&&x.mk!==F.mode)return;
    if(F.bio&&!x.bio)return;
    if(q&&(x.n+" "+x.b+" "+x.f+" "+(x.state||"")).toLowerCase().indexOf(q)<0)return;
    n++;
    h+='<tr class="go'+(x.scope==="state"?" sel":"")+'" data-id="'+esc(x.id)+'"><td><a href="#/exam/'+esc(x.id)+'"><b>'+esc(x.n)+'</b></a><br><span class="mute">'+esc(x.b)+"</span></td><td>"+scopeTag(x)+"</td><td>"+esc(x.f)+"</td><td>"+esc(x.reg)+"</td><td>"+esc(x.ex)+"</td><td>"+esc(x.m)+"</td><td>"+tag(s.t,tagCls(s.k))+" "+confTag(x.conf)+"</td></tr>";
  });
  tb.innerHTML=h||'<tr><td colspan="7">No exam matches. Clear a filter.</td></tr>';
  $("count").textContent=plural(n,"exam")+" shown.";
  wire();
}

/* ---------- 2. before the boards ---------- */
function beforePage(){
  var B=D.meta.boards,bs=pd(B.start),all=exams();
  var held=all.filter(function(i){return i.x.e&&pd(i.x.e)<bs}).sort(function(a,b){return pd(a.x.e)-pd(b.x.e)});
  var apply=all.filter(function(i){
    var x=i.x;return x.c&&pd(x.c)<bs&&(!x.e||pd(x.e)>=bs)&&i.s.k!=="closed"&&i.s.k!=="done";
  }).sort(function(a,b){return pd(a.x.c)-pd(b.x.c)});
  var ahead=held.filter(function(i){return i.s.k!=="done"}).length;
  var h=header("Before the board exams","Exams you can sit, and forms you must file, before "+B.name+" starts on "+fmt(B.start)+".","before");
  h+=band(statGrid([
    {l:"Days to the boards",v:String(Math.max(0,dd(bs,TODAY))),s:B.name+", "+fmt(B.start)},
    {l:"Exams before the boards",v:String(held.length),s:"held between now and then, or already held"},
    {l:"Still ahead",v:String(ahead),s:"not yet taken"},
    {l:"Forms to file first",v:String(apply.length),s:"close before the boards",bad:apply.length>0}
  ])+'<p class="mute sp12">'+esc(B.note)+"</p>");
  h+=band("<h2>Exams held before the boards</h2><p class=\"mute\">Your workbook's list: NIT (JEE Main), UCEED, CLAT, NLU Delhi (AILET), NIFT. NID DAT prelims and SLAT also fall here.</p>"+
    '<div class="scroll sp12"><table><thead><tr><th>Exam date</th><th>Exam</th><th>Scope</th><th>Mode</th><th>Status</th></tr></thead><tbody>'+held.map(function(i){
      return '<tr class="go'+(i.x.scope==="state"?" sel":"")+'" data-id="'+esc(i.x.id)+'"><td class="n" style="text-align:left">'+(i.x.e?esc(fmt(i.x.e)):"")+"</td><td>"+exLink(i.x)+'<br><span class="mute">'+esc(i.x.f)+"</span></td><td>"+scopeTag(i.x)+"</td><td>"+esc(i.x.m)+"</td><td>"+tag(i.s.t,tagCls(i.s.k))+"</td></tr>";
    }).join("")+"</tbody></table></div>");
  h+=band("<h2>Forms to file before the boards</h2><p class=\"mute\">The exam is after the boards, but registration closes before "+esc(fmt(B.start))+". Dates marked Expected are projections.</p>"+
    (apply.length?'<div class="scroll sp12"><table><thead><tr><th>Registration closes</th><th>Exam</th><th>Scope</th><th>Exam date</th><th>Status</th></tr></thead><tbody>'+apply.map(function(i){
      return '<tr class="go'+(i.x.scope==="state"?" sel":"")+'" data-id="'+esc(i.x.id)+'"><td>'+esc(fmt(i.x.c))+(i.x.approx?" "+tag("Expected"):"")+"</td><td>"+exLink(i.x)+"</td><td>"+scopeTag(i.x)+"</td><td>"+esc(i.x.ex)+"</td><td>"+tag(i.s.t,tagCls(i.s.k))+"</td></tr>";
    }).join("")+"</tbody></table></div>":'<p class="sp12">Nothing is waiting.</p>'));
  h+=footer();
  $("app").innerHTML=h;wire();
}

/* ---------- 3. statistics ---------- */
function statsPage(){
  var S=D.stats,se=S.seats;
  var neet=S.tables[0].rows,nl=neet[neet.length-1],ja=S.tables[2].rows,jl=ja.filter(function(r){return r.y==="2025"})[0];
  var h=header("Statistics","How many students sit NEET, JEE Main and JEE Advanced, last five years, and how that looks in each state.","stats");
  var perGovt=nl.appeared/se.mbbs_govt,perAll=nl.appeared/se.mbbs_total,perIit=jl.appeared/se.iit_seats;
  h+=band("<h2>Competition at a glance</h2>"+'<div class="sp12">'+statGrid([
    {l:"NEET UG "+nl.y+", appeared",v:IN(nl.appeared),s:"of "+IN(nl.registered)+" registered"},
    {l:"MBBS seats "+se.mbbs_year,v:IN(se.mbbs_total),s:IN(se.mbbs_govt)+" in government colleges"},
    {l:"Per government MBBS seat",v:"about "+Math.round(perGovt),s:"about "+Math.round(perAll)+" per seat counting private"},
    {l:"JEE Advanced "+jl.y+", appeared",v:IN(jl.appeared),s:IN(se.iit_seats)+" IIT seats, about "+Math.round(perIit)+" per seat"}
  ],4)+'</div><p class="mute sp12">NEET candidates also compete for BDS, AYUSH, nursing and veterinary seats, so these ratios are a rough guide to competition, not the chance of getting a seat.</p>');
  h+=band("<h2>By state</h2><p class=\"mute\">NEET UG "+D.states.year+" registrations, appearances and qualifiers for each state, with the state's own entrance exams.</p>"+
    '<div class="set sp12"><label>State<select id="sState">'+opt(D.states.rows.filter(function(r){return r.s.indexOf("Others")<0}).map(function(r){return[r.s,r.s]}),SS.state)+"</select></label></div>"+
    '<div id="stateOut" class="sp24"></div>');
  h+=band("<h2>All states</h2>"+allStatesTable());
  var tabs="<h2>Year by year, all India</h2>";
  S.tables.forEach(function(t){
    var max=0;t.rows.forEach(function(r){if(r[t.bar]>max)max=r[t.bar]});
    tabs+='<h2 class="sp24" style="font-size:18px">'+esc(t.title)+"</h2>";
    tabs+='<div class="scroll sp12"><table><thead><tr><th>Year</th>'+t.cols.map(function(c){return '<th style="text-align:right">'+esc(c[1])+"</th>"}).join("")+'<th class="barcol"><span class="mute">'+esc(t.cols.filter(function(c){return c[0]===t.bar})[0][1])+"</span></th></tr></thead><tbody>"+
      t.rows.map(function(r){
        var w=max?Math.max(2,Math.round(100*(r[t.bar]||0)/max)):0;
        return "<tr><td>"+esc(r.lab||r.y)+"</td>"+t.cols.map(function(c){return '<td class="n">'+IN(r[c[0]])+"</td>"}).join("")+'<td class="barcol"><span class="cell-bar" style="width:'+w+'%" aria-hidden="true"></span></td></tr>';
      }).join("")+"</tbody></table></div>";
    tabs+='<p class="mute sp12">'+esc(t.note)+'</p><p class="src">Sources: '+t.src.map(function(s){return '<a href="'+esc(s[1])+'" target="_blank" rel="noopener">'+esc(s[0])+"</a>"}).join("")+"</p>";
  });
  tabs+='<p class="src">Seat counts: '+esc(se.mbbs_src)+"; "+esc(se.iit_src)+". Sources disagree on MBBS totals for earlier years, so only the latest matrix is used.</p>";
  h+=band(tabs);
  h+=footer();
  $("app").innerHTML=h;wire();
  $("sState").onchange=function(){SS.state=this.value;stateOut()};
  stateOut();
}
function stateRow(name){var r=null;D.states.rows.forEach(function(x){if(x.s===name)r=x});return r}
function stateOut(){
  var r=stateRow(SS.state),T=D.states.rows.filter(function(x){return x.s.indexOf("Others")<0}),tot={reg:0,app:0,qual:0};
  D.states.rows.forEach(function(x){tot.reg+=x.reg;tot.app+=x.app;tot.qual+=x.qual});
  var rank=T.slice().sort(function(a,b){return b.reg-a.reg}).map(function(x){return x.s}).indexOf(SS.state)+1;
  var chg=r.reg25?Math.round(1000*(r.reg-r.reg25)/r.reg25)/10:0;
  var h=statGrid([
    {l:"NEET UG "+D.states.year+", registered",v:IN(r.reg),s:"rank "+rank+" of "+T.length+", "+PCT(r.reg,tot.reg)+" of India"},
    {l:"Appeared",v:IN(r.app),s:PCT(r.app,r.reg)+" of those registered"},
    {l:"Qualified",v:IN(r.qual),s:PCT(r.qual,r.app)+" of those who appeared"},
    {l:"Change in registrations",v:(chg>0?"+":"")+chg+"%",s:"from "+IN(r.reg25)+" in 2025"}
  ],4);
  var st=D.exams.filter(function(x){return x.scope==="state"&&x.state===SS.state});
  h+='<h2 class="sp24" style="font-size:18px">Entrance exams from '+esc(SS.state)+"</h2>";
  if(st.length){
    h+='<div class="scroll sp12"><table><thead><tr><th>Exam</th><th>Field</th><th>Registration</th><th>Exam date</th><th>Status</th></tr></thead><tbody>'+st.map(function(x){var s=status(x);
      return '<tr class="go sel" data-id="'+esc(x.id)+'"><td>'+exLink(x)+'<br><span class="mute">'+esc(x.b)+"</span></td><td>"+esc(x.f)+"</td><td>"+esc(x.reg)+"</td><td>"+esc(x.ex)+"</td><td>"+tag(s.t,tagCls(s.k))+"</td></tr>";
    }).join("")+"</tbody></table></div>";
  }else{
    h+='<p class="sp12">No state-level exam from '+esc(SS.state)+" is on the list yet. Its students use the all-India exams on the Exams page. State CETs still to research are listed there.</p>";
  }
  h+='<p class="mute sp12">All-India exams (NEET, JEE, CUET and the rest) are open to students from every state.</p>';
  $("stateOut").innerHTML=h;wire();
}
function allStatesTable(){
  var T=D.states.rows.slice().sort(function(a,b){return b.reg-a.reg}),max=T[0].reg;
  var h='<div class="scroll sp12"><table><thead><tr><th>State</th><th style="text-align:right">Registered</th><th style="text-align:right">Appeared</th><th style="text-align:right">Qualified</th><th style="text-align:right">Qualified of appeared</th><th class="barcol"><span class="mute">Registered</span></th></tr></thead><tbody>';
  T.forEach(function(r){
    h+="<tr><td>"+esc(r.s)+'</td><td class="n">'+IN(r.reg)+'</td><td class="n">'+IN(r.app)+'</td><td class="n">'+IN(r.qual)+'</td><td class="n">'+PCT(r.qual,r.app)+'</td><td class="barcol"><span class="cell-bar" style="width:'+Math.max(2,Math.round(100*r.reg/max))+'%" aria-hidden="true"></span></td></tr>';
  });
  h+="</tbody></table></div>";
  h+='<p class="mute sp12">'+esc(D.states.note)+" The state rows add up to the national totals. State-wise JEE Main candidate counts were not in the sources I checked (NTA publishes state-wise toppers, not candidate volumes), so only NEET is shown by state.</p>";
  h+='<p class="src">Sources: '+D.states.src.map(function(s){return '<a href="'+esc(s[1])+'" target="_blank" rel="noopener">'+esc(s[0])+"</a>"}).join("")+"</p>";
  return h;
}

/* ---------- 4. which route fits ---------- */
function guidePage(){
  var C=D.careers;
  var h=header("Which route fits","The NEET versus JEE questions, and what Physics, Chemistry and Biology students can do besides MBBS. From the family workbook.","guide");
  h+=band("<h2>Choose the route that fits the student</h2>"+
   '<div class="two sp12"><div class="confirm"><b>NEET suits a student who</b><ul><li>loves biology and human care</li><li>can study long hours, consistently</li><li>handles emotional pressure</li><li>has a family that can support them until about 35</li></ul><p class="mute sp12">NEET allows unlimited attempts.</p></div>'+
   '<div class="confirm"><b>JEE suits a student who</b><ul><li>likes Maths and problem solving</li><li>wants to start earning early</li><li>can keep upgrading skills</li><li>likes innovation and technology</li></ul><p class="mute sp12">JEE Main can be attempted in three consecutive years.</p></div></div>'+
   '<div class="confirm sp12"><b>Rule of thumb</b><ul><li>What subject excites the child naturally?</li><li>Can the family support this path, emotionally and financially?</li><li>Is the child choosing this willingly?</li><li>NEET is not better, and JEE is not easier.</li></ul></div>');
  h+=band("<h2>Biology without Maths: other careers</h2><p class=\"mute\">Fields and roles are from the workbook. The entrance route column is a general guide, so check each college.</p>"+
   '<div class="scroll sp12"><table><thead><tr><th>Field</th><th>Courses</th><th>Where it can lead</th><th>Usual entrance route</th></tr></thead><tbody>'+C.cats.map(function(c){
    return "<tr><td><b>"+esc(c.cat)+"</b></td><td>"+esc(c.opts.join(", "))+"</td><td>"+esc(c.lead)+"</td><td>"+esc(c.route)+"</td></tr>";
   }).join("")+"</tbody></table></div>"+
   '<div class="confirm sp12"><b>Points in the notes, not verified</b><ul>'+C.claims.map(function(c){return "<li>"+esc(c)+"</li>"}).join("")+"</ul></div>");
  h+=footer();
  $("app").innerHTML=h;wire();
}

/* ---------- 5. colleges ---------- */
function testChips(r){
  if(!r.t.length&&!r.ex.length)return tag("Test not noted","tag bad");
  var out=[];
  r.t.forEach(function(t){out.push(tag(t,"tag ok"))});
  r.ex.forEach(function(id){var x=exById(id);if(x)out.push('<a href="#/exam/'+esc(id)+'">'+esc(x.n)+"</a>")});
  return out.join(" ");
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
  h+=band('<div class="set"><label>Search<input id="cq" type="search" placeholder="College, course or test" value="'+esc(CF.q)+'"></label></div>'+
    '<div class="act sp12" id="cchips" role="group" aria-label="Filter by field"></div>'+
    '<label class="chk"><input type="checkbox" id="cgap"'+(CF.gap?" checked":"")+"> Show only colleges with no test noted yet</label>"+
    '<div id="cout" class="sp12"></div>');
  h+=footer();
  $("app").innerHTML=h;wire();
  $("cq").oninput=function(){CF.q=this.value;collegeOut()};
  $("cgap").onchange=function(){CF.gap=this.checked;collegeOut()};
  collegeOut();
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
      return '<div class="tile"><b>'+esc(r.c)+"</b>"+progs+'<p class="sp8">'+testChips(r)+"</p>"+(r.n?'<p class="mute sp8">'+esc(r.n)+"</p>":"")+(r.v?'<p class="sp8">'+tag("Checked","tag ok")+" "+esc(r.v.replace(/^Checked 14 Dec 2026:\s*/,""))+"</p>":"")+"</div>";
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
  h+=band("<h2>Notes</h2><p>"+esc(x.note)+'</p><div class="act sp12">'+(x.url?'<a href="'+esc(x.url)+'" target="_blank" rel="noopener"><button type="button">Open the official site</button></a>':"")+(x.cal?'<button class="ghost" id="calBtn" type="button">Add key dates to calendar</button>':"")+"</div>");
  h+=footer();
  $("app").innerHTML=h;wire();
  var cb=$("calBtn");if(cb)cb.onclick=function(){ics(x)};
}

/* ---------- routing ---------- */
function route(){
  var hs=location.hash.replace(/^#\/?/,""),x=null,title="Entrance exams after Std 12";
  if(hs.indexOf("exam/")===0)x=exById(hs.slice(5));
  else if(hs&&!/^(before-boards|statistics|guide|colleges)$/.test(hs))x=exById(hs);
  if(x){document.title=x.n+" \u00b7 "+title;detailPage(x)}
  else if(hs==="before-boards"){document.title="Before the boards \u00b7 "+title;beforePage()}
  else if(hs==="statistics"){document.title="Statistics \u00b7 "+title;statsPage()}
  else if(hs==="guide"){document.title="Which route fits \u00b7 "+title;guidePage()}
  else if(hs==="colleges"){document.title="Colleges \u00b7 "+title;collegesPage()}
  else{document.title=title;examsPage()}
  window.scrollTo(0,0);
}
function fail(e){
  $("app").innerHTML=band('<div class="err"><b>The data could not be loaded.</b><p class="sp12">Open this page through its web address, not as a file. To test on your computer run <code>python3 -m http.server</code> in this folder and open <code>http://localhost:8000</code>. ('+esc(e&&e.message||e)+")</p></div>");
}
var names=["exams","stats","careers","colleges","states","meta"];
Promise.all(names.map(function(n){return fetch("data/"+n+".json",{cache:"no-cache"}).then(function(r){if(!r.ok)throw new Error(n+".json "+r.status);return r.json()})}))
 .then(function(a){names.forEach(function(n,i){D[n]=a[i]});window.addEventListener("hashchange",route);route()})
 .catch(fail);
})();
