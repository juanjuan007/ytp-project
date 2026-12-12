// 改作文：送出批改、顯示紅筆標註與錯誤清單。批改的提示詞（prompt）在這個檔案裡。
/* ---------- essay ---------- */
const SAMPLE=`Last summer, I go to Kenting with my family. It was the most happiest trip in my life. We swimmed in the sea and eat many delicious seafood. In the night, we walk on the beach and seen many stars in the sky. I think travel can let us relax and learn many new things. Although the weather was very hot, but we still had a great time. I hope I can went there again next year.`;
const wc=()=>{const n=($('#essayTxt').value.match(/[A-Za-z']+/g)||[]).length;$('#wc').textContent=n+' 字'};
$('#essayTxt').oninput=()=>{wc();try{localStorage.setItem(LS+'.draft',$('#essayTxt').value)}catch(e){}};
try{$('#essayTxt').value=localStorage.getItem(LS+'.draft')||''}catch(e){}
wc();
$('#sample').onclick=()=>{$('#essayTxt').value=SAMPLE;$('#topic').value='An Unforgettable Trip';wc()};
const LV={junior:'Taiwanese junior-high student (CEFR A2)',senior:'Taiwanese senior-high student preparing for the GSAT English writing section (CEFR B1-B2)',adult:'university student / TOEIC or IELTS learner (CEFR B2-C1)'};
let result=null,text0='';
$('#check').onclick=async()=>{
  const t=$('#essayTxt').value.trim();
  if(t.split(/\s+/).length<5){$('#result').innerHTML='<div class="msg">請先貼上至少幾句英文。</div>';return}
  const b=$('#check');b.disabled=true;
  $('#result').innerHTML='<div class="msg"><span class="spin"></span>批改中…</div>';$('#marked').innerHTML='';
  const lvl=$('#lvl').value,topic=$('#topic').value.trim();
  const prompt=`You are a kind, precise English writing teacher for a ${LV[lvl]}. Correct the essay below.
Rules:
- Find every grammar, spelling, word choice, punctuation, and collocation error. Do not rewrite for style unless something is clearly unnatural (type "用字" for that).
- "original" must be copied EXACTLY from the essay (same case and punctuation), as short as possible but long enough to be unique (2-6 words is typical). List errors in the order they appear.
- "explanation" is in Traditional Chinese (Taiwan), 1-2 sentences, explaining the rule simply, like a teacher would.
- "type" is one of: 文法, 時態, 拼字, 用字, 標點, 句構.
- "corrected" is the full essay with only the errors fixed, keeping paragraphs.
- Score: ${lvl==='senior'?`use the official GSAT (學測) English writing rubric. Score each of 4 items from 0 to 5, total 20:
  內容: 優 5-4 主題(句)清楚切題，並有具體、完整的相關細節支持 / 可 3 主題不夠清楚或突顯，部分相關敘述發展不全 / 差 2-1 主題不明，大部分相關敘述發展不全或與主題無關 / 劣 0 文不對題或沒寫
  組織: 優 5-4 重點分明，有開頭、發展、結尾，前後連貫，轉承語使用得當 / 可 3 重點安排不妥，前後發展比例與轉承語使用欠妥 / 差 2-1 重點不明、前後不連貫 / 劣 0 全文毫無組織或未按提示寫作
  文法句構: 優 5-4 全文幾無文法、格式、標點錯誤，文句結構富變化 / 可 3 文法、格式、標點錯誤少，且未影響文意之表達 / 差 2-1 文法、格式、標點錯誤多，且明顯影響文意之表達 / 劣 0 全文文法錯誤嚴重，導致文意不明
  字彙拼字: 優 5-4 用字精確、得宜，且幾無拼字、大小寫錯誤 / 可 3 字詞單調、重複，用字偶有不當，少許拼字、大小寫錯誤，但不影響文意之表達 / 差 2-1 用字、拼字、大小寫錯誤多，明顯影響文意之表達 / 劣 0 只寫出或抄襲與題意有關的零碎字詞
  If the essay is off-topic (文不對題) or empty, ALL four items are 0.
  Put the four items in "rubric" (in this order), each with "item", "score", "level" (優/可/差/劣) and "comment" (one short sentence in Traditional Chinese explaining why). "score" is their sum.`:'a 0-100 score; "rubric" may be an empty array'}.
- "strengths" and "tips": 2-3 short items each, in Traditional Chinese.
Return ONLY JSON:
{"score":number,"scale":${lvl==='senior'?20:100},"rubric":[{"item":"內容","score":4,"level":"優","comment":"..."}],"summary":"一句中文總評","errors":[{"original":"...","correction":"...","type":"文法","explanation":"..."}],"corrected":"...","strengths":["..."],"tips":["..."]}
${topic?'Topic: '+topic+'\n':''}Essay:
"""
${t}
"""`;
  try{result=await askJSON(prompt);text0=t;
    if(Array.isArray(result.rubric)&&result.rubric.length){result.score=result.rubric.reduce((a,x)=>a+(+x.score||0),0)}
    saveEssay({topic,lvl,text:t,r:result});showResult()}
  catch(e){$('#result').innerHTML=`<div class="msg">${esc(aiErr(e))}</div>`}
  b.disabled=false;
};
function showResult(){
  const r=result,errs=(r.errors||[]).filter(e=>e&&e.original);
  // locate errors in text
  let pos=0;const spans=[];
  errs.forEach((e,i)=>{let k=text0.indexOf(e.original,pos);if(k<0)k=text0.indexOf(e.original);
    if(k>=0&&!spans.some(s=>k<s.b&&k+e.original.length>s.a)){spans.push({a:k,b:k+e.original.length,i});pos=k+e.original.length}});
  spans.sort((x,y)=>x.a-y.a);
  let html='',c=0;
  for(const s of spans){html+=esc(text0.slice(c,s.a))+`<mark class="err" data-i="${s.i}">${esc(text0.slice(s.a,s.b))}<sup>${s.i+1}</sup></mark><ins class="fix">${esc(errs[s.i].correction)}</ins>`;c=s.b}
  html+=esc(text0.slice(c));
  const li=a=>(a||[]).map(x=>`<li>${esc(x)}</li>`).join('');
  $('#result').innerHTML=`<div class="score"><b>${esc(r.score)}</b><span>/ ${esc(r.scale||100)}　共 ${errs.length} 處錯誤</span></div>
    <p style="margin-top:0">${esc(r.summary||'')}</p>
    ${(r.rubric||[]).length?`<table class="wt rubric"><tbody>${r.rubric.map(x=>`<tr><th>${esc(x.item)}</th><td class="rs"><b>${esc(x.score)}</b> / 5</td><td class="rl">${esc(x.level||'')}</td><td>${esc(x.comment||'')}</td></tr>`).join('')}</tbody></table>`:''}
    ${r.strengths?.length?`<h2>做得好的地方</h2><ul class="good">${li(r.strengths)}</ul>`:''}
    ${r.tips?.length?`<h2 style="margin-top:12px">下次可以加強</h2><ul class="good">${li(r.tips)}</ul>`:''}
    <h2 style="margin-top:16px">錯誤清單</h2>
    <div class="errs">${errs.map((e,i)=>`<div class="e" data-i="${i}" tabindex="0"><div class="t">${i+1}・${esc(e.type||'')}</div><s>${esc(e.original)}</s> → <span class="c">${esc(e.correction)}</span><div>${esc(e.explanation||'')}</div></div>`).join('')||'<p>沒有找到錯誤，寫得很好！</p>'}</div>`;
  $('#marked').innerHTML=`<div class="tabs2"><button class="pri" id="vMark" aria-pressed="true">紅筆標註</button><button class="ghost" id="vFix">修改後全文</button><button class="ghost" id="copy">複製修改後全文</button><button class="ghost" id="toVocab">把用錯的字加入「作文錯字」單元</button></div>
    <div class="paper" id="paper">${html}</div><p class="note" id="cpMsg"></p>`;
  const paper=$('#paper');
  $('#vMark').onclick=()=>{paper.innerHTML=html;$('#vMark').className='pri';$('#vFix').className='ghost'};
  $('#vFix').onclick=()=>{paper.textContent=r.corrected||'';$('#vFix').className='pri';$('#vMark').className='ghost'};
  $('#copy').onclick=async()=>{try{await navigator.clipboard.writeText(r.corrected||'');$('#cpMsg').textContent='已複製。'}catch(e){$('#cpMsg').textContent='瀏覽器不允許複製，請改用「修改後全文」手動選取。'}};
  $('#toVocab').onclick=()=>{
    const ws=[...new Set(errs.filter(e=>/拼字|用字/.test(e.type||'')).map(e=>(String(e.correction).match(/[A-Za-z][A-Za-z\-']+/g)||[]).sort((a,b)=>b.length-a.length)[0]).filter(Boolean))];
    if(!ws.length){$('#cpMsg').textContent='這篇沒有拼字或用字錯誤可以加入。';return}
    let u=units.find(x=>x.name==='作文錯字');if(!u){u=addUnit('作文錯字')}openUnit(u.id);$('#addTxt').value=ws.join('\n');location.hash='words';$('#aiFill').click();
  };
  const hl=i=>{document.querySelectorAll('.on').forEach(x=>x.classList.remove('on'));document.querySelectorAll(`[data-i="${i}"]`).forEach(x=>x.classList.add('on'))};
  document.querySelectorAll('.e').forEach(x=>{x.onclick=()=>{hl(x.dataset.i);paper.querySelector(`mark[data-i="${x.dataset.i}"]`)?.scrollIntoView({block:'center',behavior:'smooth'})};x.onkeydown=e=>{if(e.key==='Enter')x.click()}});
  paper.onclick=e=>{const m=e.target.closest('mark');if(m){hl(m.dataset.i);document.querySelector(`.e[data-i="${m.dataset.i}"]`)?.scrollIntoView({block:'nearest',behavior:'smooth'})}};
}
