// AI 呼叫（Google Gemini API）。模型、金鑰儲存方式、錯誤訊息都在這裡。
/* ---------- AI ---------- */
const KEY=LS+'.gkey';
const getKey=()=>{try{return localStorage.getItem(KEY)||''}catch(e){return ''}};
// 依序嘗試：前一個模型不存在或今天的免費額度用完，就換下一個
const MODELS=['gemini-3.6-flash','gemini-3.5-flash','gemini-3.5-flash-lite','gemini-2.5-flash'];
let goodModel=null;
async function callGemini(model,prompt,k,json=true,timeout=0){
  const parts=Array.isArray(prompt)?prompt:[{text:prompt}];
  const ac=new AbortController(),tm=timeout?setTimeout(()=>ac.abort(),timeout):0;
  let r;
  try{r=await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,{
    method:'POST',signal:ac.signal,headers:{'content-type':'application/json','x-goog-api-key':k},
    body:JSON.stringify({contents:[{role:'user',parts}],generationConfig:json?{responseMimeType:'application/json',temperature:0.4}:{temperature:0}})
  })}catch(e){clearTimeout(tm);throw e&&e.name==='AbortError'?{code:'timeout'}:{code:'api'}}
  let d=null;try{d=await r.json()}catch(e){}
  clearTimeout(tm);
  if(!r.ok){
    const er=d&&d.error||{},why=JSON.stringify(er.details||'')+' '+(er.message||'');
    if(/API_KEY_INVALID|API key not valid|API_KEY/i.test(why)||r.status===401||r.status===403)throw {code:'badkey'};
    if(r.status===404)throw {code:'nomodel'};
    if(r.status===429)throw {code:'rate_limited',daily:/per.?day|PerDay|daily/i.test(why)};
    if(/billing|FAILED_PRECONDITION/i.test(why))throw {code:'billing'};
    throw {code:'api',message:er.message||String(r.status)};
  }
  if(d&&d.promptFeedback&&d.promptFeedback.blockReason)throw {code:'refusal'};
  const c=d&&d.candidates&&d.candidates[0];
  if(!c)throw {code:'api'};
  if(/SAFETY|PROHIBITED|BLOCKLIST|RECITATION/.test(c.finishReason||''))throw {code:'refusal'};
  return (c.content&&c.content.parts||[]).filter(p=>!p.thought&&p.text).map(p=>p.text).join('');
}
// 純文字回覆（例如把 PDF 轉成文字）
async function askText(parts){
  const k=getKey();if(!k)throw {code:'nokey'};
  const list=goodModel?[goodModel,...MODELS.filter(m=>m!==goodModel)]:MODELS;let last=null;
  for(const m of list){try{const t=await callGemini(m,parts,k,false);goodModel=m;return t}catch(e){last=e;if(e&&(e.code==='nomodel'||(e.code==='rate_limited'&&e.daily)))continue;throw e}}
  throw last&&last.code==='nomodel'?{code:'api'}:last;
}
// opt.timeout：單一模型超過這個毫秒數沒回應，就改用下一個模型（讀 PDF 時用，避免偶爾卡很久）
async function askJSON(prompt,opt={}){
  const k=getKey();if(!k)throw {code:'nokey'};
  const list=goodModel?[goodModel,...MODELS.filter(m=>m!==goodModel)]:MODELS;
  let last=null;
  for(const m of list){
    try{
      const t=await callGemini(m,prompt,k,true,opt.timeout||0);goodModel=m;
      const i=t.indexOf('{'),j=t.lastIndexOf('}');
      return JSON.parse(t.slice(i,j+1));
    }catch(e){
      last=e;
      if(e&&(e.code==='nomodel'||e.code==='timeout'))continue;
      if(e&&e.code==='rate_limited'&&e.daily)continue;
      if(e instanceof SyntaxError){last={code:'api'};continue}
      throw e;
    }
  }
  throw last&&last.code==='nomodel'?{code:'api'}:last;
}
const aiErr=e=>({nokey:'請先到「設定」貼上 Gemini API 金鑰。',badkey:'API 金鑰不正確，請到「設定」重新貼上。',rate_limited:'使用太頻繁或今天的免費額度用完了，請稍等一分鐘或明天再試。',billing:'這組金鑰的專案需要先在 Google AI Studio 設定帳單。',refusal:'這段內容無法處理。',timeout:'等太久沒有回應，請再試一次。'})[e&&e.code]||'這次沒有回應成功，請再試一次。';

$('#aiFill').onclick=async()=>{
  const items=parseLines();
  if(!items.length){$('#addMsg').textContent='先在上方輸入英文單字（每行一個）。';return}
  const btn=$('#aiFill');btn.disabled=true;$('#addMsg').innerHTML='<span class="spin"></span>正在補意思與例句…';
  try{
    const out=await askJSON(`You help a Taiwanese high-school student build English flashcards. For each word, give the most common meaning in Traditional Chinese (Taiwan usage, short), part of speech (like n. v. adj. adv.), and one short natural example sentence (under 14 words) at high-school level. If the student already gave a Chinese meaning, keep it. Return ONLY JSON: {"items":[{"w":"word","pos":"v.","m":"中文","ex":"Example."}]}\nWords:\n${JSON.stringify(items)}`);
    addItems((out.items||[]).filter(x=>x&&x.w).map(x=>({w:String(x.w),m:String(x.m||''),pos:String(x.pos||''),ex:String(x.ex||'')})));
  }catch(e){$('#addMsg').textContent=aiErr(e)}
  btn.disabled=false;
};

