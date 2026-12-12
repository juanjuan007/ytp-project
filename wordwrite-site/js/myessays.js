// 我的作文（每次批改的紀錄）與文法錯誤（從批改紀錄整理出來的錯誤清單）。存在 localStorage 的 wordwrite.v1.essays。
const EKEY=LS+'.essays';
let ESSAYS=[];
try{ESSAYS=JSON.parse(localStorage.getItem(EKEY)||'[]')||[]}catch(e){ESSAYS=[]}
function saveEssays(){try{localStorage.setItem(EKEY,JSON.stringify(ESSAYS))}catch(e){alert('儲存空間已滿，請刪掉一些作文。')}}
function saveEssay(o){
  const first=(o.text.split('\n').find(x=>x.trim())||'').trim();
  ESSAYS.unshift({id:'e'+Date.now().toString(36),d:today(),t:o.topic||first.split(/\s+/).slice(0,6).join(' ')+(first.split(/\s+/).length>6?'…':''),lvl:o.lvl,text:o.text,r:o.r});
  saveEssays();
}
const essayTitle=e=>e.t||'未命名作文';

/* ---------- 我的作文 ---------- */
function renderEssays(){
  $('#esList').innerHTML=ESSAYS.length?`<div class="scroll"><table class="wt"><thead><tr><th>題目</th><th>日期</th><th>分數</th><th>錯誤</th><th></th></tr></thead><tbody>${ESSAYS.map(e=>`<tr data-e="${esc(e.id)}"><td><button class="link strong" data-open>${esc(essayTitle(e))}</button></td><td>${esc(e.d)}</td><td>${esc(e.r.score)} / ${esc(e.r.scale||100)}</td><td>${(e.r.errors||[]).length}</td><td><button class="sm" data-del>刪除</button></td></tr>`).join('')}</tbody></table></div>`:'<p class="note">還沒有作文</p>';
}
$('#esList').onclick=e=>{
  const tr=e.target.closest('[data-e]');if(!tr)return;const es=ESSAYS.find(x=>x.id===tr.dataset.e);if(!es)return;
  if(e.target.closest('[data-del]'))return ask('刪除作文',`確定刪除「${essayTitle(es)}」？它的文法錯誤也會一起刪除。`,()=>{ESSAYS=ESSAYS.filter(x=>x!==es);saveEssays();renderEssays()});
  if(e.target.closest('[data-open]')){
    $('#essayTxt').value=es.text;$('#topic').value=es.t||'';if(es.lvl)$('#lvl').value=es.lvl;wc();
    result=es.r;text0=es.text;curTitle=essayTitle(es);location.hash='essay';showResult();
  }
};

/* ---------- 文法錯誤 ---------- */
let gmType='全部';
// 只收文法類錯誤（拼字、用字屬於單字，不放進來）
const isGrammar=e=>e.cat?e.cat==='文法句構':!/拼字|用字/.test(e.type||'');
const allErrors=()=>ESSAYS.flatMap(es=>(es.r.errors||[]).map((x,i)=>({...x,es,i})).filter(x=>x.original&&!x.hide&&isGrammar(x)));
function renderGrammar(){
  const all=allErrors(),cnt={};all.forEach(x=>{const t=x.type||'其他';cnt[t]=(cnt[t]||0)+1});
  const types=['全部',...Object.keys(cnt).sort((a,b)=>cnt[b]-cnt[a])];if(!types.includes(gmType))gmType='全部';
  $('#gmTypes').innerHTML=all.length?types.map(t=>`<button class="sm" data-t="${esc(t)}" aria-pressed="${t===gmType}">${esc(t)} ${t==='全部'?all.length:cnt[t]}</button>`).join(''):'';
  const list=all.filter(x=>gmType==='全部'||(x.type||'其他')===gmType);
  $('#gmRows').innerHTML=list.length?list.map(x=>`<tr data-e="${esc(x.es.id)}" data-i="${x.i}"><td><s>${esc(x.original)}</s></td><td><b>${esc(x.correction||'')}</b></td><td>${esc(x.type||'')}</td><td>${esc(x.explanation||'')}</td><td class="note">${esc(essayTitle(x.es))}<br>${esc(x.es.d)}</td><td><button class="sm" data-rm>移出</button></td></tr>`).join('')
    :'<tr><td colspan="6" class="note">沒有文法錯誤</td></tr>';
}
$('#gmTypes').onclick=e=>{const b=e.target.closest('[data-t]');if(b){gmType=b.dataset.t;renderGrammar()}};
$('#gmRows').onclick=e=>{
  if(!e.target.closest('[data-rm]'))return;const tr=e.target.closest('tr');
  const es=ESSAYS.find(x=>x.id===tr.dataset.e);if(es&&es.r.errors[+tr.dataset.i]){es.r.errors[+tr.dataset.i].hide=true;saveEssays();renderGrammar()}
};
