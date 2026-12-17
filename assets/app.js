(function(){
"use strict";
var $=function(id){return document.getElementById(id)};
var esc=function(s){return String(s==null?"":s).replace(/[&<>"]/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]})};
var IN=function(n){return n==null?"\u2014":Number(n).toLocaleString("en-IN")};
var TODAY=(function(){var d=new Date();d.setHours(0,0,0,0);return d})();
var D={},F={field:"All",state:"all",mode:"all",bio:false,q:""};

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

function toast(msg){var t=$("toast");t.textContent=msg;clearTimeout(toast.h);toast.h=setTimeout(function(){t.textContent=""},3500)}

/* ---------- theme ---------- */
function getTheme(){try{return localStorage.getItem("theme")||""}catch(e){return""}}
function setTheme(v){
  var r=document.documentElement;
  if(v)r.setAttribute("data-theme",v);else r.removeAttribute("data-theme");
  try{if(v)localStorage.setItem("theme",v);else localStorage.removeItem("theme")}catch(e){}
}
function themeBtn(){
  var cur=getTheme()||"device";
  return '<button class="ghost" id="themeBtn" aria-label="Change theme">Theme: '+cur+"</button>";
}
function cycleTheme(){
  var order=["","light","dark"],cur=getTheme(),i=order.indexOf(cur);
  setTheme(order[(i+1)%3]);
  var b=$("themeBtn");if(b)b.textContent="Theme: "+(getTheme()||"device");
}
setTheme(getTheme());

/* ---------- calendar download ---------- */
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
function footer(){
  var m=D.meta||{};
  return band('<p class="mute">Exam data last researched '+esc(m.researched||"")+". Page rebuilt "+esc(m.built||"")+". Status and days left are worked out in your browser from today's date, so they are always current. Verify every date on the official site before you pay or apply.</p>"+
   '<p class="mute sp12">Course and career notes are from the family workbook and are not verified unless a row says so.</p>');
}

/* ---------- list view ---------- */
function exams(){return D.exams.map(function(x){return{x:x,s:status(x)}}).sort(function(a,b){return a.s.r-b.s.r})}
function listView(){
  var all=exams();
  var open=all.filter(function(i){return i.s.k==="open"||i.s.k==="urgent"}).length;
  var urgent=all.filter(function(i){return i.s.k==="urgent"}).length;
  var soon=all.filter(function(i){return i.s.k==="soon"&&i.s.r<=1030}).length;
  var h=band('<div class="top"><div><h1>Entrance exams after Std 12</h1><p class="lead">Dates, mode, pattern and marks for the 2027 admission cycle, with how many students sit the big three each year. Click any exam for its own page.</p></div>'+themeBtn()+"</div>"+
    '<div class="sp24">'+statGrid([
      {l:"Open now",v:String(open),s:"registration windows running"},
      {l:"Closing within 14 days",v:String(urgent),s:"apply first",bad:urgent>0},
      {l:"Opening within 30 days",v:String(soon),s:"get documents ready"},
      {l:"Exams tracked",v:String(all.length),s:"with their own pages"},
      {l:"Page rebuilt",v:(D.meta&&D.meta.built)?fmt(D.meta.built):"\u2014",s:"daily at 6 AM IST"}
    ])+"</div>");

  h+=band("<h2>Apply first</h2><p class=\"mute\">Open or opening within 30 days.</p>"+actionsTable(all));

  var fields=["All"],seen={};D.exams.forEach(function(x){if(!seen[x.f]){seen[x.f]=1;fields.push(x.f)}});
  function opt(a,cur){return a.map(function(o){var v=o[0],l=o[1];return '<option value="'+esc(v)+'"'+(v===cur?" selected":"")+">"+esc(l)+"</option>"}).join("")}
  h+=band("<h2>Find an exam</h2>"+
    '<div class="set sp12">'+
    '<label>Search<input id="q" type="search" placeholder="Exam, body or field" value="'+esc(F.q)+'"></label>'+
    '<label>Field<select id="fField">'+opt(fields.map(function(f){return[f,f]}),F.field)+"</select></label>"+
    '<label>Status<select id="fState">'+opt([["all","Any status"],["open","Open now"],["soon","Upcoming"],["closed","Closed or held"]],F.state)+"</select></label>"+
    '<label>Mode<select id="fMode">'+opt([["all","Any mode"],["online","Online"],["offline","Offline"],["hybrid","Mixed"],["tbd","Not confirmed"]],F.mode)+"</select></label>"+
    '<label class="chk" style="align-self:end"><input type="checkbox" id="fBio"'+(F.bio?" checked":"")+"> Biology (PCB) students only</label>"+
    "</div>"+
    '<div class="scroll sp12"><table><thead><tr><th>Exam</th><th>Field</th><th>Registration</th><th>Exam date</th><th>Mode</th><th>Status</th></tr></thead><tbody id="rows"></tbody></table></div>'+
    '<p class="mute sp12" id="count"></p>');

  h+=statsSection();
  h+=routeSection();
  h+=careersSection();
  h+=coursesSection();
  h+=band("<h2>Not yet researched</h2><p class=\"mute\">WBJEE, GUJCET, OJEE, ISI, CMI, NATA, AFCAT, INET, NCHM JEE, NPAT, Christ University, SEED, other state CETs, and state nursing and law CETs.</p>");
  h+=footer();
  $("app").innerHTML=h;
  bindList();rows();coursesRows();
}
function actionsTable(all){
  var hot=all.filter(function(i){return i.s.k==="urgent"||i.s.k==="open"||(i.s.k==="soon"&&i.s.r<=1030)}).slice(0,10);
  if(!hot.length)return '<p class="sp12">Nothing is open right now. Check back as notifications come out.</p>';
  return '<div class="scroll sp12"><table><thead><tr><th>Exam</th><th>Status</th><th>Registration</th></tr></thead><tbody>'+hot.map(function(i){
    return '<tr class="go" data-id="'+esc(i.x.id)+'"><td><a href="#/'+esc(i.x.id)+'">'+esc(i.x.n)+"</a></td><td>"+tag(i.s.t,tagCls(i.s.k))+"</td><td>"+esc(i.x.reg)+"</td></tr>";
  }).join("")+"</tbody></table></div>";
}
function rows(){
  var tb=$("rows");if(!tb)return;
  var q=F.q.toLowerCase(),n=0,h="";
  exams().forEach(function(i){
    var x=i.x,s=i.s;
    if(F.field!=="All"&&x.f!==F.field)return;
    if(F.state==="open"&&!(s.k==="open"||s.k==="urgent"))return;
    if(F.state==="soon"&&!(s.k==="soon"||s.k==="wait"))return;
    if(F.state==="closed"&&!(s.k==="closed"||s.k==="done"))return;
    if(F.mode!=="all"&&x.mk!==F.mode)return;
    if(F.bio&&!x.bio)return;
    if(q&&(x.n+" "+x.b+" "+x.f).toLowerCase().indexOf(q)<0)return;
    n++;
    h+='<tr class="go" data-id="'+esc(x.id)+'"><td><a href="#/'+esc(x.id)+'"><b>'+esc(x.n)+"</b></a><br><span class=\"mute\">"+esc(x.b)+"</span></td><td>"+esc(x.f)+"</td><td>"+esc(x.reg)+"</td><td>"+esc(x.ex)+"</td><td>"+esc(x.m)+"</td><td>"+tag(s.t,tagCls(s.k))+" "+confTag(x.conf)+"</td></tr>";
  });
  tb.innerHTML=h||'<tr><td colspan="6">No exam matches. Clear a filter.</td></tr>';
  $("count").textContent=plural(n,"exam")+" shown.";
}
function bindList(){
  $("themeBtn").onclick=cycleTheme;
  $("q").oninput=function(){F.q=this.value;rows()};
  $("fField").onchange=function(){F.field=this.value;rows()};
  $("fState").onchange=function(){F.state=this.value;rows()};
  $("fMode").onchange=function(){F.mode=this.value;rows()};
  $("fBio").onchange=function(){F.bio=this.checked;rows()};
  $("app").addEventListener("click",function(ev){
    var tr=ev.target.closest&&ev.target.closest("tr.go");
    if(tr&&ev.target.tagName!=="A")location.hash="#/"+tr.getAttribute("data-id");
  });
}

/* ---------- candidate numbers ---------- */
function statsSection(){
  var S=D.stats,se=S.seats,h="<h2>How many students sit these exams</h2><p class=\"mute\">Last five years. Counts are students, and a student who sits both JEE Main sessions is counted in each session.</p>";
  var neet=S.tables[0].rows,nl=neet[neet.length-1],ja=S.tables[2].rows,jl=ja.filter(function(r){return r.y==="2025"})[0];
  var perGovt=nl.appeared/se.mbbs_govt,perAll=nl.appeared/se.mbbs_total,perIit=jl.appeared/se.iit_seats;
  h+='<div class="sp12">'+statGrid([
    {l:"NEET UG "+nl.y+", appeared",v:IN(nl.appeared),s:"of "+IN(nl.registered)+" registered"},
    {l:"MBBS seats "+se.mbbs_year,v:IN(se.mbbs_total),s:IN(se.mbbs_govt)+" in government colleges"},
    {l:"Per government MBBS seat",v:"about "+Math.round(perGovt),s:"about "+Math.round(perAll)+" per seat counting private"},
    {l:"JEE Advanced "+jl.y+", appeared",v:IN(jl.appeared),s:IN(se.iit_seats)+" IIT seats, about "+Math.round(perIit)+" per seat"}
  ],4)+"</div>";
  h+='<p class="mute sp12">NEET candidates also compete for BDS, AYUSH, nursing and veterinary seats, so these ratios are a rough guide to competition, not the chance of getting a seat.</p>';
  S.tables.forEach(function(t){
    var max=0;t.rows.forEach(function(r){if(r[t.bar]>max)max=r[t.bar]});
    h+='<h2 class="sp24" style="font-size:18px">'+esc(t.title)+"</h2>";
    h+='<div class="scroll sp12"><table><thead><tr><th>Year</th>'+t.cols.map(function(c){return '<th class="n" style="text-align:right">'+esc(c[1])+"</th>"}).join("")+'<th class="barcol"><span class="mute">'+esc(t.cols.filter(function(c){return c[0]===t.bar})[0][1])+"</span></th></tr></thead><tbody>"+
      t.rows.map(function(r){
        var w=max?Math.max(2,Math.round(100*(r[t.bar]||0)/max)):0;
        return "<tr><td>"+esc(r.lab||r.y)+"</td>"+t.cols.map(function(c){return '<td class="n">'+IN(r[c[0]])+"</td>"}).join("")+'<td class="barcol"><span class="cell-bar" style="width:'+w+'%" aria-hidden="true"></span></td></tr>';
      }).join("")+"</tbody></table></div>";
    h+='<p class="mute sp12">'+esc(t.note)+'</p><p class="src">Sources: '+t.src.map(function(s){return '<a href="'+esc(s[1])+'" target="_blank" rel="noopener">'+esc(s[0])+"</a>"}).join("")+"</p>";
  });
  h+='<p class="src">Seat counts: '+esc(se.mbbs_src)+"; "+esc(se.iit_src)+". Sources disagree on MBBS totals for earlier years, so the table uses only the latest matrix.</p>";
  return band(h);
}

/* ---------- from the family notes ---------- */
function routeSection(){
  var h="<h2>Choose the route that fits the student</h2><p class=\"mute\">From the family workbook.</p>";
  h+='<div class="two sp12"><div class="confirm"><b>NEET suits a student who</b><ul><li>loves biology and human care</li><li>can study long hours, consistently</li><li>handles emotional pressure</li><li>has a family that can support them until about 35</li></ul><p class="mute sp12">NEET allows unlimited attempts.</p></div>'+
   '<div class="confirm"><b>JEE suits a student who</b><ul><li>likes Maths and problem solving</li><li>wants to start earning early</li><li>can keep upgrading skills</li><li>likes innovation and technology</li></ul><p class="mute sp12">JEE Main can be attempted in three consecutive years.</p></div></div>';
  h+='<div class="confirm sp12"><b>Rule of thumb</b><ul><li>What subject excites the child naturally?</li><li>Can the family support this path, emotionally and financially?</li><li>Is the child choosing this willingly?</li><li>NEET is not better, and JEE is not easier.</li></ul></div>';
  return band(h);
}
function careersSection(){
  var C=D.careers,h="<h2>Biology without Maths: other careers</h2><p class=\"mute\">Physics, Chemistry and Biology students are not limited to MBBS. Categories and roles are from the family workbook; the entrance route column is a general guide, so check each college.</p>";
  h+='<div class="scroll sp12"><table><thead><tr><th>Field</th><th>Courses</th><th>Where it can lead</th><th>Usual entrance route</th></tr></thead><tbody>'+C.cats.map(function(c){
    return "<tr><td><b>"+esc(c.cat)+"</b></td><td>"+esc(c.opts.join(", "))+"</td><td>"+esc(c.lead)+"</td><td>"+esc(c.route)+"</td></tr>";
  }).join("")+"</tbody></table></div>";
  h+='<div class="confirm sp12"><b>Points in the notes, not verified</b><ul>'+C.claims.map(function(c){return "<li>"+esc(c)+"</li>"}).join("")+"</ul></div>";
  return band(h);
}
function coursesSection(){
  var h="<h2>Courses and colleges to look at</h2><p class=\"mute\">Your own shortlist ("+D.courses.rows.length+" rows). Before the board exams, prepare for: "+esc(D.courses.before_boards)+". Blank cells are blank in your workbook.</p>";
  h+='<div class="set sp12"><label>Search the shortlist<input id="cq" type="search" placeholder="Course, college or test"></label></div>';
  h+='<div class="scroll sp12"><table><thead><tr><th>Course</th><th>College</th><th>Degree</th><th>Entrance test</th><th>Notes</th></tr></thead><tbody id="crows"></tbody></table></div><p class="mute sp12" id="ccount"></p>';
  return band(h);
}
function coursesRows(){
  var tb=$("crows");if(!tb)return;
  function draw(q){
    q=(q||"").toLowerCase();var n=0,h="";
    D.courses.rows.forEach(function(r){
      if(q&&(r.course+" "+r.college+" "+r.test+" "+r.note).toLowerCase().indexOf(q)<0)return;
      n++;h+="<tr><td>"+esc(r.course)+"</td><td>"+esc(r.college)+"</td><td>"+esc(r.degree)+"</td><td>"+esc(r.test)+"</td><td>"+esc(r.note)+"</td></tr>";
    });
    tb.innerHTML=h||'<tr><td colspan="5">Nothing matches.</td></tr>';
    $("ccount").textContent=plural(n,"row")+" shown.";
  }
  $("cq").oninput=function(){draw(this.value)};draw("");
}

/* ---------- detail view ---------- */
function actionText(x,s){
  var site=x.url?" on the official site":"";
  if(s.k==="urgent"||s.k==="open")return"Apply now"+site+". Registration: "+x.reg+". Keep Class 10 and 12 marksheets, ID, photo and signature ready.";
  if(s.k==="soon")return"Registration has not opened. "+x.reg+". Get marksheets, ID, photo and signature ready, and add a calendar reminder.";
  if(s.k==="closed")return"Registration is closed. Watch the official site for correction windows, admit cards and results.";
  if(s.k==="done")return"The exam is over. Next: result, counselling and seat allotment"+site+".";
  return"Wait for the official notification and check the site regularly.";
}
function detailView(x){
  var s=status(x);
  var h=band('<div class="top"><div><p><a href="#">&larr; All exams</a></p><h1 class="sp12">'+esc(x.n)+'</h1><p class="lead">'+esc(x.b)+" \u00b7 "+esc(x.f)+'</p></div>'+themeBtn()+"</div>"+
    '<div class="sp24">'+statGrid([
      {l:"Status",v:s.t,s:CONF[x.conf]||x.conf},
      {l:"Exam date",v:x.ex,s:""},
      {l:"Mode",v:x.m,s:""}
    ],3).replace(/<strong>/g,'<strong style="white-space:normal;font-size:20px">')+"</div>");
  h+=band('<div class="confirm"><b>What to do</b><p class="sp12">'+esc(actionText(x,s))+"</p></div>");
  h+=band("<h2>Key dates</h2>"+kv([["Registration",x.reg],["Exam date",x.ex],["Mode",x.m],["Conducted by",x.b]]));
  h+=band("<h2>Pattern and marks</h2>"+(x.d?kv(x.d):'<div class="confirm sp12">Not yet researched. Check the official bulletin.</div>'));
  if(x.cmp)h+=band("<h2>Session 1 and Session 2</h2>"+'<div class="scroll sp12"><table><thead><tr><th></th><th>Session 1</th><th>Session 2</th></tr></thead><tbody>'+x.cmp.map(function(r){return'<tr><td class="k">'+esc(r[0])+"</td><td>"+esc(r[1])+"</td><td>"+esc(r[2])+"</td></tr>"}).join("")+"</tbody></table></div>");
  h+=band("<h2>Notes</h2><p>"+esc(x.note)+'</p><div class="act sp12">'+(x.url?'<a href="'+esc(x.url)+'" target="_blank" rel="noopener"><button class="" type="button">Open the official site</button></a>':"")+(x.cal?'<button class="ghost" id="calBtn" type="button">Add key dates to calendar</button>':"")+"</div>");
  h+=footer();
  $("app").innerHTML=h;
  $("themeBtn").onclick=cycleTheme;
  var cb=$("calBtn");if(cb)cb.onclick=function(){ics(x)};
  window.scrollTo(0,0);
}

/* ---------- routing ---------- */
function route(){
  var hs=location.hash,x=null;
  if(hs.indexOf("#/")===0){var id=hs.slice(2);D.exams.forEach(function(e){if(e.id===id)x=e})}
  if(x){document.title=x.n+" \u00b7 Entrance exams after Std 12";detailView(x)}
  else{document.title="Entrance exams after Std 12";listView()}
}
function fail(e){
  $("app").innerHTML=band('<div class="err"><b>The data could not be loaded.</b><p class="sp12">Open this page through its web address, not as a file. To test on your computer run <code>python3 -m http.server</code> in this folder and open <code>http://localhost:8000</code>. ('+esc(e&&e.message||e)+")</p></div>");
}
var names=["exams","stats","careers","courses","meta"];
Promise.all(names.map(function(n){return fetch("data/"+n+".json",{cache:"no-cache"}).then(function(r){if(!r.ok)throw new Error(n+".json "+r.status);return r.json()})}))
 .then(function(a){names.forEach(function(n,i){D[n]=a[i]});window.addEventListener("hashchange",route);route()})
 .catch(fail);
})();
