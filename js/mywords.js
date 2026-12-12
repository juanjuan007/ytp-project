// 我的單字：建立／改名／刪除單元，在單元裡新增、編輯、搬移、刪除單字。
let editing=null; // 正在編輯的單字 id

function addUnit(name){
  const u={id:newId('u-'),name};
  units.push(u);
  settings.pick=[...new Set([...(settings.pick||[]),u.id])]; // 新單元預設會被勾選練習
  settings.curUnit=u.id;saveLocal();renderMine();renderPick();build();
  return u;
}
function openUnit(id){settings.curUnit=id;editing=null;saveLocal();renderMine()}

function renderMine(){
  if(!units.find(u=>u.id===settings.curUnit))settings.curUnit=units[0]?.id||null;
  const cu=settings.curUnit;
  $('#unitList').innerHTML=units.length?units.map(u=>`<button class="unit${u.id===cu?' on':''}" data-u="${esc(u.id)}" ${u.id===cu?'aria-current="true"':''}><span>${esc(u.name)}</span><i>${unitWords(u.id).length}</i></button>`).join('')
    :'<p class="note">還沒有單元。先在上面輸入名稱建立一個，例如「第一課」或「Unit 1」。</p>';
  $('#unitBody').hidden=!cu;
  $('#unitEmpty').hidden=!!cu;
  if(!cu)return;
  $('#uTitle').textContent=unitName(cu);
  const ws=unitWords(cu).sort((a,b)=>a.w.localeCompare(b.w));
  $('#uCount').textContent=ws.length+' 個單字';
  const opts=id=>units.map(u=>`<option value="${esc(u.id)}" ${u.id===id?'selected':''}>${esc(u.name)}</option>`).join('');
  $('#wordRows').innerHTML=ws.length?ws.map(v=>editing===v.id?`
    <tr data-id="${esc(v.id)}" class="edit">
      <td><input data-f="w" value="${esc(v.w)}" aria-label="單字"></td>
      <td><input data-f="pos" value="${esc(v.pos)}" aria-label="詞性"></td>
      <td><input data-f="m" value="${esc(v.m)}" aria-label="中文"></td>
      <td><input data-f="ex" value="${esc(v.ex)}" aria-label="例句"><select data-f="unit" aria-label="單元" style="margin-top:6px">${opts(v.unit)}</select></td>
      <td>${v.seen?'第 '+(v.box||0)+' 級':'未學'}</td>
      <td><div class="row"><button class="pri sm" data-act="save">儲存</button><button class="ghost sm" data-act="cancel">取消</button></div></td>
    </tr>`:`
    <tr data-id="${esc(v.id)}">
      <td><b>${esc(v.w)}</b></td><td>${esc(v.pos)}</td><td>${esc(v.m)}</td><td>${esc(v.ex)}</td>
      <td>${v.seen?'第 '+(v.box||0)+' 級':'未學'}</td>
      <td><div class="row"><button class="ghost sm" data-act="edit">編輯</button><button class="ghost sm" data-act="del">刪除</button></div></td>
    </tr>`).join(''):`<tr><td colspan="6" class="note">這個單元還沒有單字，從上面加入。</td></tr>`;
}

$('#unitAdd').onclick=()=>{
  const n=$('#unitName').value.trim();if(!n){$('#unitName').focus();return}
  addUnit(n);$('#unitName').value='';
};
$('#unitName').onkeydown=e=>{if(e.key==='Enter')$('#unitAdd').click()};
$('#unitList').onclick=e=>{const b=e.target.closest('[data-u]');if(b)openUnit(b.dataset.u)};
$('#uRename').onclick=()=>{
  const u=units.find(x=>x.id===settings.curUnit);if(!u)return;
  ask('單元改名','輸入新的單元名稱：',v=>{if(v){u.name=v;saveLocal();renderMine();renderPick()}},u.name);
};
$('#uDel').onclick=()=>{
  const u=units.find(x=>x.id===settings.curUnit);if(!u)return;
  const n=unitWords(u.id).length;
  ask('刪除單元',`確定刪除「${u.name}」${n?`和裡面的 ${n} 個單字（含學習紀錄）`:''}？`,()=>{
    for(const w of unitWords(u.id))delete P[w.id];
    units=units.filter(x=>x.id!==u.id);settings.pick=(settings.pick||[]).filter(x=>x!==u.id);settings.curUnit=null;
    saveLocal();renderMine();renderPick();build();
  });
};
$('#uPractice').onclick=()=>{sess=null;show('setup');settings.pick=[settings.curUnit];saveLocal();renderPick();build();location.hash='vocab'};

$('#wordRows').onclick=e=>{
  const b=e.target.closest('[data-act]');if(!b)return;
  const tr=b.closest('tr'),id=tr.dataset.id,act=b.dataset.act;
  if(act==='edit'){editing=id;renderMine();$('#wordRows tr.edit input')?.focus()}
  else if(act==='cancel'){editing=null;renderMine()}
  else if(act==='save'){
    const f=k=>tr.querySelector(`[data-f="${k}"]`).value.trim();
    const w=f('w');if(!/^[A-Za-z][A-Za-z '\-]*$/.test(w)){tr.querySelector('[data-f="w"]').focus();return}
    P[id]={...P[id],w,pos:f('pos'),m:f('m')||'（未填意思）',ex:f('ex'),unit:f('unit')};
    editing=null;persist(id);renderMine();renderPick();build();
  }
  else if(act==='del')ask('刪除單字',`確定刪除「${P[id]?.w}」和它的學習紀錄？`,()=>{delete P[id];persist(id);renderMine();renderPick();build()});
};
$('#wordRows').onkeydown=e=>{
  if(e.target.tagName!=='INPUT')return;
  if(e.key==='Enter')e.target.closest('tr').querySelector('[data-act="save"]').click();
  if(e.key==='Escape'){editing=null;renderMine()}
};

function parseLines(){
  return $('#addTxt').value.split('\n').map(l=>l.trim()).filter(Boolean).map(l=>{
    const [w,...rest]=l.split(/[,，\t]/);return {w:w.trim(),m:rest.join('，').trim()};
  }).filter(x=>/^[A-Za-z][A-Za-z '\-]*$/.test(x.w));
}
function addItems(items){
  const cu=settings.curUnit;if(!cu){$('#addMsg').textContent='請先建立或選擇一個單元。';return}
  const have=new Set(unitWords(cu).map(v=>v.w.toLowerCase()));
  let n=0;
  for(const it of items){
    if(have.has(it.w.toLowerCase()))continue;
    const id='c-'+cu+'-'+slug(it.w);
    P[id]={w:it.w,m:it.m||'（未填意思）',pos:it.pos||'',ex:it.ex||'',custom:true,unit:cu,seen:false,box:0,due:0};
    have.add(it.w.toLowerCase());persist(id);n++;
  }
  $('#addMsg').textContent=n?`已加入 ${n} 個單字到「${unitName(cu)}」。`:'沒有新的單字（可能已在這個單元裡，或格式不對）。';
  if(n){$('#addTxt').value='';renderMine();renderPick();build()}
}
$('#addBtn').onclick=()=>addItems(parseLines());
