// 頁面切換、AI 金鑰設定、備份匯出匯入，以及啟動。這個檔案要最後載入。
/* ---------- routing ---------- */
const VIEWS=['vocab','words','wrong','read','articles','essay','essays','grammar','settings'];
const ALIAS={notes:'wrong'};
function route(){
  const h=location.hash.slice(1);
  if(ALIAS[h]){location.replace('#'+ALIAS[h]);return}
  const v=VIEWS.includes(h)?h:'vocab';
  for(const k of VIEWS){$('#'+k).hidden=k!==v;const a=$('#n-'+k);if(k===v){a.setAttribute('aria-current','page');a.scrollIntoView?.({block:'nearest',inline:'nearest'})}else a.removeAttribute('aria-current')}
  if(v==='vocab')renderPick();
  if(v==='wrong')renderWrong();
  if(v==='articles'){if($('#gOut').hidden)renderNotes()}
  if(v==='essays')renderEssays();
  if(v==='grammar')renderGrammar();
  if(v==='settings'){$('#keyIn').value=getKey();$('#keyMsg').textContent=getKey()?'已儲存金鑰':'尚未設定金鑰'}
  scrollTo(0,0); // 網址的 #vocab 會讓瀏覽器捲到該區塊，捲回頂端讓頁首保持可見
}
addEventListener('hashchange',route);
addEventListener('load',()=>scrollTo(0,0));
saveLocal();syncSettings();renderMine();build();route();
$('#syncNote').textContent='v14';

/* ---------- key ---------- */
$('#keyOk').onclick=()=>{const v=$('#keyIn').value.trim();try{v?localStorage.setItem(KEY,v):localStorage.removeItem(KEY)}catch(e){}$('#keyMsg').textContent=v?'已儲存':'已清除'};
$('#keyDel').onclick=()=>{try{localStorage.removeItem(KEY)}catch(e){}$('#keyIn').value='';$('#keyMsg').textContent='已清除'};

/* ---------- backup ---------- */
$('#exp').onclick=()=>{
  const blob=new Blob([JSON.stringify({app:'wordwrite',v:4,P,units,settings,notes:NOTES,essays:ESSAYS},null,1)],{type:'application/json'});
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='wordwrite-進度-'+today()+'.json';document.body.appendChild(a);a.click();a.remove();
  $('#bkMsg').textContent='已下載備份檔。';
};
$('#imp').onchange=async e=>{
  const f=e.target.files[0];if(!f)return;
  try{const d=JSON.parse(await f.text());if(d.app!=='wordwrite'||!d.P)throw 0;
    ask('匯入進度','匯入會合併備份檔中的進度（同一個字以較新的紀錄為準），確定嗎？',()=>{
      for(const [id,v] of Object.entries(d.P)){if(!P[id]||(v.due||0)>=(P[id].due||0))P[id]=v}
      for(const u of d.units||[])if(!units.find(x=>x.id===u.id))units.push(u);
      for(const v of Object.values(P))if(v.custom&&!v.unit){let u=units.find(x=>x.id==='u-misc');if(!u){u={id:'u-misc',name:'未分類'};units.push(u)}v.unit=u.id}
      for(const nt of d.notes||[])if(!NOTES.find(x=>x.id===nt.id))NOTES.push(nt);saveNotes();renderNotes();
      for(const es of d.essays||[])if(!ESSAYS.find(x=>x.id===es.id))ESSAYS.push(es);saveEssays();
      if(d.settings)Object.assign(settings,d.settings,{pick:[...new Set([...(settings.pick||[]),...(d.settings.pick||[])])]});
      saveLocal();syncSettings();renderMine();build();$('#bkMsg').textContent='匯入完成。'});
  }catch(err){$('#bkMsg').textContent='這不是正確的備份檔。'}
  e.target.value='';
};
