// 共用小工具、學習進度的儲存（localStorage）、確認對話框。
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const DAY=864e5, IV=[0,1,2,4,7,15,30,60,120];
const today=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
const slug=w=>w.toLowerCase().trim().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,60)||('w'+Date.now());

/* ---------- state ---------- */
const LS='wordwrite.v1';
let P={};        // id -> {w,m,pos,ex,custom,unit,box,due,first,seen}
let units=[];    // 我的單元 [{id,name}]
let settings={mode:'flip',pick:null,newPer:10,curUnit:null};  // pick = 要練習的單元 id（'core' 是內建字庫）
try{const s=JSON.parse(localStorage.getItem(LS)||'null');if(s){P=s.P||{};units=s.units||[];Object.assign(settings,s.settings||{})}}catch(e){}
const core=WORDS.map(([w,pos,m,ex])=>({id:'b-'+slug(w),w,pos,m,ex,custom:false}));
const newId=p=>p+Date.now().toString(36)+Math.random().toString(36).slice(2,6);

// 舊版資料搬家：沒有單元的自訂單字放進「未分類」，舊的字庫選項轉成勾選的單元
(function migrate(){
  const loose=Object.values(P).filter(v=>v.custom&&!v.unit);
  if(loose.length){let u=units.find(x=>x.id==='u-misc');if(!u){u={id:'u-misc',name:'未分類'};units.push(u)}loose.forEach(v=>v.unit=u.id)}
  if(!Array.isArray(settings.pick)){
    const mine=units.map(u=>u.id);
    settings.pick=settings.deck==='core'?['core']:settings.deck==='mine'?mine:['core',...mine];
  }
  delete settings.deck;
})();

function saveLocal(){try{localStorage.setItem(LS,JSON.stringify({P,units,settings}))}catch(e){}}
function persist(id){saveLocal()}
const unitName=id=>id==='core'?'內建：高中進階字彙':(units.find(u=>u.id===id)||{}).name||'';
const unitWords=id=>Object.entries(P).filter(([,v])=>v.custom&&v.unit===id).map(([id,v])=>({id,...v}));
function allCards(){
  const pick=new Set(settings.pick||[]);
  const c=pick.has('core')?core.map(x=>({...x,...(P[x.id]||{})})):[];
  const mine=Object.entries(P).filter(([,v])=>v.custom&&pick.has(v.unit)).map(([id,v])=>({id,...v}));
  return c.concat(mine);
}
const newToday=()=>Object.values(P).filter(v=>v.first===today()).length;

/* ---------- modal ---------- */
function ask(t,b,ok,val){$('#mT').textContent=t;$('#mB').textContent=b;$('#modal').hidden=false;const inp=$('#mIn');inp.hidden=val===undefined;inp.value=val??'';inp.onkeydown=e=>{if(e.key==='Enter')$('#mOk').click()};$('#mOk').onclick=()=>{$('#modal').hidden=true;ok(inp.value.trim())};$('#mNo').onclick=()=>{$('#modal').hidden=true};(val===undefined?$('#mOk'):inp).focus()}
