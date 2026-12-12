// 共用小工具、學習進度的儲存（localStorage）、確認對話框。
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const DAY=864e5, IV=[0,1,2,4,7,15,30];
const today=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
const slug=w=>w.toLowerCase().trim().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,60)||('w'+Date.now());

/* ---------- state ---------- */
const LS='wordwrite.v1';
let P={};        // id -> {w,m,pos,ex,custom,unit,box,due,first,seen}
let units=[];    // 我的單元 [{id,name}]
let settings={test:'spell',count:10,pick:null,curUnit:null};  // pick = 要練習的範圍 id（L1–L6 是內建字庫）
try{const s=JSON.parse(localStorage.getItem(LS)||'null');if(s){P=s.P||{};units=s.units||[];Object.assign(settings,s.settings||{})}}catch(e){}
// v24：間隔改為 1/2/4/7/15/30 天，舊資料一次性收斂
if(!settings.iv24){const n=Date.now();for(const r of Object.values(P)){if(!r||!r.seen)continue;if((r.box||0)>6)r.box=6;const cap=n+IV[Math.max(1,r.box||1)]*DAY;if(r.due>cap)r.due=cap}settings.iv24=1}
// 內建字庫（大考中心 Level 1–6）：js/bank/levelN.js，勾選到才載入
const LEVELS=['1','2','3','4','5','6'], LEVEL_N={1:1053,2:1040,3:1017,4:1022,5:1007,6:1031};
const WB={d:{},wait:{},
  add(l,a){l=String(l);this.d[l]=a.map(([w,pos,ph,s,ex])=>({id:'b-'+slug(w),w,pos,ph,s,ex,lvl:l,custom:false}));(this.wait[l]||[]).forEach(f=>f[0]());delete this.wait[l]},
  load(l){return new Promise((res,rej)=>{
    if(this.d[l])return res();
    const first=!this.wait[l];(this.wait[l]=this.wait[l]||[]).push([res,rej]);if(!first)return;
    const sc=document.createElement('script');sc.src='js/bank/level'+l+'.js?v=24';
    sc.onerror=()=>{(this.wait[l]||[]).forEach(f=>f[1]());delete this.wait[l];sc.remove()};
    document.head.appendChild(sc);
  })}};
const isLv=id=>/^L[1-6]$/.test(id);
const newId=p=>p+Date.now().toString(36)+Math.random().toString(36).slice(2,6);

// 舊版資料搬家：沒有單元的自訂單字放進「未分類」，舊的字庫選項轉成勾選的單元
(function migrate(){
  const loose=Object.values(P).filter(v=>v.custom&&!v.unit);
  if(loose.length){let u=units.find(x=>x.id==='u-misc');if(!u){u={id:'u-misc',name:'未分類'};units.push(u)}loose.forEach(v=>v.unit=u.id)}
  if(!Array.isArray(settings.pick)){
    const mine=units.map(u=>u.id);
    settings.pick=settings.deck==='mine'?mine:['L1','L2','L3','L4',...mine];
  }
  delete settings.deck;
  if(settings.mode){if(!settings.test)settings.test=settings.mode==='spell'?'spell':'choice';delete settings.mode;delete settings.newPer}
  if(settings.pick.includes('core'))settings.pick=[...new Set(settings.pick.filter(x=>x!=='core').concat(['L1','L2','L3','L4']))];
})();

function saveLocal(){try{localStorage.setItem(LS,JSON.stringify({P,units,settings}))}catch(e){}}
function persist(id){saveLocal()}
const unitName=id=>isLv(id)?'Level '+id.slice(1):(units.find(u=>u.id===id)||{}).name||'';
const unitWords=id=>Object.entries(P).filter(([,v])=>v.custom&&v.unit===id).map(([id,v])=>({id,...v}));
function allCards(){
  const pick=new Set(settings.pick||[]);
  const c=LEVELS.filter(l=>pick.has('L'+l)&&WB.d[l]).flatMap(l=>WB.d[l].map(x=>({...x,...(P[x.id]||{})})));
  const mine=Object.entries(P).filter(([,v])=>v.custom&&pick.has(v.unit)).map(([id,v])=>({id,...v,s:[[v.pos||'',v.m||'']],ex:v.ex?[[v.ex,'']]:[]}));
  return c.concat(mine);
}
const newToday=()=>Object.values(P).filter(v=>v.first===today()).length;

/* ---------- modal ---------- */
function ask(t,b,ok,val){$('#mT').textContent=t;$('#mB').textContent=b;$('#modal').hidden=false;const inp=$('#mIn');inp.hidden=val===undefined;inp.value=val??'';inp.onkeydown=e=>{if(e.key==='Enter')$('#mOk').click()};$('#mOk').onclick=()=>{$('#modal').hidden=true;ok(inp.value.trim())};$('#mNo').onclick=()=>{$('#modal').hidden=true};(val===undefined?$('#mOk'):inp).focus()}
