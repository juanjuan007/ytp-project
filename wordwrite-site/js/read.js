// 文章剖析：貼上文章 → 剖析主旨、段落功能與段落之間的邏輯、語境中的字義、理解測驗 → 自己決定要不要加入「文法筆記」。
// 剖析用的提示詞（prompt）在這個檔案裡。文法筆記存在 localStorage 的 wordwrite.v1.notes，最近一次剖析（還沒加入筆記）存在 wordwrite.v1.readDraft。
/* ---------- notes storage ---------- */
const NKEY=LS+'.notes';
let NOTES=[];
try{NOTES=JSON.parse(localStorage.getItem(NKEY)||'[]')||[]}catch(e){NOTES=[]}
const DKEY=LS+'.readDraft';
let DRAFT=null;try{DRAFT=JSON.parse(localStorage.getItem(DKEY)||'null')}catch(e){}
function saveDraft(){try{DRAFT?localStorage.setItem(DKEY,JSON.stringify(DRAFT)):localStorage.removeItem(DKEY)}catch(e){}}
function saveNotes(){try{localStorage.setItem(NKEY,JSON.stringify(NOTES))}catch(e){alert('儲存空間已滿，請刪掉一些筆記。')}}
const paras=t=>t.replace(/\r/g,'').split(/\n\s*\n|\n/).map(x=>x.trim()).filter(Boolean);
const sentences=p=>p.split(/(?<=[.!?]["”’]?)\s+(?=[A-Z"“‘])/);
const reEsc=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');

/* ---------- input view ---------- */
let sampleI=0;
const rwc=()=>{const n=($('#rdTxt').value.match(/[A-Za-z']+/g)||[]).length;$('#rdWc').textContent=n?n+' 字':''};
$('#rdTxt').oninput=rwc;
$('#rdPdf').onchange=async e=>{
  const f=e.target.files[0];e.target.value='';if(!f)return;
  if(!/\.pdf$/i.test(f.name)&&f.type!=='application/pdf'){$('#rdMsg').textContent='請選擇 PDF 檔';return}
  if(f.size>15*1024*1024){$('#rdMsg').textContent='檔案太大（上限 15 MB）';return}
  $('#rdPdfBtn').classList.add('busy');$('#rdMsg').innerHTML='<span class="spin"></span>讀取 PDF 中…';
  try{const r=await readPdf(f);if(!r.text)throw {code:'api'};
    if(r.title&&!$('#rdTitle').value.trim())$('#rdTitle').value=r.title;
    $('#rdTxt').value=r.text;rwc();$('#rdMsg').textContent=''}
  catch(err){$('#rdMsg').textContent=aiErr(err)}
  $('#rdPdfBtn').classList.remove('busy');
};
$('#rdSample').onclick=()=>{const s=READ_SAMPLES[sampleI++%READ_SAMPLES.length];$('#rdTitle').value=s.t;$('#rdTxt').value=s.text;rwc()};
function renderNotes(){
  $('#noteList').innerHTML=NOTES.length?NOTES.map(n=>`<button class="noteItem" data-n="${esc(n.id)}"><b>${esc(n.t)}</b><span>${esc(n.d)}${n.r&&n.r.questions?.length?`・測驗 ${Object.keys(n.qa||{}).length?qScore(n)+' / '+n.r.questions.length:'未作答'}`:''}</span></button>`).join(''):'<p class="note">還沒有文章</p>';
}
$('#noteList').onclick=e=>{const b=e.target.closest('[data-n]');if(b)openNote(b.dataset.n)};
const qScore=n=>(n.r.questions||[]).filter(q=>q&&q.options).filter((q,i)=>n.qa&&n.qa[i]===q.answer).length;

/* ---------- analyse ---------- */
$('#rdGo').onclick=async()=>{
  const text=$('#rdTxt').value.trim(),ps=paras(text);
  if((text.match(/[A-Za-z']+/g)||[]).length<60){$('#rdMsg').textContent='文章太短，至少貼一段完整的文章。';return}
  const b=$('#rdGo');b.disabled=true;$('#rdMsg').innerHTML='<span class="spin"></span>解析中…';
  const numbered=ps.map((p,i)=>`[P${i+1}] ${p}`).join('\n\n');
  const prompt=`You are an English reading teacher in Taiwan. Your student is a senior-high student (preparing for the GSAT, CEFR B1-B2). They know many words from word lists but struggle with two things:
(1) understanding a word whose meaning in this context differs from the first meaning they memorized (polysemy, figurative use, phrasal verbs, collocations);
(2) following the logic of a whole article, not just single sentences: the main idea, what each paragraph does, and how paragraphs connect.
Analyse the magazine-style article below. All explanations must be in Traditional Chinese (Taiwan usage), short and clear, like good class notes.
Return ONLY JSON with this shape:
{"title":"article title (use the given one if any, otherwise make a short one)",
 "gist":"全文主旨，一到兩句中文",
 "structure":"整篇的結構，用箭頭寫，例如：現象 → 原因 → 好處 → 限制 → 結論",
 "tone":"作者的態度或語氣，一句中文",
 "paragraphs":[{"role":"段落功能（2-4 字，例如：開場、提出問題、論點、舉例、轉折、讓步、反方意見、結論）","summary":"這段在說什麼，一句中文","link":"這段和前一段的關係，一句中文（第一段寫它如何引起讀者興趣）"}],
 "connectors":[{"text":"exact words copied from the article, e.g. However / In fact / This does not mean","p":paragraph number,"function":"轉折|因果|舉例|補充|對比|讓步|總結|時間","note":"它在這裡連接了什麼，一句中文"}],
 "grammar":[{"text":"the exact words in the article that show the structure (copy exactly, keep it short)","p":paragraph number,"point":"文法名稱，例如：分詞構句、關係子句、倒裝句、假設語氣、強調句","note":"這句怎麼用這個文法、意思是什麼，一兩句中文"}],
 "words":[{"text":"the exact form as it appears in the article (copy exactly; a phrase is fine)","p":paragraph number,"lemma":"dictionary form","pos":"n./v./adj./adv./phr.","here":"在這篇文章裡的意思","common":"學生最先背到的常見意思","clue":"從上下文哪裡看出來，一句中文"}],
 "questions":[{"type":"主旨|段落功能|語境字義|指涉|推論|作者態度","q":"question in English, GSAT reading style","options":["A","B","C","D"],"answer":index 0-3,"explain":"中文解析，指出答案在第幾段、靠什麼線索"}]}
Rules:
- "paragraphs" must have exactly ${ps.length} items, in order, matching [P1]..[P${ps.length}].
- "words": 6 to 10 items, choosing words or phrases whose meaning HERE is different from (or narrower than) their most common meaning, or phrasal verbs / collocations that can't be understood word by word. Skip easy words whose meaning is obvious.
- "grammar": 3 to 6 sentence patterns worth learning for a senior-high student (e.g. participle clauses, relative clauses, inversion, conditionals, cleft sentences, "not ... but ...", "the more ... the more ..."). Do not repeat the connectors.
- "connectors": every important signpost that shows the article's logic, in order.
- "questions": 6 questions: 1 主旨, 2 段落功能 or 推論, 2 語境字義 (ask what a word means in this context, with the common meaning as a distractor), 1 指涉 or 作者態度. Put the correct answer in varied positions.
Article:
${$('#rdTitle').value.trim()?'Title: '+$('#rdTitle').value.trim()+'\n':''}${numbered}`;
  try{
    const r=await askJSON(prompt);
    DRAFT={id:'n'+Date.now().toString(36),t:String(r.title||$('#rdTitle').value||'未命名文章'),d:today(),text:ps.join('\n\n'),r,my:'',qa:{}};
    saveDraft();syncLast();$('#rdMsg').textContent='';showDraft();
  }catch(e){$('#rdMsg').textContent=aiErr(e)}
  b.disabled=false;
};

/* ---------- note view ---------- */
function openNote(id){const n=NOTES.find(x=>x.id===id);if(!n)return;$('#nList').hidden=true;$('#gOut').hidden=false;renderNote(n,true,$('#gOut'))}
function showDraft(){if(!DRAFT)return;$('#rdIn').hidden=true;$('#rdOut').hidden=false;renderNote(DRAFT,false,$('#rdOut'))}
function renderNote(n,saved,o){
  ($('#rdOut')===o?$('#gOut'):$('#rdOut')).innerHTML='';
  const inNotes=NOTES.some(x=>x.id===n.id);
  const r=n.r||{},ps=paras(n.text),P_=r.paragraphs||[],W=(r.words||[]).filter(w=>w&&w.text),C=(r.connectors||[]).filter(c=>c&&c.text),G=(r.grammar||[]).filter(g=>g&&g.text),Q=(r.questions||[]).filter(q=>q&&q.options);
  const sel=new Set();let pick=false; // 選字模式：被選的字（小寫）
  const has=(p,t)=>new RegExp('(^|[^A-Za-z])'+reEsc(t)+'(?![A-Za-z])','i').test(p);
  const paraHTML=(p,i)=>{
    if(pick)return esc(p).replace(/[A-Za-z][A-Za-z'’-]*/g,w=>`<span class="tk${sel.has(w.toLowerCase())?' sel':''}" data-tk="${w}">${w}</span>`);
    const sp=[];
    const put=(txt,cls,k)=>{const m=new RegExp('(^|[^A-Za-z])('+reEsc(txt)+')(?![A-Za-z])','i').exec(p);if(!m)return;const a=m.index+m[1].length,b=a+m[2].length;if(sp.some(s=>a<s.b&&b>s.a))return;sp.push({a,b,cls,k})};
    W.forEach((w,k)=>{if(+w.p===i+1)put(w.text,'cw',k)});
    G.forEach((g,k)=>{if(+g.p===i+1)put(g.text,'cg',k)});
    C.forEach((c,k)=>{if(+c.p===i+1)put(c.text,'cn',k)});
    sp.sort((x,y)=>x.a-y.a);let h='',c=0;
    for(const s of sp){const t=esc(p.slice(s.a,s.b));h+=esc(p.slice(c,s.a))+(s.cls==='cw'?`<button class="hl cw" data-w="${s.k}">${t}</button>`:s.cls==='cg'?`<button class="hl cg" data-g="${s.k}">${t}</button>`:`<span class="cn">${t}</span>`);c=s.b}
    return h+esc(p.slice(c));
  };
  const sentOfT=(t,pn)=>{const p=ps[(+pn||1)-1]||n.text;return sentences(p).find(s=>has(s,t))||sentences(n.text.replace(/\n+/g,' ')).find(s=>has(s,t))||''};
  const sentOf=w=>sentOfT(w.text,w.p);
  const boldIn=(s,t)=>esc(s).replace(new RegExp('(^|[^A-Za-z])('+reEsc(esc(t))+')(?![A-Za-z])','i'),'$1<b>$2</b>');
  const wkey=w=>String(w.text).toLowerCase();
  const wordCard=(w,k)=>`<div class="wcard yel" id="wc${k}"><div class="wtop"><label class="chk"><input type="checkbox" data-sw="${k}" ${sel.has(wkey(w))?'checked':''}><span class="word">${esc(w.lemma||w.text)}</span></label><span class="pos">${esc(w.pos||'')}</span><span class="note">P${esc(w.p||'')}</span></div>
    <p class="ctx">${boldIn(sentOf(w),w.text)}</p>
    <dl><dt>這裡</dt><dd>${esc(w.here||'')}</dd><dt>常見</dt><dd>${esc(w.common||'')}</dd><dt>線索</dt><dd>${esc(w.clue||'')}</dd></dl></div>`;
  const gramCard=(g,k)=>`<div class="wcard blu" id="gc${k}"><div class="wtop"><span class="word gp">${esc(g.point||'')}</span><span class="note">P${esc(g.p||'')}</span></div>
    <p class="ctx">${boldIn(sentOfT(g.text,g.p),g.text)}</p><p class="gnote">${esc(g.note||'')}</p></div>`;
  const qHTML=(q,i)=>{const a=n.qa[i];return `<div class="q" data-q="${i}"><p><b>${i+1}.</b> ${esc(q.q)} <span class="note">${esc(q.type||'')}</span></p>
    <div class="qopts">${q.options.map((o,j)=>`<button data-o="${j}" class="${a===undefined?'':j===q.answer?'ok':j===a?'bad':''}" ${a!==undefined?'disabled':''}>${'ABCD'[j]}　${esc(o)}</button>`).join('')}</div>
    ${a!==undefined?`<p class="qexp">${esc(q.explain||'')}</p>`:''}</div>`};
  const addBtn=`<button class="${inNotes?'':'pri'} addNote" ${inNotes?'disabled':''}>${inNotes?'已加入我的文章':'加入我的文章'}</button>`;
  const paper=()=>ps.map((p,i)=>{const m=P_[i]||{};return `<div class="para"><div class="pside"><b>P${i+1}</b><span>${esc(m.role||'')}</span></div><div class="pbody"><p class="en">${paraHTML(p,i)}</p><div class="psum"><p>${esc(m.summary||'')}</p>${m.link?`<p class="plink">${esc(m.link)}</p>`:''}</div></div></div>`}).join('');
  o.innerHTML=`<div class="row" style="justify-content:space-between;margin-bottom:14px">${saved?'<button id="rdBack">← 我的文章</button><button id="rdDel">刪除</button>':'<button id="rdBack">← 換一篇</button>'+addBtn}</div>
  <h2 class="atitle">${esc(n.t)}</h2><p class="note" style="margin-top:0">${esc(n.d)}</p>
  <div class="gist"><div><p class="lbl">主旨</p><p>${esc(r.gist||'')}</p></div><div><p class="lbl">結構</p><p>${esc(r.structure||'')}</p></div>${r.tone?`<div><p class="lbl">語氣</p><p>${esc(r.tone)}</p></div>`:''}</div>
  <div class="rgrid">
   <div class="rmain">
    <div class="rtool"><h3 class="h3">全文</h3><span class="row"><button class="sm" id="rdPick" aria-pressed="false">選單字</button><button class="sm" id="rdSum" aria-pressed="true">段落重點</button></span></div>
    <div id="paper2">${paper()}</div>
    <h3 class="h3">段落之間</h3>
    <div class="conns">${C.map(c=>`<div><span class="cn">${esc(c.text)}</span><span class="tag">${esc(c.function||'')}</span><span class="note">P${esc(c.p||'')}</span><p>${esc(c.note||'')}</p></div>`).join('')||'<p class="note">—</p>'}</div>
   </div>
   <div class="rside">
    <h3 class="h3 ty">單字</h3><div class="wcards">${W.map(wordCard).join('')}</div>
    ${G.length?`<h3 class="h3 tb">文法</h3><div class="gcards">${G.map(gramCard).join('')}</div>`:''}
   </div>
  </div>
  <div class="setbar" hidden><span id="setN"></span><button class="pri" id="mkSet">建立單字集</button><span class="note" id="setMsg"></span></div>
  <h3 class="h3">測驗 <span class="note" id="qScore"></span></h3>
  <div class="qs">${Q.map(qHTML).join('')}</div>
  ${saved?`<h3 class="h3">我的筆記</h3><textarea id="myNote" style="min-height:140px">${esc(n.my||'')}</textarea>`:`<div class="row" style="margin-top:24px">${addBtn}</div>`}`;
  const score=()=>{const k=Object.keys(n.qa).length;$('#qScore').textContent=k?`${qScore(n)} / ${Q.length}`:''};score();
  if(saved){
    $('#rdBack').onclick=closeNote;
    $('#rdDel').onclick=()=>ask('刪除文章',`確定刪除「${n.t}」？`,()=>{NOTES=NOTES.filter(x=>x.id!==n.id);saveNotes();renderNotes();closeNote()});
    let tm;$('#myNote').oninput=e=>{n.my=e.target.value;clearTimeout(tm);tm=setTimeout(saveNotes,400)};
  }else{
    $('#rdBack').onclick=()=>{$('#rdOut').hidden=true;$('#rdOut').innerHTML='';$('#rdIn').hidden=false;scrollTo(0,0)};
    o.querySelectorAll('.addNote').forEach(b=>b.onclick=()=>{if(!NOTES.some(x=>x.id===n.id)){NOTES.unshift(n);saveNotes();renderNotes()}
      o.querySelectorAll('.addNote').forEach(x=>{x.textContent='已加入我的文章';x.disabled=true;x.classList.remove('pri')})});
  }
  /* 選字與建立單字集 */
  const syncSel=()=>{const bar=o.querySelector('.setbar');bar.hidden=!sel.size&&!pick;$('#setN').textContent=`已選 ${sel.size} 個字`;$('#mkSet').disabled=!sel.size;
    o.querySelectorAll('[data-sw]').forEach(c=>{c.checked=sel.has(wkey(W[+c.dataset.sw]))})};
  const toggle=k=>{sel.has(k)?sel.delete(k):sel.add(k);syncSel()};
  $('#rdPick').onclick=e=>{pick=!pick;e.target.setAttribute('aria-pressed',pick);$('#paper2').innerHTML=paper();$('#paper2').classList.toggle('picking',pick);syncSel()};
  o.querySelector('.wcards').onchange=e=>{const c=e.target.closest('[data-sw]');if(c){const k=wkey(W[+c.dataset.sw]);c.checked?sel.add(k):sel.delete(k);syncSel();if(pick)$('#paper2').innerHTML=paper()}};
  $('#mkSet').onclick=async()=>{
    const b=$('#mkSet');b.disabled=true;$('#setMsg').innerHTML='<span class="spin"></span>';
    const known=[],unknown=[];
    for(const k of sel){const w=W.find(x=>wkey(x)===k||String(x.lemma||'').toLowerCase()===k);
      if(w)known.push({w:String(w.lemma||w.text),m:String(w.here||''),pos:String(w.pos||''),ex:sentOf(w)});else unknown.push({word:k,sentence:sentOfT(k)})}
    try{
      if(unknown.length){
        const out=await askJSON(`For each English word below, give its dictionary form, part of speech (n. v. adj. adv. phr.), and its meaning IN THE GIVEN SENTENCE in short Traditional Chinese (Taiwan usage). Return ONLY JSON: {"items":[{"word":"as given","lemma":"dictionary form","pos":"v.","m":"中文"}]}\n${JSON.stringify(unknown)}`);
        for(const u of unknown){const x=(out.items||[]).find(i=>String(i.word).toLowerCase()===u.word)||{};known.push({w:String(x.lemma||u.word),m:String(x.m||''),pos:String(x.pos||''),ex:u.sentence})}
      }
      const name=n.t.slice(0,40);let un=units.find(x=>x.name===name);if(!un)un=addUnit(name);else settings.curUnit=un.id;
      addItems(known);$('#setMsg').textContent=`已加入「${name}」`;sel.clear();if(pick)$('#paper2').innerHTML=paper();syncSel();o.querySelector('.setbar').hidden=false;
    }catch(e){$('#setMsg').textContent=aiErr(e)}
    b.disabled=!sel.size;
  };
  $('#rdSum').onclick=e=>{const on=e.target.getAttribute('aria-pressed')!=='true';e.target.setAttribute('aria-pressed',on);$('#paper2').classList.toggle('nosum',!on)};
  $('#paper2').onclick=e=>{
    const t=e.target.closest('[data-tk]');if(t){const k=t.dataset.tk.toLowerCase();toggle(k);o.querySelectorAll('[data-tk]').forEach(x=>{if(x.dataset.tk.toLowerCase()===k)x.classList.toggle('sel',sel.has(k))});return}
    const b=e.target.closest('.hl');if(!b)return;const c=b.dataset.w!==undefined?$('#wc'+b.dataset.w):$('#gc'+b.dataset.g);if(!c)return;
    o.querySelectorAll('.wcard.on,.hl.on').forEach(x=>x.classList.remove('on'));o.querySelectorAll('.wcard.inl').forEach(x=>x.remove());b.classList.add('on');
    if(matchMedia('(max-width:860px)').matches){const k=c.cloneNode(true);k.removeAttribute('id');k.classList.add('inl','on');k.querySelectorAll('input').forEach(x=>x.remove());b.closest('.para').after(k)}
    else{c.classList.add('on');c.scrollIntoView({block:'nearest',behavior:'smooth'})}};
  o.querySelector('.qs').onclick=e=>{const b=e.target.closest('[data-o]');if(!b)return;const qd=b.closest('.q'),i=+qd.dataset.q;if(n.qa[i]!==undefined)return;
    n.qa[i]=+b.dataset.o;(saved||NOTES.some(x=>x.id===n.id))?saveNotes():saveDraft();qd.outerHTML=qHTML(Q[i],i);score();renderNotes()};
  scrollTo(0,0);
}
function closeNote(){$('#gOut').hidden=true;$('#gOut').innerHTML='';$('#nList').hidden=false;renderNotes();scrollTo(0,0)}
$('#rdLast').onclick=showDraft;
const syncLast=()=>{$('#rdLast').hidden=!DRAFT};
renderNotes();syncLast();
