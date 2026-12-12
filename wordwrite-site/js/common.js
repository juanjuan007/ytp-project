// 共用小工具、學習進度的儲存（localStorage）、確認對話框。
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const DAY=864e5, IV=[0,1,2,4,7,15,30,60,120];
const today=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
const slug=w=>w.toLowerCase().trim().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,60)||('w'+Date.now());

/* ---------- state ---------- */
const LS='wordwrite.v1';
let P={};        // id -> {w,m,pos,ex,custom,box,due,first,seen}
let settings={mode:'flip',deck:'all',newPer:10};
try{const s=JSON.parse(localStorage.getItem(LS)||'null');if(s){P=s.P||{};Object.assign(settings,s.settings||{})}}catch(e){}
const core=WORDS.map(([w,pos,m,ex])=>({id:'b-'+slug(w),w,pos,m,ex,custom:false}));
function saveLocal(){try{localStorage.setItem(LS,JSON.stringify({P,settings}))}catch(e){}}
function persist(id){
  saveLocal();
}
function allCards(){
  const mine=Object.entries(P).filter(([id,v])=>v.custom).map(([id,v])=>({id,...v}));
  const c=core.map(x=>({...x,...(P[x.id]||{})}));
  if(settings.deck==='core')return c;
  if(settings.deck==='mine')return mine;
  return c.concat(mine);
}
const newToday=()=>Object.values(P).filter(v=>v.first===today()).length;


/* ---------- modal ---------- */
function ask(t,b,ok){$('#mT').textContent=t;$('#mB').textContent=b;$('#modal').hidden=false;$('#mOk').onclick=()=>{$('#modal').hidden=true;ok()};$('#mNo').onclick=()=>{$('#modal').hidden=true};$('#mOk').focus()}
