// 背單字：排程（間隔複習）、閃卡／拼字畫面、選擇要練的單元。複習間隔在 common.js 的 IV。
/* ---------- queue ---------- */
let queue=[],cur=null,flipped=false,again=[];
function build(){
  const now=Date.now(),cards=allCards();
  const due=cards.filter(c=>c.seen&&c.due<=now).sort((a,b)=>a.due-b.due);
  const left=Math.max(0,settings.newPer-newToday());
  const fresh=cards.filter(c=>!c.seen).slice(0,left);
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
  if(cur.custom){rec.w=cur.w;rec.m=cur.m;rec.pos=cur.pos||'';rec.ex=cur.ex||'';rec.custom=true}
  if(!rec.seen){rec.seen=true;rec.first=today();rec.box=0}
  let box=rec.box||0;
  if(r===0){box=0;rec.due=Date.now();again.push({...cur,...rec})}
  else if(r===1){box=Math.max(1,box);rec.due=Date.now()+DAY}
  else{box=Math.min(IV.length-1,box+1);rec.due=Date.now()+IV[box]*DAY}
  rec.box=box;P[id]=rec;persist(id);stats();next();
}

/* ---------- speech ---------- */
async function say(t){
  try{const u=new SpeechSynthesisUtterance(t);u.lang='en-US';speechSynthesis.cancel();speechSynthesis.speak(u)}catch(e){}
}

/* ---------- render deck ---------- */
function render(){
  const d=$('#deck');
  if(!cur){
    d.innerHTML=`<div class="done"><div class="word" style="font-size:40px">今天完成了！</div><p class="mean" style="font-size:20px">沒有待複習的字。明天再來，或在右邊多勾幾個單元、調高新字數量。</p></div>`;
    return;
  }
  const left=queue.length+again.length+1;
  const tag=cur.seen?'複習':'新字';
  const meta=`<div class="meta"><span>${tag}・${esc(unitName(cur.custom?cur.unit:'core'))}</span><span>剩 ${left} 張</span></div>`;
  const exMask=cur.ex?esc(cur.ex).replace(new RegExp('\\b'+cur.w.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'\\w*','ig'),'_____'):'';
  if(settings.mode==='spell'){
    d.innerHTML=meta+`<div class="mean">${esc(cur.m)} <span class="pos">${esc(cur.pos||'')}</span></div>
      ${exMask?`<div class="ex">${exMask}</div>`:''}
      <div class="spell row"><input id="sp" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="拼出英文單字，按 Enter" style="flex:1 1 220px"><button class="pri" id="spGo">確認</button></div>
      <div id="spRes"></div>`;
    const go=()=>{
      const v=$('#sp').value.trim().toLowerCase();if(!v)return;
      const ok=v===cur.w.toLowerCase();
      $('#sp').disabled=true;$('#spGo').hidden=true;
      $('#spRes').innerHTML=`<p class="verdict">${ok?'✔ 正確！':'✘ 正確拼法：'}<span class="word" style="font-size:32px;display:block">${esc(cur.w)}</span></p>
        <div class="row"><button id="spk">🔊 發音</button><button class="pri" id="spNext">下一張</button></div>`;
      $('#spk').onclick=()=>say(cur.w);
      $('#spNext').onclick=()=>rate(ok?2:0);
      $('#spNext').focus();say(cur.w);
    };
    $('#spGo').onclick=go;$('#sp').onkeydown=e=>{if(e.key==='Enter')go()};
    setTimeout(()=>$('#sp')?.focus(),0);
    return;
  }
  d.innerHTML=meta+`<div class="row" style="gap:14px"><div class="word">${esc(cur.w)}</div><button id="spk" aria-label="播放發音">🔊</button></div>
    ${flipped?`<div class="mean">${esc(cur.m)} <span class="pos">${esc(cur.pos||'')}</span></div>${cur.ex?`<div class="ex">${esc(cur.ex)}</div>`:''}
      <div class="row rate"><button id="r0">不會<small>馬上再考</small></button><button id="r1">模糊<small>明天</small></button><button class="pri" id="r2">會了<small>${IV[Math.min(IV.length-1,(cur.box||0)+1)]} 天後</small></button></div>`
    :`<div class="row"><button class="pri" id="flip">翻面看意思（空白鍵）</button></div>`}`;
  $('#spk').onclick=()=>say(cur.w);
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
  const rows=[{id:'core',n:core.length,due:core.filter(c=>{const v=P[c.id];return v&&v.seen&&v.due<=now}).length}]
    .concat(units.map(u=>{const ws=unitWords(u.id);return {id:u.id,n:ws.length,due:ws.filter(v=>v.seen&&v.due<=now).length}}));
  $('#unitPick').innerHTML=rows.map(r=>`<label class="pick"><input type="checkbox" value="${esc(r.id)}" ${pick.has(r.id)?'checked':''}><span>${esc(unitName(r.id))}</span><i>${r.n} 字${r.due?'・待複習 '+r.due:''}</i></label>`).join('')
    +(units.length?'':'<p class="note">還沒有自己的單元。到「我的單字」建立單元並加入單字。</p>');
}
function saveSettings(){saveLocal()}
$('#mFlip').onclick=()=>{settings.mode='flip';syncSettings();saveSettings();render()};
$('#mSpell').onclick=()=>{settings.mode='spell';syncSettings();saveSettings();render()};
$('#unitPick').onchange=()=>{settings.pick=[...document.querySelectorAll('#unitPick input:checked')].map(x=>x.value);saveSettings();build()};
$('#pickAll').onclick=()=>{settings.pick=['core',...units.map(u=>u.id)];saveSettings();renderPick();build()};
$('#pickNone').onclick=()=>{settings.pick=[];saveSettings();renderPick();build()};
$('#newPer').onchange=e=>{settings.newPer=Math.max(0,Math.min(100,+e.target.value||0));saveSettings();build()};
