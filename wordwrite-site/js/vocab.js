// 背單字：選範圍與數量 → 單字卡（可跳過）→ 拼字或選擇題 → 只重練錯的字直到全對。
// 複習間隔：一次都沒錯照 common.js 的 IV 往後推；錯 1 次 3 天、錯 2 次 2 天、錯 3 次以上明天。
const WRONG_DAYS=n=>n>=3?1:n===2?2:3;

let sess=null; // {all,round,wc,mode,phase,i,order,answered,ok,roundWrong,roundNo}

/* ---------- 範圍與統計 ---------- */
let buildN=0;
async function build(){
  const n=++buildN;
  const need=LEVELS.filter(l=>(settings.pick||[]).includes('L'+l)&&!WB.d[l]);
  if(need.length){
    $('#setupInfo').textContent='載入字庫中…';$('#go').disabled=true;
    try{await Promise.all(need.map(l=>WB.load(l)))}
    catch(e){$('#setupInfo').textContent='字庫載入失敗，請確認 js/bank 資料夾有上傳，然後重新整理。';return}
    if(n!==buildN)return;
  }
  stats();
  if($('#unitPick'))renderPick();
  setupInfo();
}
function stats(){
  const now=Date.now(),cards=allCards();
  $('#sDue').textContent=cards.filter(c=>c.seen&&c.due<=now).length;
  $('#sWrong').textContent=Object.values(P).filter(v=>v.wrong>0).length;
  $('#sMast').textContent=cards.filter(c=>(c.box||0)>=6).length;
}
const hsh=w=>{let x=7;for(const ch of w)x=(x*31+ch.charCodeAt(0))>>>0;return x};
// 這一輪要練的字：先放今天該複習的，再補新字（內建字庫由 Level 1 開始）
function pickCards(){
  const now=Date.now(),cards=allCards();
  const due=cards.filter(c=>c.seen&&c.due<=now).sort((a,b)=>a.due-b.due);
  const fresh=cards.filter(c=>!c.seen).sort((a,b)=>(a.custom?0:+a.lvl)-(b.custom?0:+b.lvl)||hsh(a.w)-hsh(b.w));
  return due.concat(fresh).slice(0,settings.count);
}
function setupInfo(){
  const now=Date.now(),cards=allCards();
  const due=cards.filter(c=>c.seen&&c.due<=now).length,fresh=cards.filter(c=>!c.seen).length;
  $('#setupInfo').textContent=cards.length?`範圍內共 ${cards.length} 字：今天該複習 ${due} 個、還沒學過 ${fresh} 個。這輪會先出該複習的字，再補新字。`:'請先勾選至少一個範圍。';
  $('#go').disabled=!cards.length||(!due&&!fresh);
  if(cards.length&&!due&&!fresh)$('#setupInfo').textContent='這個範圍今天沒有要複習的字，也沒有新字了。可以換個範圍，或到錯題本練習。';
}

/* ---------- 發音 ---------- */
async function say(t){
  try{const u=new SpeechSynthesisUtterance(t);u.lang='en-US';speechSynthesis.cancel();speechSynthesis.speak(u)}catch(e){}
}

/* ---------- 共用顯示 ---------- */
const reW=w=>new RegExp('\\b'+w.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+(w.length>2?"(?:s|es|ed|d|ing|'s)?":'')+'\\b','g'+(w===w.toLowerCase()?'i':''));
function sensesHTML(c){
  const ss=(c.s||[]).filter(x=>x[1]);
  return ss.length?`<ol class="senses">${ss.map(([p,g])=>`<li><span class="pos">${esc(p)}</span>${esc(g)}</li>`).join('')}</ol>`:'';
}
function exHTML(c,mask){
  const ex=(c.ex||[]).filter(e=>e[0]);
  if(!ex.length)return mask?'':'<p class="note">這個字還沒有例句。</p>';
  return `<div class="exs">${ex.map(([en,zh],i)=>`<p class="ex"><span class="en">${esc(en).replace(reW(c.w),m=>mask?'_____':'<b>'+m+'</b>')}</span>${zh?`<span class="zh">${esc(zh)}</span>`:''}${mask?'':`<button class="link" data-say="${i}">聽例句</button>`}</p>`).join('')}</div>`;
}
const headHTML=c=>`<div class="whead"><span class="word">${esc(c.w)}</span>${c.ph?`<span class="ph">/${esc(c.ph)}/</span>`:''}<span class="pos">${esc(c.pos||'')}</span><button class="link" data-sayw>發音</button></div>`;
function bindSay(c){
  document.querySelectorAll('#deck [data-say]').forEach(b=>b.onclick=()=>say(c.ex[+b.dataset.say][0]));
  document.querySelectorAll('#deck [data-sayw]').forEach(b=>b.onclick=()=>say(c.w));
}
const gloss=c=>{const s=(c.s||[]).find(x=>x[1]);return s?s[1].split('；').slice(0,2).join('；'):''};
const steps=k=>`<div class="steps">${['1 範圍與數量','2 單字卡','3 測驗'].map((t,i)=>`<span class="${i+1===k?'on':''}">${t}</span>`).join('')}${sess&&sess.roundNo>1?`<span class="r">第 ${sess.roundNo} 輪・只練錯的字</span>`:''}</div>`;
const shuffle=a=>{a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
function show(which){$('#setup').hidden=which!=='setup';$('#deck').hidden=which==='setup';const d=$('#deck');d.classList.remove('ok','bad')}
// 手機上換題時捲回卡片頂端
const toTop=()=>{if(matchMedia('(max-width:700px)').matches){const el=$('#setup').hidden?$('#deck'):$('#setup');scrollTo({top:el.getBoundingClientRect().top+scrollY-document.querySelector('header').offsetHeight-8})}};

/* ---------- 開始 ---------- */
function startSession(cards,label){
  if(!cards.length)return;
  sess={all:cards,round:cards,wc:{},mode:settings.test,roundNo:1,label:label||''};
  goCards();
}
$('#go').onclick=()=>startSession(pickCards());
function quit(){sess=null;show('setup');build()}

/* ---------- 單字卡 ---------- */
function goCards(){sess.phase='cards';sess.i=0;renderCards()}
function renderCards(){
  show('deck');toTop();
  const c=sess.round[sess.i],n=sess.round.length,d=$('#deck');
  d.innerHTML=steps(2)+`<div class="meta"><span>${esc(unitName(c.custom?c.unit:'L'+c.lvl))}${c.seen?'・複習':'・新字'}</span><span>${sess.i+1} / ${n}</span></div>`
    +headHTML(c)+sensesHTML(c)+exHTML(c)
    +`<div class="row nav"><button id="cPrev" ${sess.i?'':'disabled'}>上一張</button>${sess.i<n-1?'<button class="pri" id="cNext">下一張</button>':'<button class="pri" id="cTest">開始測驗</button>'}<button class="link" id="cSkip">跳過單字卡，直接測驗</button><button class="link" id="cQuit">結束</button></div>`;
  bindSay(c);
  $('#cPrev').onclick=()=>{sess.i--;renderCards()};
  if($('#cNext'))$('#cNext').onclick=()=>{sess.i++;renderCards()};
  if($('#cTest'))$('#cTest').onclick=goTest;
  $('#cSkip').onclick=goTest;$('#cQuit').onclick=quit;
}

/* ---------- 測驗 ---------- */
function goTest(){sess.phase='test';sess.order=shuffle(sess.round);sess.i=0;sess.roundWrong=[];renderQ()}
function renderQ(){
  show('deck');toTop();
  const c=sess.order[sess.i],n=sess.order.length,d=$('#deck');
  sess.answered=false;
  const top=steps(3)+`<div class="meta"><span>${sess.mode==='spell'?'拼字':'選擇題'}</span><span>${sess.i+1} / ${n}</span></div>`;
  if(sess.mode==='spell'){
    d.innerHTML=top+sensesHTML(c)+exHTML(c,true)+`
      <div class="spell row"><input id="sp" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="拼出英文單字，按 Enter" style="flex:1 1 220px"><button class="pri" id="spGo">確認</button></div>
      <div id="res"></div><div class="row nav"><button class="link" id="cQuit">結束</button></div>`;
    const go=()=>{const v=$('#sp').value.trim();if(!v||sess.answered)return;$('#sp').disabled=true;$('#spGo').hidden=true;answer(v.toLowerCase()===c.w.toLowerCase())};
    $('#spGo').onclick=go;$('#sp').onkeydown=e=>{if(e.key==='Enter'){e.stopPropagation();go()}};
    setTimeout(()=>$('#sp')?.focus(),0);
  }else{
    const right=gloss(c);
    const pool=shuffle((allCards().length>8?allCards():sess.all).filter(x=>x.id!==c.id&&gloss(x)&&gloss(x)!==right));
    const same=pool.filter(x=>(x.pos||'')===(c.pos||'')),opts=[];
    for(const x of same.concat(pool)){const g=gloss(x);if(!opts.includes(g))opts.push(g);if(opts.length===3)break}
    sess.opts=shuffle(opts.concat([right]));sess.right=right;
    d.innerHTML=top+`<div class="whead"><span class="word">${esc(c.w)}</span>${c.ph?`<span class="ph">/${esc(c.ph)}/</span>`:''}<button class="link" data-sayw>發音</button></div>
      <div class="opts">${sess.opts.map((o,i)=>`<button data-o="${i}"><span class="k">${i+1}</span><span>${esc(o)}</span></button>`).join('')}</div>
      <div id="res"></div><div class="row nav"><button class="link" id="cQuit">結束</button></div>`;
    bindSay(c);
    d.querySelectorAll('[data-o]').forEach(b=>b.onclick=()=>pickOpt(+b.dataset.o));
  }
  $('#cQuit').onclick=quit;
}
function pickOpt(i){
  if(sess.answered)return;
  const ok=sess.opts[i]===sess.right;
  document.querySelectorAll('#deck [data-o]').forEach(b=>{const o=sess.opts[+b.dataset.o];b.disabled=true;if(o===sess.right)b.classList.add('right');else if(+b.dataset.o===i)b.classList.add('picked')});
  answer(ok);
}
function answer(ok){
  const c=sess.order[sess.i],d=$('#deck');
  sess.answered=true;
  d.classList.add(ok?'ok':'bad');
  if(ok){if(!sess.roundWrong.includes(c))schedule(c,sess.wc[c.id]||0)}
  else{sess.wc[c.id]=(sess.wc[c.id]||0)+1;sess.roundWrong.push(c);markWrong(c)}
  $('#res').innerHTML=`<p class="verdict">${ok?'答對了':'答錯了'}</p>${headHTML(c)}${sensesHTML(c)}${exHTML(c)}
    <div class="row"><button class="pri" id="qNext">${sess.i<sess.order.length-1?'下一題':'看結果'}（Enter）</button></div>`;
  bindSay(c);say(c.w);
  $('#qNext').onclick=nextQ;setTimeout(()=>$('#qNext')?.focus(),0);
  stats();
}
function nextQ(){
  $('#deck').classList.remove('ok','bad'); // 回到白色
  if(sess.i<sess.order.length-1){sess.i++;renderQ();return}
  endRound();
}

/* ---------- 一輪結束 ---------- */
function endRound(){
  const d=$('#deck'),w=sess.roundWrong;toTop();
  if(!w.length){
    const tot=Object.values(sess.wc).reduce((a,b)=>a+b,0);
    d.innerHTML=steps(3)+`<div class="done"><p class="word">全部答對</p><p>這次共 ${sess.all.length} 個字，${sess.roundNo} 輪完成${tot?`，過程中錯了 ${Object.keys(sess.wc).length} 個字、共 ${tot} 次，已記到錯題本`:''}。</p>
      ${tot?`<ul class="rules" style="text-align:start;max-width:420px;margin:0 auto 16px">${sess.all.filter(c=>sess.wc[c.id]).map(c=>`<li><b>${esc(c.w)}</b> 錯 ${sess.wc[c.id]} 次，${WRONG_DAYS(sess.wc[c.id])} 天後複習</li>`).join('')}</ul>`:''}
      <div class="row" style="justify-content:center"><button class="pri" id="again">再練一輪新的</button><button id="back">回到選範圍</button></div></div>`;
    $('#again').onclick=()=>{sess=null;startSession(pickCards())};$('#back').onclick=quit;
    sess.phase='done';build();return;
  }
  sess.phase='roundEnd';
  d.innerHTML=steps(3)+`<div class="done"><p class="word">這輪錯了 ${w.length} 個</p><p>${w.map(c=>esc(c.w)).join('、')}</p>
    <p class="note">接下來只練這些字，直到全部答對。</p>
    <div class="row" style="justify-content:center"><button class="pri" id="rCards">先看單字卡</button><button id="rSkip">跳過單字卡，直接測驗</button></div></div>`;
  const nextRound=()=>{sess.round=w;sess.roundNo++};
  $('#rCards').onclick=()=>{nextRound();goCards()};
  $('#rSkip').onclick=()=>{nextRound();goTest()};
}

/* ---------- 記錄 ---------- */
function rec(c){
  const r={...(P[c.id]||{})};
  if(c.custom){r.custom=true;r.w=c.w;r.unit=c.unit}else{r.lvl=c.lvl;r.w=c.w}
  r.g=gloss(c);
  return r;
}
function markWrong(c){
  const r=rec(c);r.wrong=(r.wrong||0)+1;r.lastWrong=today();
  P[c.id]=r;persist(c.id);
}
// 這個字在這次練習裡終於答對時排下次複習：n = 這次錯了幾次
function schedule(c,n){
  const r=rec(c),now=Date.now();
  if(!r.seen){r.seen=true;r.first=today();r.box=0}
  if(n===0){r.box=Math.min(IV.length-1,(r.box||0)+1);r.due=now+IV[r.box]*DAY}
  else{r.box=1;r.due=now+WRONG_DAYS(n)*DAY}
  P[c.id]=r;persist(c.id);
}

/* ---------- 鍵盤 ---------- */
document.addEventListener('keydown',e=>{
  if((location.hash&&location.hash!=='#vocab')||!sess)return;
  const tag=document.activeElement.tagName;
  if(sess.phase==='test'&&sess.answered&&e.key==='Enter'){e.preventDefault();nextQ();return}
  if(/INPUT|TEXTAREA|SELECT/.test(tag))return;
  if(sess.phase==='test'&&!sess.answered&&sess.mode==='choice'&&['1','2','3','4'].includes(e.key))pickOpt(+e.key-1);
  if(sess.phase==='cards'){
    if(e.key==='ArrowRight'){e.preventDefault();($('#cNext')||$('#cTest'))?.click()}
    if(e.key==='ArrowLeft'&&sess.i){e.preventDefault();$('#cPrev').click()}
  }
});

/* ---------- 設定 ---------- */
function syncSettings(){
  $('#mSpell').setAttribute('aria-pressed',settings.test==='spell');
  $('#mChoice').setAttribute('aria-pressed',settings.test==='choice');
  $('#count').value=String(settings.count);
  if(!$('#count').value){const o=document.createElement('option');o.textContent=settings.count;$('#count').appendChild(o);$('#count').value=String(settings.count)}
  renderPick();
}
function renderPick(){
  const pick=new Set(settings.pick),now=Date.now();
  const lvDue={};for(const v of Object.values(P))if(v.lvl&&v.seen&&v.due<=now)lvDue[v.lvl]=(lvDue[v.lvl]||0)+1;
  const row=(id,n,due)=>`<label class="pick"><input type="checkbox" value="${esc(id)}" ${pick.has(id)?'checked':''}><span>${esc(unitName(id))}</span><i>${n} 字${due?'・該複習 '+due:''}</i></label>`;
  $('#unitPick').innerHTML=`<p class="lbl">內建字庫（大考中心）</p><div class="row presets"><button class="sm" data-preset="4">4000 字（Level 1–4）</button><button class="sm" data-preset="6">7000 字（Level 1–6）</button></div>`
    +LEVELS.map(l=>row('L'+l,LEVEL_N[l],lvDue[l])).join('')
    +`<p class="lbl">我的單元</p>`
    +(units.length?units.map(u=>{const ws=unitWords(u.id);return row(u.id,ws.length,ws.filter(v=>v.seen&&v.due<=now).length)}).join(''):'<p class="note">還沒有自己的單元。到「我的單字」建立。</p>');
}
function saveSettings(){saveLocal()}
$('#unitPick').onclick=e=>{const b=e.target.closest('[data-preset]');if(!b)return;
  const mine=(settings.pick||[]).filter(x=>!isLv(x));
  settings.pick=LEVELS.slice(0,+b.dataset.preset).map(l=>'L'+l).concat(mine);saveSettings();renderPick();build()};
$('#unitPick').onchange=()=>{settings.pick=[...document.querySelectorAll('#unitPick input:checked')].map(x=>x.value);saveSettings();build()};
$('#pickAll').onclick=()=>{settings.pick=[...LEVELS.map(l=>'L'+l),...units.map(u=>u.id)];saveSettings();renderPick();build()};
$('#pickNone').onclick=()=>{settings.pick=[];saveSettings();renderPick();build()};
$('#mSpell').onclick=()=>{settings.test='spell';syncSettings();saveSettings()};
$('#mChoice').onclick=()=>{settings.test='choice';syncSettings();saveSettings()};
$('#count').onchange=e=>{settings.count=+e.target.value||10;saveSettings();setupInfo()};
