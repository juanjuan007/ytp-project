// AI 呼叫（Anthropic API）。模型、金鑰儲存方式、錯誤訊息都在這裡。
/* ---------- AI ---------- */
const KEY=LS+'.apikey';
const getKey=()=>{try{return localStorage.getItem(KEY)||''}catch(e){return ''}};
let client=null,clientKey='';
async function getClient(){
  const k=getKey();if(!k)throw {code:'nokey'};
  if(!client||clientKey!==k){
    const mod=await import('https://cdn.jsdelivr.net/npm/@anthropic-ai/sdk@1.15.0/+esm');
    const Anthropic=mod.default||mod.Anthropic;
    client=new Anthropic({apiKey:k,dangerouslyAllowBrowser:true});clientKey=k;
  }
  return client;
}
async function askJSON(prompt){
  const c=await getClient();
  let r;
  try{
    r=await c.beta.messages.create({
      model:'claude-opus-5-5',max_tokens:16000,
      betas:['server-side-fallback-2026-07-01'],fallbacks:'default',
      output_config:{effort:'medium'},
      messages:[{role:'user',content:prompt}]
    });
  }catch(e){throw {code:e&&e.status===401?'badkey':e&&e.status===429?'rate_limited':e&&e.status===402?'billing':'api',message:String(e&&e.message||e)}}
  if(r.stop_reason==='refusal')throw {code:'refusal'};
  const t=r.content.filter(x=>x.type==='text').map(x=>x.text).join('');
  const i=t.indexOf('{'),j=t.lastIndexOf('}');
  return JSON.parse(t.slice(i,j+1));
}
const aiErr=e=>({nokey:'請先按右上角「AI 設定」貼上 API 金鑰。',badkey:'API 金鑰不正確，請到「AI 設定」重新貼上。',rate_limited:'AI 使用太頻繁，請稍等一分鐘再試。',billing:'API 帳戶餘額不足，請到 Anthropic 主控台儲值。',refusal:'AI 這次拒絕處理這段內容。'})[e&&e.code]||'AI 這次沒有回應成功，請再試一次。';

$('#aiFill').onclick=async()=>{
  const items=parseLines();
  if(!items.length){$('#addMsg').textContent='先在上方輸入英文單字（每行一個）。';return}
  const btn=$('#aiFill');btn.disabled=true;$('#addMsg').innerHTML='<span class="spin"></span>AI 正在補意思與例句…';
  try{
    const out=await askJSON(`You help a Taiwanese high-school student build English flashcards. For each word, give the most common meaning in Traditional Chinese (Taiwan usage, short), part of speech (like n. v. adj. adv.), and one short natural example sentence (under 14 words) at high-school level. If the student already gave a Chinese meaning, keep it. Return ONLY JSON: {"items":[{"w":"word","pos":"v.","m":"中文","ex":"Example."}]}\nWords:\n${JSON.stringify(items)}`);
    addItems((out.items||[]).filter(x=>x&&x.w).map(x=>({w:String(x.w),m:String(x.m||''),pos:String(x.pos||''),ex:String(x.ex||'')})));
  }catch(e){$('#addMsg').textContent=aiErr(e)}
  btn.disabled=false;
};

