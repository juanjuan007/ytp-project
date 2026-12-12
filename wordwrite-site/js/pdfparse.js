// 上傳 PDF 的處理流程（混合式）：
// 1. 先在瀏覽器本機用 pdf.js 讀出每個文字片段與座標（不上傳、不花 API 額度）。
// 2. 判斷類型：幾乎沒有文字層 → 視為掃描或手寫，改交給 Gemini 影像辨識。
// 3. 依座標重建版面：把片段組成行，移除頁首、頁尾與頁碼，找出標題（字較大或置中），
//    依行距與縮排切段落，接回跨行斷字（hy-phen）與跨頁的段落。
const PDFJS='https://cdn.jsdelivr.net/npm/pdfjs-dist@6.5.438/build/';
let pdfjsLib=null;
async function loadPdfjs(){
  if(!pdfjsLib){pdfjsLib=await import(PDFJS+'pdf.min.mjs');pdfjsLib.GlobalWorkerOptions.workerSrc=PDFJS+'pdf.worker.min.mjs'}
  return pdfjsLib;
}
// 讀出每一頁的文字片段：{w,h,items:[{s,x,y,size,w}]}（y 由下往上）
async function pdfPages(buf){
  const lib=await loadPdfjs();
  const doc=await lib.getDocument({data:buf}).promise,pages=[];
  for(let i=1;i<=doc.numPages;i++){
    const pg=await doc.getPage(i),vp=pg.getViewport({scale:1}),tc=await pg.getTextContent();
    pages.push({w:vp.width,h:vp.height,items:tc.items.filter(it=>it.str!==undefined).map(it=>({s:it.str,x:it.transform[4],y:it.transform[5],size:Math.hypot(it.transform[2],it.transform[3])||it.height||10,w:it.width}))});
  }
  return pages;
}
const pct=(a,q)=>{if(!a.length)return 0;const b=[...a].sort((x,y)=>x-y);return b[Math.floor((b.length-1)*q)]};
const median=a=>{if(!a.length)return 0;const b=[...a].sort((x,y)=>x-y);return b[Math.floor(b.length/2)]};
// 版面重建（純函式，方便測試）
function reconstruct(pages){
  const st={pages:pages.length,chars:0,removed:0,title:'',paras:0};
  // 1) 片段 → 行
  const P=pages.map((pg,pi)=>{
    const its=pg.items.filter(t=>t.s.trim()).sort((a,b)=>b.y-a.y||a.x-b.x),lines=[];
    for(const t of its){
      let L=lines.find(l=>Math.abs(l.y-t.y)<Math.max(l.size,t.size)*0.5);
      if(!L){L={y:t.y,size:t.size,parts:[]};lines.push(L)}
      L.parts.push(t);
    }
    for(const L of lines){
      L.parts.sort((a,b)=>a.x-b.x);let s='',end=null;
      for(const t of L.parts){if(end!==null&&t.x-end>t.size*0.18&&!/\s$/.test(s)&&!/^\s/.test(t.s))s+=' ';s+=t.s;end=t.x+(t.w||t.s.length*t.size*0.5)}
      L.text=s.replace(/\s+/g,' ').trim();L.x0=L.parts[0].x;L.x1=end;L.size=median(L.parts.map(t=>t.size));L.page=pi;L.ph=pg.h;L.pw=pg.w;
      st.chars+=L.text.length;
    }
    return lines.filter(l=>l.text).sort((a,b)=>b.y-a.y);
  });
  // 2) 移除頁首、頁尾、頁碼：在上下 10% 邊界內，且是頁碼格式或在多頁重複出現
  const norm=s=>s.toLowerCase().replace(/\d+/g,'#').replace(/\s+/g,' ');
  const edge=l=>l.y>l.ph*0.9||l.y<l.ph*0.1;
  const pageNo=s=>/^(page\s*)?[-–(]?\s*\d{1,3}\s*[-–)]?(\s*(of|\/)\s*\d{1,3})?$/i.test(s)||/^第\s*\d+\s*頁/.test(s);
  const cnt={};P.forEach(ls=>{const seen=new Set();ls.filter(edge).forEach(l=>{const k=norm(l.text);if(!seen.has(k)){seen.add(k);cnt[k]=(cnt[k]||0)+1}})});
  const body=P.map(ls=>ls.filter(l=>{const drop=edge(l)&&(pageNo(l.text)||(P.length>1&&cnt[norm(l.text)]>=Math.max(2,Math.ceil(P.length*0.6))));if(drop)st.removed++;return !drop}));
  let all=body.flat();if(!all.length)return {text:'',title:'',st};
  // 3) 內文字級、左界、右界、行距
  const bodySize=median(all.map(l=>l.size)),left=pct(all.map(l=>l.x0),0.1),right=pct(all.map(l=>l.x1),0.9); // 左界取較小值：首行縮排的行可能很多
  const gaps=[];body.forEach(ls=>{for(let i=1;i<ls.length;i++){const g=ls[i-1].y-ls[i].y;if(g>0&&Math.abs(ls[i].size-bodySize)<1)gaps.push(g)}});
  const lead=median(gaps)||bodySize*1.2;
  // 4) 標題：第一頁最前面、字明顯較大或置中的短行（可多行）
  const first=all[0],center=l=>Math.abs((l.x0+l.x1)/2-l.pw/2)<l.pw*0.06&&(l.x1-l.x0)<(right-left)*0.75;
  const isTitle=l=>l.page===0&&l.text.split(' ').length<=14&&!/[.!?,;:]$/.test(l.text)&&(l.size>bodySize*1.15||center(l));
  const tl=[];
  if(first&&isTitle(first)){tl.push(first);for(const l of all.slice(1)){if(tl.length<3&&isTitle(l)&&Math.abs(l.size-first.size)<1&&tl[tl.length-1].y-l.y<l.size*2)tl.push(l);else break}}
  st.title=tl.map(l=>l.text).join(' ');
  all=all.filter(l=>!tl.includes(l));
  // 5) 切段落：行距明顯變大、首行縮排、上一行是提早結束的句尾
  const paras=[];let cur=null,prev=null;
  for(const l of all){
    let br=!cur;
    if(!br){
      const samePage=l.page===prev.page,gap=samePage?prev.y-l.y:lead;
      const indent=l.x0-left>bodySize*1.2;
      const shortEnd=/[.!?"”]$/.test(prev.text)&&prev.x1<right-bodySize*3&&/^[A-Z"“]/.test(l.text);
      br=gap>lead*1.45||indent||shortEnd;
    }
    if(br){cur=[];paras.push(cur)}
    if(cur.length&&/[A-Za-z]-$/.test(cur[cur.length-1])&&/^[a-z]/.test(l.text))cur[cur.length-1]=cur[cur.length-1].slice(0,-1)+'\u0000'+l.text;
    else cur.push(l.text);
    prev=l;
  }
  const text=paras.map(p=>p.join(' ').replace(/\u0000/g,'')).join('\n\n');
  st.paras=paras.length;
  return {text,title:st.title,st};
}
const TRANSCRIBE='This PDF contains an English essay written by a student (typed or handwritten). Transcribe ALL of it, from the first word to the last, exactly as written: keep every mistake in spelling, grammar and punctuation and do not correct, summarise or skip anything (even if sentences look repeated). Ignore page headers, footers and page numbers. Return ONLY JSON: {"title":"the essay title, or empty string if none","paragraphs":["one string per paragraph, in order; join lines that were only wrapped by the page width"]}';
// 對外：回傳 {text,title,how,ms,st}
async function readPdf(file){
  const t0=performance.now(),buf=new Uint8Array(await file.arrayBuffer());
  let pages=null;
  try{pages=await pdfPages(buf.slice())}catch(e){pages=null}
  if(pages){
    const r=reconstruct(pages),words=(r.text.match(/[A-Za-z]+/g)||[]).length;
    if(words>=Math.max(20,pages.length*15))return {...r,how:'local',ms:performance.now()-t0};
  }
  // 掃描或手寫：交給 Gemini 影像辨識
  let b64='';for(let i=0;i<buf.length;i+=0x8000)b64+=String.fromCharCode.apply(null,buf.subarray(i,i+0x8000));b64=btoa(b64);
  // 要求 JSON 結構化輸出：每段一個字串，段落就不會被合併、換行也不會被插在段落中間
  const o=await askJSON([{inline_data:{mime_type:'application/pdf',data:b64}},{text:TRANSCRIBE}]);
  const ps=(Array.isArray(o.paragraphs)?o.paragraphs:[String(o.text||'')]).map(p=>String(p).replace(/\s*\n\s*/g,' ').trim()).filter(Boolean);
  const t=ps.join('\n\n'),title=String(o.title||'').trim();
  return {text:t,title,how:'ai',ms:performance.now()-t0,st:{pages:pages?pages.length:0,paras:ps.length}};
}
