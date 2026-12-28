// Replaces server.py and jombaca.db. Data is saved in this browser (localStorage).
(()=>{
const {CATS,ACTIVITIES}=DATA,ORDER=Object.keys(CATS),KEY="jombaca";
let d;
const fail=m=>{throw new Error(m)};
const save=()=>localStorage.setItem(KEY,JSON.stringify(d));
async function hash(p,salt){
  salt=salt||Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,"0")).join("");
  const h=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(salt+p));
  return salt+":"+Array.from(new Uint8Array(h),b=>b.toString(16).padStart(2,"0")).join("");
}
const mine=pid=>d.attempts.filter(a=>a.pid===pid);
const mastered=(pid,c)=>{const l=mine(pid).filter(a=>a.cat===c);return l.length>0&&l[l.length-1].score>=d.rules.mastery};
const gapBefore=(pid,c)=>ORDER.slice(0,ORDER.indexOf(c)).find(x=>!mastered(pid,x));
function recommend(pid,cat,score){
  const {low,mastery,repeat}=d.rules,i=ORDER.indexOf(cat),done=mine(pid).filter(a=>a.cat===cat);
  const make=(type,c,reason,aid)=>({type,cat:c,reason,score,activity:aid||ACTIVITIES.filter(a=>a.cat===c)[done.length%2].id});
  const gap=gapBefore(pid,cat),last=[...done.slice(-(repeat-1)).map(a=>a.score),score];
  if(gap)return make("Prerequisite practice (Rule 4)",gap,`${CATS[gap][0]} has not reached ${mastery}% yet.`);
  if(i>0&&last.length>=repeat&&last.every(s=>s<mastery))return make("Back to prerequisite (Rule 5)",ORDER[i-1],`The last ${repeat} attempts were below ${mastery}%.`);
  if(score<low)return make("Repeat activity (Rule 1)",cat,`Score is below ${low}%. Practise with teacher guidance.`,done.length?done[done.length-1].aid:null);
  if(score<mastery)return make("Additional practice (Rule 2)",cat,`Score is from ${low}% to below ${mastery}%.`);
  if(i===ORDER.length-1)return make("All levels mastered (Rule 3)",cat,"Keep reading to stay confident.");
  return make("Move to next level (Rule 3)",ORDER[i+1],`Score is ${mastery}% or above and earlier skills are met.`);
}
function record(pid,aid,correct,total,date){
  const cat=ACTIVITIES.find(a=>a.id===aid).cat,score=Math.round(correct/total*100);
  const a={id:d.attempts.length+1,pid,aid,cat,score,correct,wrong:total-correct,attempt:mine(pid).filter(x=>x.aid===aid).length+1,
    date:date||new Date().toLocaleDateString("en-GB"),status:"Completed",rec:recommend(pid,cat,score)};
  d.attempts.push(a);return a;
}
async function seed(){
  d={rules:{low:50,mastery:80,repeat:3},users:[{id:"T1",username:"teacher",hash:await hash("teacher123"),role:"teacher",name:"Cikgu Aina"}],attempts:[]};
  const demo={Aiman:"L1 5,S1 2",Balqis:"L1 5,S1 4",Chong:"L1 2,L2 1",Devi:"L1 5,S1 5,W1 5",Ehsan:"L1 3,L2 2"};
  let n=0;
  for(const [name,done] of Object.entries(demo)){
    const id="P00"+(++n);
    d.users.push({id,username:name.toLowerCase(),hash:await hash("1234"),role:"pupil",name,teacher:"T1",cls:"Pemulihan 2",note:""});
    done.split(",").forEach((x,k)=>{const [aid,c]=x.split(" ");record(id,aid,+c,5,`${10+k}/12/2026`)});
  }
  save();
}
const need=(u,role)=>{if(u.role!==role)fail("Access denied")};
const own=(u,id)=>d.users.find(p=>p.id===id&&p.teacher===u.id)||fail("Access denied");
function state(u){
  const t=u.role==="teacher",strip=({hash,...x})=>x;
  const users=t?d.users.filter(p=>p.teacher===u.id).map(p=>({...strip(p),skillLevel:CATS[ORDER.find(c=>!mastered(p.id,c))||"sentence"][0]})):[];
  const ids=t?users.map(p=>p.id):[u.id];
  return {me:strip(u),users,attempts:d.attempts.filter(a=>ids.includes(a.pid)),rules:d.rules,CATS,
    activities:ACTIVITIES.map(a=>({...a,locked:!t&&!!gapBefore(u.id,a.cat)}))};
}
const API={
  submit(u,b){
    need(u,"pupil");
    const a=ACTIVITIES.find(x=>x.id===b.aid)||fail("Unknown activity");
    if(gapBefore(u.id,a.cat))fail("Finish the earlier level first");
    const answers=a.q.map(([q,o],i)=>{const c=o.split("|");if(!c.includes(b.picks[i]))fail("Please answer every question");return [q,b.picks[i],c[0]]});
    return {answers,a:record(u.id,a.id,answers.filter(x=>x[1]===x[2]).length,a.q.length)};
  },
  async pupil(u,b){
    need(u,"teacher");
    let [name,username,pw,cls,id]=["name","username","password","cls","id"].map(k=>String(b[k]||"").trim().slice(0,60));
    username=username.toLowerCase();id=id.toUpperCase();
    if(!name||!cls||!/^[a-z0-9_.]{3,}$/.test(username)||!/^[A-Z0-9-]+$/.test(id))fail("Check every field. Username needs 3+ letters or numbers");
    if((pw||!b.edit)&&pw.length<4)fail("Password needs at least 4 characters");
    const old=b.edit?own(u,id):null;
    if(!old&&d.users.some(x=>x.id===id))fail("Pupil ID already used");
    if(d.users.some(x=>x.username===username&&x.id!==id))fail("Username already used");
    const p=old||{id,role:"pupil",teacher:u.id,note:""};
    Object.assign(p,{name,username,cls});
    if(pw)p.hash=await hash(pw);
    if(!old)d.users.push(p);
  },
  note(u,b){need(u,"teacher");own(u,b.id).note=String(b.note||"").slice(0,1000)},
  report(u,b){need(u,"teacher");own(u,b.id)},
  rules(u,{low,mastery,repeat}){
    need(u,"teacher");
    if(![low,mastery,repeat].every(Number.isInteger)||!(1<=low&&low<mastery&&mastery<=100&&2<=repeat&&repeat<=10))fail("Repeat score must be below mastery, with 2 to 10 attempts");
    d.rules={low,mastery,repeat};
  },
  async reset(u){need(u,"teacher");await seed()}
};
window.api=async(name,body={})=>{
  try{
    d=JSON.parse(localStorage.getItem(KEY));
    if(!d)await seed();
    if(name==="login"){
      const x=d.users.find(u=>u.username===String(body.u).trim().toLowerCase());
      if(!x||await hash(String(body.p),x.hash.split(":")[0])!==x.hash)fail("Wrong username or password. Please try again.");
      sessionStorage.setItem(KEY,x.id);return {};
    }
    const u=d.users.find(x=>x.id===sessionStorage.getItem(KEY))||fail("Please log in");
    if(name==="logout"){sessionStorage.removeItem(KEY);return {}}
    if(name==="state")return state(u);
    const out=await API[name](u,body);
    if(name!=="reset")save();
    return out||{};
  }catch(e){if(name!=="login"&&name!=="state")toast(e.message);throw e}
};
})();
