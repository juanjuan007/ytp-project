// 單字筆記（原本的錯題本）：列出練習時錯過的字（P[id].wrong = 累積錯的次數），可以直接拿來練習。
const fmtDay=t=>{if(!t)return '';const d=new Date(t);return (d.getMonth()+1)+'/'+d.getDate()};
const wrongList=()=>Object.entries(P).filter(([,v])=>v.wrong>0).map(([id,v])=>({id,...v})).sort((a,b)=>b.wrong-a.wrong||String(b.lastWrong).localeCompare(String(a.lastWrong)));

function renderWrong(){
  const ws=wrongList();
  $('#wbGo').disabled=!ws.length;$('#wbClear').disabled=!ws.length;
  $('#wbRows').innerHTML=ws.length?ws.map(v=>`<tr data-id="${esc(v.id)}"><td><b>${esc(v.w||v.id.replace(/^[bc]-/,''))}</b></td><td>${esc(v.g||v.m||'')}</td><td>${v.wrong}</td><td>${esc(String(v.lastWrong||'').slice(5).replace('-','/'))}</td><td>${v.due&&v.due>Date.now()?fmtDay(v.due):'今天'}</td><td><button class="sm" data-rm>移出</button></td></tr>`).join('')
    :'<tr><td colspan="6" class="note">沒有錯題</td></tr>';
}
// 把 P 裡的紀錄還原成完整的字卡（內建字要先載入對應的 Level 檔）
async function cardsFor(list){
  const lv=[...new Set(list.filter(v=>!v.custom&&v.lvl).map(v=>String(v.lvl)))];
  await Promise.all(lv.map(l=>WB.load(l)));
  return list.map(v=>{
    if(v.custom)return {...v,s:[[v.pos||'',v.m||'']],ex:v.ex?[[v.ex,'']]:[]};
    const b=(WB.d[v.lvl]||[]).find(x=>x.id===v.id);
    return b?{...b,...v,s:b.s,ex:b.ex}:null;
  }).filter(Boolean);
}
$('#wbGo').onclick=async()=>{
  const n=+$('#wbN').value,ws=wrongList();
  $('#wbMsg').textContent='準備中…';
  try{
    const cards=await cardsFor(n?ws.slice(0,n):ws);
    $('#wbMsg').textContent='';
    location.hash='vocab';
    startSession(cards);
  }catch(e){$('#wbMsg').textContent='字庫載入失敗，請重新整理再試。'}
};
$('#wbRows').onclick=e=>{
  if(!e.target.closest('[data-rm]'))return;
  const id=e.target.closest('tr').dataset.id;
  if(P[id]){P[id]={...P[id],wrong:0};persist(id)}
  renderWrong();stats();
};
$('#wbClear').onclick=()=>ask('清空單字筆記','確定把所有字移出單字筆記？學習進度和複習日期不會改變。',()=>{
  for(const id in P)if(P[id].wrong)P[id]={...P[id],wrong:0};
  saveLocal();renderWrong();stats();
});

/* ---------- 筆記分頁 ---------- */
function noteTab(t){$('#tWord').setAttribute('aria-pressed',t==='w');$('#tGram').setAttribute('aria-pressed',t==='g');$('#pWord').hidden=t!=='w';$('#pGram').hidden=t!=='g';settings.noteTab=t;saveLocal()}
$('#tWord').onclick=()=>noteTab('w');$('#tGram').onclick=()=>noteTab('g');
noteTab(settings.noteTab==='g'?'g':'w');
