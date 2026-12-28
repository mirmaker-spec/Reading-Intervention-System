let CATS,ORDER,ACTIVITIES,db,me=null,page="home",arg=null,current;
const $=s=>document.querySelector(s),app=$("#app");
const esc=s=>String(s).replace(/[&<>"']/g,c=>`&#${c.charCodeAt(0)};`);
const toast=m=>{const t=$("#toast");t.textContent=m;t.style.display="block";setTimeout(()=>t.style.display="none",2500)};
async function load(){const d=await api("state");db=d;me=d.me;CATS=d.CATS;ORDER=Object.keys(CATS);ACTIVITIES=d.activities}
const mine=id=>db.attempts.filter(a=>a.pid===id);
const avg=l=>l.length?Math.round(l.reduce((s,a)=>s+a.score,0)/l.length):0;
function go(p,a=null){page=p;arg=a;render();scrollTo(0,0)}
const table=(h,rows)=>rows.length?`<div class="scroll"><table><tr>${h.map(x=>`<th>${x}</th>`).join("")}</tr>${rows.map(r=>`<tr>${r.map(x=>`<td>${x}</td>`).join("")}</tr>`).join("")}</table></div>`:"<p>No records yet. Complete an activity to see it here.</p>";
const history=list=>table(["Date","Activity","Score","Right / wrong","Attempt","Status","Recommendation"],[...list].reverse().map(a=>[a.date,`${CATS[a.cat][0]} (${a.aid})`,a.score+"%",`${a.correct} / ${a.wrong}`,a.attempt,a.status,a.rec.type]));
const bars=list=>ORDER.map(c=>{const v=avg(list.filter(a=>a.cat===c));return `<p>${CATS[c][0]}: ${v}%</p><div class="bar"><i style="width:${v}%"></i></div>`}).join("");
const chart=list=>list.length<2?"<p>The progress line appears after two attempts.</p>":`<svg viewBox="-5 -5 310 110" width="100%" role="img" aria-label="Scores over time"><path d="M0 0H300M0 50H300M0 100H300" stroke="#dde4ea"/><polyline fill="none" stroke="#2f6fb0" stroke-width="3" points="${list.map((a,i)=>`${i*300/(list.length-1)},${100-a.score}`).join(" ")}"/></svg><small>Oldest to newest, 0 to 100%</small>`;
const stats=l=>`<div class="grid">${l.map(([t,v])=>`<div class="box">${t}<span class="num">${v}</span></div>`).join("")}</div>`;
const recBox=(r,btn)=>r?`<div class="box"><h3>${r.type}</h3><p><b>${CATS[r.cat][0]}</b>, activity ${r.activity}</p><p>${r.reason} Previous score: ${r.score}%.</p>${btn?`<button onclick="go('quiz','${r.activity}')">Continue learning</button>`:""}</div>`:`<div class="box"><h3>Start here</h3><p>Try Huruf dan Vokal first.</p>${btn?`<button onclick="go('quiz','L1')">Continue learning</button>`:""}</div>`;
const cards=()=>`<div class="grid">${ORDER.map(c=>`<button class="cat" onclick="go('list','${c}')" ${locked(c)?"disabled":""}><span>${locked(c)?"🔒":CATS[c][1]}</span>${CATS[c][0]}</button>`).join("")}</div>`;

const views={
home(){
  if(me.role==="pupil"){const l=mine(me.id);return `<h1>Hai, ${esc(me.name)}! 👋</h1>${recBox(l.at(-1)?.rec,true)}${cards()}<p></p>${stats([["Completed",l.length],["Latest score",l.length?l.at(-1).score+"%":"-"],["Average",avg(l)+"%"]])}<div class="box">${history(l.slice(-3))}</div>`}
  const ps=pupils(),all=db.attempts.filter(a=>ps.some(p=>p.id===a.pid)),need=ps.filter(p=>mine(p.id).at(-1)?.score<db.rules.mastery);
  return `<h1>Teacher dashboard</h1>${stats([["Pupils",ps.length],["Completed activities",all.length],["Average score",avg(all)+"%"],["Need more practice",need.length]])}<div class="box"><h3>Performance by skill</h3>${bars(all)}</div><div class="box"><h3>Class progress</h3>${chart(all)}</div><div class="box"><h3>Recommended interventions</h3>${table(["Pupil","Action","Skill"],need.map(p=>{const r=mine(p.id).at(-1).rec;return [esc(p.name),r.type,CATS[r.cat][0]]}))}</div><div class="box"><h3>Recent activity</h3>${table(["Pupil","Skill","Score","Date"],all.slice(-5).reverse().map(a=>[esc(db.users.find(u=>u.id===a.pid).name),CATS[a.cat][0],a.score+"%",a.date]))}</div>`;
},
list(){return `<h1>Reading activities</h1>${(arg?[arg]:ORDER).map(c=>`<div class="box"><h3>${CATS[c].join(" ")}</h3>${ACTIVITIES.filter(a=>a.cat===c).map(a=>me.role==="pupil"?`<button onclick="go('quiz','${a.id}')" ${a.locked?"disabled":""}>${a.locked?"🔒 ":""}${a.title}</button> `:`<p>${a.id}: ${a.title} (${a.q.length} questions)</p>`).join("")}</div>`).join("")}`},
quiz(){
  const act=ACTIVITIES.find(a=>a.id===arg);current=act;
  return `<h1>${act.title}</h1><p class="q">🦉 Tap one answer, then Next!</p><form onsubmit="submitQuiz(event)">${act.q.map(([q,o],i)=>`<fieldset class="box opts" ${i?"hidden":""}><legend class="q">⭐ ${i+1} / ${act.q.length}</legend><p class="ask">${q}</p><button type="button" class="say" onclick="say(this.previousElementSibling.textContent)">🔊 Dengar</button>${o.split("|").sort(()=>Math.random()-.5).map(x=>`<label><input type="radio" name="q${i}" value="${x}">${x}</label>`).join("")}</fieldset>`).join("")}<button type="button" id="next" class="big" onclick="nextQ()">Next ➡️</button><button id="send" class="big" hidden>🚀 Send my answers</button></form>`;
},
result(){const {a,answers}=arg;return `<div class="stars">${"⭐".repeat(a.correct)||"🌱"}</div><h1>${a.score>=db.rules.mastery?"Syabas! 🌟":"Cuba lagi, you can do it! 💪"}</h1>${stats([["Score",a.score+"%"],["Correct",a.correct],["Incorrect",a.wrong]])}<div class="box">${answers.map(([q,pick,right])=>`<p class="${pick===right?"ok":"bad"}">${pick===right?"✔":"✘"} ${q} You chose: ${pick}${pick===right?"":`. Answer: ${right}`}</p>`).join("")}</div>${recBox(a.rec,true)}`},
progress(){const l=mine(me.id);return `<h1>My progress</h1><div class="box">${bars(l)}</div><div class="box">${chart(l)}</div>`},
recs(){return `<h1>Recommended for you</h1>${recBox(mine(me.id).at(-1)?.rec,true)}`},
history(){return `<h1>Activity history</h1><div class="box">${history(mine(me.id))}</div>`},
pupils(){const p=pupils().find(x=>x.id===arg)||{};return `<h1>Pupil management</h1><form class="box" onsubmit="savePupil(event)"><h3>${p.id?"Edit "+esc(p.name):"Add pupil"}</h3>${[["name","Full name"],["username","Username"],["password","Password"],["cls","Class"],["id","Pupil ID"]].map(([k,t])=>`<label>${t}<input name="${k}" value="${esc(p[k]||"")}" type="${k==="password"?"password":"text"}" ${k==="id"&&p.id?"readonly":""} ${k==="password"&&p.id?'placeholder="Leave blank to keep"':"required"}></label>`).join("")}<button>Save pupil</button> ${p.id?`<button type="button" onclick="go('pupils')">Cancel</button>`:""}</form><div class="box"><input placeholder="Search name or ID" aria-label="Search pupils" oninput="filterRows(this.value)">${table(["ID","Name","Class","Actions"],pupils().map(x=>[esc(x.id),esc(x.name),esc(x.cls),`<button onclick="go('pupils','${esc(x.id)}')">Edit</button> <button onclick="openReport('${esc(x.id)}')">View report</button>`]))}</div>`},
reports(){return `<h1>Progress reports</h1><div class="box">${table(["Pupil","Attempts","Average",""],pupils().map(p=>[esc(p.name),mine(p.id).length,avg(mine(p.id))+"%",`<button onclick="openReport('${esc(p.id)}')">View report</button>`]))}</div>`},
report(){
  const p=pupils().find(x=>x.id===arg.id),all=mine(p.id),l=all.filter(a=>!arg.cat||a.cat===arg.cat);
  return `<h1>${esc(p.name)}</h1><p>ID ${esc(p.id)}, class ${esc(p.cls)}, username ${esc(p.username)}, current level ${p.skillLevel}. Report generated ${new Date().toLocaleDateString("en-GB")}</p>${stats([["Activities completed",new Set(all.map(a=>a.aid)).size],["Attempts",all.length],["Average score",avg(all)+"%"]])}<div class="box">${bars(all)}</div>${recBox(all.at(-1)?.rec)}<div class="box"><label>Filter by skill<select onchange="go('report',{id:arg.id,cat:this.value})"><option value="">All skills</option>${ORDER.map(c=>`<option value="${c}" ${arg.cat===c?"selected":""}>${CATS[c][0]}</option>`).join("")}</select></label>${chart(l)}${history(l)}</div><div class="box"><h3>Teacher notes and learning difficulties</h3><textarea id="note" rows="3">${esc(p.note)}</textarea><p>${esc(p.note)}</p><button onclick="saveNote()">Save note</button> <button onclick="print()">Print / save PDF</button></div>`;
},
rules(){return `<h1>Recommendation rules</h1><form class="box" onsubmit="saveRules(event)">${[["low","Repeat if score is below (%)"],["mastery","Mastery score (%)"],["repeat","Low attempts before going back a level"]].map(([k,t])=>`<label>${t}<input type="number" name="${k}" min="1" max="100" value="${db.rules[k]}" required></label>`).join("")}<p>These are project demonstration rules, not official IPP2M criteria.</p><button>Save rules</button></form><button onclick="resetData()">Reset demo data</button>`}
};
const pupils=()=>db.users;
const locked=c=>ACTIVITIES.find(a=>a.cat===c).locked;
async function openReport(id){await api("report",{id});go("report",{id})}

function render(){
  const nav=$("#nav");
  if(!me){nav.innerHTML="";app.innerHTML=`<form class="box login" onsubmit="login(event)"><div class="owl">🦉</div><h1>Jom Baca!</h1><label>Username<input name="u" required></label><label>Password<input name="p" type="password" required></label><label><input type="checkbox" style="width:auto" onchange="this.form.p.type=this.checked?'text':'password'"> Show password</label><p id="err" class="bad" role="alert"></p><button>Log in</button><p><small>Demo only. Teacher: teacher / teacher123<br>Pupils: aiman, balqis, chong, devi, ehsan / 1234</small></p></form>`;return}
  const items=me.role==="pupil"?[["home","Dashboard"],["list","Activities"],["progress","My progress"],["recs","Recommended"],["history","History"]]:[["home","Dashboard"],["pupils","Pupils"],["reports","Performance and reports"],["list","Activities"],["rules","Rules"]];
  nav.innerHTML=`<b>Jom Baca</b>${items.map(([p,t])=>`<button onclick="go('${p}')">${t}</button>`).join("")}<button onclick="logout()">Log out</button>`;
  app.innerHTML=views[page]();
}
async function login(e){e.preventDefault();const f=e.target;try{await api("login",{u:f.u.value,p:f.p.value});await load();go("home")}catch(x){$("#err").textContent=x.message}}
async function logout(){if(confirm("Log out now?")){await api("logout",{});me=null;go("home")}}
async function submitQuiz(e){
  e.preventDefault();const f=new FormData(e.target),picks=current.q.map((q,i)=>f.get("q"+i));
  if(picks.some(x=>!x))return toast("Please answer every question");
  const r=await api("submit",{aid:current.id,picks});await load();go("result",r);
}
async function savePupil(e){e.preventDefault();await api("pupil",{...Object.fromEntries(new FormData(e.target)),edit:!!arg});await load();go("pupils");toast("Pupil saved")}
function filterRows(v){document.querySelectorAll("table tr").forEach((r,i)=>{if(i)r.hidden=!r.textContent.toLowerCase().includes(v.toLowerCase())})}
async function saveNote(){await api("note",{id:arg.id,note:$("#note").value});await load();render();toast("Note saved")}
async function saveRules(e){e.preventDefault();await api("rules",Object.fromEntries([...new FormData(e.target)].map(([k,v])=>[k,+v])));await load();toast("Rules saved")}
async function resetData(){if(confirm("Delete all changes and restore demo data?")){await api("reset",{});await load();go("home");toast("Demo data restored")}}
load().then(render,render);

function say(t){if(!window.speechSynthesis)return;speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(t.replaceAll("_"," "));u.lang="ms-MY";u.rate=.8;speechSynthesis.speak(u)}
function nextQ(){const f=[...document.querySelectorAll("fieldset")],i=f.findIndex(x=>!x.hidden);if(!f[i].querySelector("input:checked"))return toast("Tap one answer first 😊");f[i].hidden=true;f[i+1].hidden=false;if(i+2===f.length){$("#next").hidden=true;$("#send").hidden=false}}
