// 頁面切換、AI 金鑰設定、備份匯出匯入，以及啟動。這個檔案要最後載入。
/* ---------- routing ---------- */
function route(){
  const e=location.hash==='#essay';
  $('#vocab').hidden=e;$('#essay').hidden=!e;
  $('#nv').toggleAttribute('aria-current',!e);$('#ne').toggleAttribute('aria-current',e);
  if(!e)$('#nv').setAttribute('aria-current','page');else $('#ne').setAttribute('aria-current','page');
}
addEventListener('hashchange',route);route();
syncSettings();mineList();build();
$('#syncNote').textContent='進度自動存在這台裝置的瀏覽器。';

/* ---------- key ---------- */
$('#keyBtn').onclick=e=>{e.preventDefault();$('#keyIn').value=getKey();$('#keyMsg').textContent=getKey()?'已儲存金鑰。':'尚未設定金鑰。';$('#keyModal').hidden=false;$('#keyIn').focus()};
$('#keyNo').onclick=()=>{$('#keyModal').hidden=true};
$('#keyOk').onclick=()=>{const v=$('#keyIn').value.trim();try{localStorage.setItem(KEY,v)}catch(e){}client=null;$('#keyMsg').textContent=v?'已儲存。':'已清除。';if(v)setTimeout(()=>{$('#keyModal').hidden=true},600)};
$('#keyDel').onclick=()=>{try{localStorage.removeItem(KEY)}catch(e){}client=null;$('#keyIn').value='';$('#keyMsg').textContent='已清除金鑰。'};

/* ---------- backup ---------- */
$('#exp').onclick=()=>{
  const blob=new Blob([JSON.stringify({app:'wordwrite',v:1,P,settings},null,1)],{type:'application/json'});
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='wordwrite-進度-'+today()+'.json';document.body.appendChild(a);a.click();a.remove();
  $('#bkMsg').textContent='已下載備份檔。';
};
$('#imp').onchange=async e=>{
  const f=e.target.files[0];if(!f)return;
  try{const d=JSON.parse(await f.text());if(d.app!=='wordwrite'||!d.P)throw 0;
    ask('匯入進度','匯入會合併備份檔中的進度（同一個字以較新的紀錄為準），確定嗎？',()=>{
      for(const [id,v] of Object.entries(d.P)){if(!P[id]||(v.due||0)>=(P[id].due||0))P[id]=v}
      if(d.settings)Object.assign(settings,d.settings);
      saveLocal();syncSettings();mineList();build();$('#bkMsg').textContent='匯入完成。'});
  }catch(err){$('#bkMsg').textContent='這不是正確的備份檔。'}
  e.target.value='';
};
