// 背單字：排程（間隔複習）、閃卡／拼字畫面、選擇要練的單元。複習間隔在 common.js 的 IV。
/* ---------- queue ---------- */
let queue=[],cur=null,flipped=false,again=[],buildN=0;
async function build(){
  const n=++buildN;
  const need=LEVELS.filter(l=>(settings.pick||[]).includes('L'+l)&&!WB.d[l]);
  if(need.length){
    $('#deck').innerHTML='<p class="mean">載入字庫中…</p>';
    try{await Promise.all(need.map(l=>WB.load(l)))}
    catch(e){$('#deck').innerHTML='<p class="mean">字庫載入失敗，請確認 js/bank 資料夾有上傳，然後重新整理。</p>';return}
    if(n!==buildN)return;
  }
  const now=Date.now(),cards=allCards();
  const due=cards.filter(c=>c.seen&&c.due<=now).sort((a,b)=>a.due-b.due);
  const left=Math.max(0,settings.newPer-newToday());
  // 新字：自己的單字照加入順序先出；內建字庫依 Level 由簡到難，同一級內打散順序
  const h=w=>{let x=7;for(const ch of w)x=(x*31+ch.charCodeAt(0))>>>0;return x};
  const fresh=cards.filter(c=>!c.seen).sort((a,b)=>(a.custom?0:+a.lvl)-(b.custom?0:+b.lvl)||h(a.w)-h(b.w)).slice(0,left);
  queue=due.concat(fresh);again=[];
  stats();next();if($('#unitPick'))renderPick();
}
function stats(){
  const now=Date.now(),cards=allCards();
  $('#sDue').textContent=cards.filter(c=>c.seen&&c.due<=now).length;
  $('#sNew').textContent=Math.max(0,settings.newPer-newToday());
  $('#sMast').textContent=cards.filter(c=>(c.box||0)>=6).length;
}
function next(){
  if(again.length&&(!queue.length||Math.random()<.35))queue.splice(Math.min(2,queue.length),0,again.shift());
  cur=queue.shift()||null;flipped=false;render();
}
function rate(r){
  const id=cur.id,base=P[id]||{};
  const rec={...base};
  if(cur.custom){rec.w=cur.w;rec.m=cur.m;rec.pos=cur.pos||'';rec.ex=typeof cur.ex==='string'?cur.ex:(base.ex||'');rec.custom=true;rec.unit=cur.unit}
  else rec.lvl=cur.lvl;
  if(!rec.seen){rec.seen=true;rec.first=today();rec.box=0}
  let box=rec.box||0;
  if(r===0){box=0;rec.due=Date.now();again.push({...cur,...rec,ex:cur.ex})}
  else if(r===1){box=Math.max(1,box);rec.due=Date.now()+DAY}
  else{box=Math.min(IV.length-1,box+1);rec.due=Date.now()+IV[box]*DAY}
  rec.box=box;P[id]=rec;persist(id);stats();next();
}

/* ---------- speech ---------- */
async function say(t){
  try{const u=new SpeechSynthesisUtterance(t);u.lang='en-US';speechSynthesis.cancel();speechSynthesis.speak(u)}catch(e){}
}

/* ---------- render deck ---------- */
const reW=w=>new RegExp('\\b'+w.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+(w.length>2?"(?:s|es|ed|d|ing|'s)?":'')+'\\b','g'+(w===w.toLowerCase()?'i':''));
function sensesHTML(c){
  const ss=(c.s||[]).filter(x=>x[1]);
  return ss.length?`<ol class="senses">${ss.map(([p,g])=>`<li><span class="pos">${esc(p)}</span>${esc(g)}</li>`).join('')}</ol>`:'';
}
function exHTML(c,mask){
  const ex=(c.ex||[]).filter(e=>e[0]);
  if(!ex.length)return '<p class="note">這個字還沒有例句。</p>';
  return `<div class="exs">${ex.map(([en,zh],i)=>`<p class="ex"><span class="en">${esc(en).replace(reW(c.w),m=>mask?'_____':'<b>'+m+'</b>')}</span>${zh?`<span class="zh">${esc(zh)}</span>`:''}${mask?'':`<button class="link" data-say="${i}">聽例句</button>`}</p>`).join('')}</div>`;
}
function bindSay(c){document.querySelectorAll('#deck [data-say]').forEach(b=>b.onclick=()=>say(c.ex[+b.dataset.say][0]))}
function render(){
  const d=$('#deck');
  if(!cur){
    d.innerHTML=`<div class="done"><p class="word">今天完成了</p><p class="note">沒有待複習的字。明天再來，或在右邊多勾幾個字庫、調高新字數量。</p></div>`;
    return;
  }
  const left=queue.length+again.length+1;
  const tag=cur.seen?'複習':'新字';
  const meta=`<div class="meta"><span>${tag}・${esc(unitName(cur.custom?cur.unit:'L'+cur.lvl))}</span><span>剩 ${left} 張</span></div>`;
  const head=`<div class="whead"><span class="word">${esc(cur.w)}</span>${cur.ph?`<span class="ph">/${esc(cur.ph)}/</span>`:''}<span class="pos">${esc(cur.pos||'')}</span><button class="link" id="spk">發音</button></div>`;
  if(settings.mode==='spell'){
    d.innerHTML=meta+sensesHTML(cur)+exHTML(cur,true)+`
      <div class="spell row"><input id="sp" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="拼出英文單字，按 Enter" style="flex:1 1 220px"><button class="pri" id="spGo">確認</button></div>
      <div id="spRes"></div>`;
    const go=()=>{
      const v=$('#sp').value.trim().toLowerCase();if(!v)return;
      const ok=v===cur.w.toLowerCase();
      $('#sp').disabled=true;$('#spGo').hidden=true;
      $('#spRes').innerHTML=`<p class="verdict">${ok?'正確':'正確拼法'}</p>${head}${exHTML(cur)}
        <div class="row"><button class="pri" id="spNext">下一張</button></div>`;
      $('#spk').onclick=()=>say(cur.w);bindSay(cur);
      $('#spNext').onclick=()=>rate(ok?2:0);
      $('#spNext').focus();say(cur.w);
    };
    $('#spGo').onclick=go;$('#sp').onkeydown=e=>{if(e.key==='Enter')go()};
    setTimeout(()=>$('#sp')?.focus(),0);
    return;
  }
  d.innerHTML=meta+head+(flipped?sensesHTML(cur)+exHTML(cur)+`
      <div class="row rate"><button id="r0">不會<small>馬上再考</small></button><button id="r1">模糊<small>明天</small></button><button class="pri" id="r2">會了<small>${IV[Math.min(IV.length-1,(cur.box||0)+1)]} 天後</small></button></div>`
    :`<div class="row"><button class="pri" id="flip">翻面（空白鍵）</button></div>`);
  $('#spk').onclick=()=>say(cur.w);bindSay(cur);
  if(flipped){$('#r0').onclick=()=>rate(0);$('#r1').onclick=()=>rate(1);$('#r2').onclick=()=>rate(2)}
  else $('#flip').onclick=()=>{flipped=true;render()};
}
document.addEventListener('keydown',e=>{
  if((location.hash&&location.hash!=='#vocab')||settings.mode!=='flip'||!cur)return;
  if(/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName))return;
  if(e.key===' '&&!flipped){e.preventDefault();flipped=true;render()}
  else if(flipped&&['1','2','3'].includes(e.key))rate(+e.key-1);
});

/* ---------- settings ---------- */
function syncSettings(){
  $('#mFlip').setAttribute('aria-pressed',settings.mode==='flip');
  $('#mSpell').setAttribute('aria-pressed',settings.mode==='spell');
  $('#newPer').value=settings.newPer;
  renderPick();
}
function renderPick(){
  const pick=new Set(settings.pick),now=Date.now();
  const lvDue={};for(const v of Object.values(P))if(v.lvl&&v.seen&&v.due<=now)lvDue[v.lvl]=(lvDue[v.lvl]||0)+1;
  const row=(id,n,due)=>`<label class="pick"><input type="checkbox" value="${esc(id)}" ${pick.has(id)?'checked':''}><span>${esc(unitName(id))}</span><i>${n} 字${due?'・待複習 '+due:''}</i></label>`;
  $('#unitPick').innerHTML=`<p class="lbl">內建字庫（大考中心）</p><div class="row presets"><button class="sm" data-preset="4">4000 字（Level 1–4）</button><button class="sm" data-preset="6">7000 字（Level 1–6）</button></div>`
    +LEVELS.map(l=>row('L'+l,LEVEL_N[l],lvDue[l])).join('')
    +`<p class="lbl">我的單元</p>`
    +(units.length?units.map(u=>{const ws=unitWords(u.id);return row(u.id,ws.length,ws.filter(v=>v.seen&&v.due<=now).length)}).join(''):'<p class="note">還沒有自己的單元。到「我的單字」建立。</p>');
}
$('#unitPick').onclick=e=>{const b=e.target.closest('[data-preset]');if(!b)return;
  const mine=(settings.pick||[]).filter(x=>!isLv(x));
  settings.pick=LEVELS.slice(0,+b.dataset.preset).map(l=>'L'+l).concat(mine);saveSettings();renderPick();build()};
function saveSettings(){saveLocal()}
$('#mFlip').onclick=()=>{settings.mode='flip';syncSettings();saveSettings();render()};
$('#mSpell').onclick=()=>{settings.mode='spell';syncSettings();saveSettings();render()};
$('#unitPick').onchange=()=>{settings.pick=[...document.querySelectorAll('#unitPick input:checked')].map(x=>x.value);saveSettings();build()};
$('#pickAll').onclick=()=>{settings.pick=[...LEVELS.map(l=>'L'+l),...units.map(u=>u.id)];saveSettings();renderPick();build()};
$('#pickNone').onclick=()=>{settings.pick=[];saveSettings();renderPick();build()};
$('#newPer').onchange=e=>{settings.newPer=Math.max(0,Math.min(100,+e.target.value||0));saveSettings();build()};
