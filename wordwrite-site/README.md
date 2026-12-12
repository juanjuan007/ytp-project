# Word×Write 背單字・改作文

一個不需要伺服器的英文學習網頁，可以直接放在 GitHub Pages 上。

- **背單字**：先選範圍與每輪數量 → 看單字卡（可跳過）→ 拼字或選擇題。答對卡片變淺綠、答錯變淺粉。一輪結束後只重練錯的字，直到全對。
- **複習排程**：一次都沒錯依熟練度隔 1、2、4、7、15、30 天以上；錯 1 次 3 天後、錯 2 次 2 天後、錯 3 次以上明天再複習（`js/vocab.js` 的 `WRONG_DAYS`）。
- **單字錯誤**：所有錯過的字與次數，可直接拿來練習。
- **我的文章**：從文章解析加入的文章（可寫自己的筆記）。
- **我的作文**：每次批改的作文紀錄，點開可看當時的批改。
- **文法錯誤**：從所有批改過的作文整理出來的錯誤，可依類型篩選。
- **設定**：Gemini API 金鑰、備份匯出／匯入。
- **我的單字**：把自己的單字分成單元（例如課本每一課），可新增、編輯、搬移、刪除，AI 自動補中文、詞性與例句。
- **文章解析**：貼上英文文章（以雜誌文章為主），整理主旨、結構、每段功能與段落之間的連接詞、語境中的字義，並出理解測驗；可以自行選擇加入「文法筆記」，在筆記裡補上自己的想法，單字可加入「我的單字」。內建兩篇原創範例文章（js/samples.js）。
- **改作文**：貼上英文作文，AI 標出文法、拼字、用字錯誤並用中文解說；可上傳 PDF（打字的在瀏覽器本機解析，掃描或手寫的用 Gemini 辨識）；給分（高中依學測評分標準：內容、組織、文法句構、字彙拼字各 5 分，共 20 分）與修改後全文。

## 架設到 GitHub Pages

1. 把這個 repository 設為 **Public**（免費帳號的 GitHub Pages 需要公開 repo）。
2. 到 **Settings → Pages**，Source 選 **Deploy from a branch**，Branch 選 `main`、資料夾 `/ (root)`，按 Save。
3. 約一分鐘後，網址會是 `https://<你的帳號>.github.io/<repo 名稱>/`。

## AI 金鑰

改作文、文章剖析和「自動補意思與例句」需要 Google Gemini API 金鑰：到 https://aistudio.google.com/apikey 用 Google 帳號登入，按 Create API key，複製後貼到網站右上角「設定」。金鑰只存在瀏覽器的 localStorage，不會進到 GitHub。模型依序嘗試 gemini-3.6-flash、gemini-3.5-flash、gemini-3.5-flash-lite、gemini-2.5-flash（在 js/ai.js 的 MODELS 修改）。
每個使用者要用自己的金鑰；如果之後想讓學生免金鑰使用，需要另外架一個小型代理伺服器（例如 Cloudflare Worker）保管金鑰。

## 資料

學習進度存在瀏覽器的 localStorage。換電腦前用「匯出進度」下載備份，再到新電腦「匯入進度」。

## 檔案結構

```
index.html        頁面骨架（按鈕、輸入框、區塊）
css/style.css     版面與配色
js/bank/level1–6.js  內建字庫（大考中心 Level 1–6），勾選到才載入
js/common.js      共用工具、進度儲存、複習間隔 IV
js/ai.js          呼叫 Gemini（模型、金鑰、錯誤訊息）
js/vocab.js       背單字：選範圍、單字卡、拼字／選擇題、重練錯字、複習排程
js/mywords.js     我的單字：單元管理，單字的新增、編輯、搬移、刪除
js/wrongbook.js   單字錯誤
js/essay.js       改作文：批改提示詞、紅筆標註
js/read.js        文章解析：提示詞、單字／文法標示、建立單字集、我的文章
js/myessays.js    我的作文、文法錯誤
bench.html        PDF 解析測速頁（不在選單裡；本機 pdf.js 與 Gemini 的時間、文字正確率比較）
bench/            測速用的 PDF（打字 1 頁、打字 2 頁、手寫掃描）與正確答案 truth.json
js/pdfparse.js    上傳 PDF（改作文、文章解析）：pdf.js 本機解析＋版面重建（雙欄／三欄閱讀順序、標題、段落、頁首頁尾、斷字），掃描或手寫才交給 Gemini 辨識
js/samples.js     文章剖析的範例文章
js/app.js         頁面切換、AI 設定、備份匯出匯入、啟動（最後載入）
```

`index.html` 底部的 `<script>` 順序不能調換，`app.js` 一定要在最後。

## 常見修改

- 字庫：`js/bank/levelN.js`，每筆 `[單字, 詞性, 音標, [[詞性, 中文意思]], [[英文例句, 中文翻譯]]]`，可直接修正錯誤的釋義或例句。
- 改顏色：`css/style.css` 最上面的 `--ink`（字與線）和 `--bg`（底色）。
- 改複習間隔：`js/common.js` 的 `IV`（答對時，單位：天）與 `js/vocab.js` 的 `WRONG_DAYS`（答錯時）。
- 改批改標準或評分方式：`js/essay.js` 裡的 `prompt`。
- 改文章剖析的內容或題型：`js/read.js` 裡的 `prompt`；換範例文章：`js/samples.js`。
- 換 AI 模型：`js/ai.js` 的 `model`。

## 內建字庫的來源

- 單字與分級：大考中心「高中英文參考詞彙表」（111 學年度起適用）Level 1–6，共 6,170 字。Level 1–4 約 4,000 字，Level 1–6 約 7,000 字。原表著作權屬大考中心，本專案僅供學習使用。
- 中文釋義（一字多義）、音標：[ECDICT](https://github.com/skywind3000/ECDICT)（MIT 授權），以 OpenCC 轉成台灣繁體，只保留與詞彙表詞性相符的意思。
- 例句與中文翻譯：[Tatoeba](https://tatoeba.org)（CC-BY 2.0 FR）。約 96% 的字有例句，其餘 235 字暫無。
- 這些資料是自動整理的，少數釋義或翻譯可能不夠精準，發現錯誤可以直接改 `js/bank` 裡的檔案。
