// 作文批改使用 Gemini；金鑰只保留在目前分頁。
const essayGemini = (() => {
  const dialog = $('#geminiModal');
  const input = $('#geminiKeyIn');
  const status = $('#geminiKeyMsg');
  let geminiKey = '';
  let settingsButton;

  function openSettings(button) {
    settingsButton = button;
    status.textContent = geminiKey ? '本頁已設定金鑰。' : '尚未設定金鑰。';
    dialog.hidden = false;
    input.focus();
  }

  $('#geminiKeyForm').onsubmit = event => {
    event.preventDefault();
    const key = input.value.trim();
    if (!key || /\s/.test(key)) {
      status.textContent = '請輸入一組完整的 Gemini API 金鑰。';
      return;
    }
    geminiKey = key;
    input.value = '';
    status.textContent = '本頁已設定金鑰，可以開始批改。';
  };

  $('#geminiKeyDel').onclick = () => {
    geminiKey = '';
    input.value = '';
    status.textContent = '已清除本頁的金鑰。';
    input.focus();
  };

  $('#geminiKeyNo').onclick = () => {
    input.value = '';
    dialog.hidden = true;
    settingsButton?.focus();
  };

  const GEMINI_ENDPOINT = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-4-hydrogen:generateContent';

  async function review(prompt) {
    if (!geminiKey) throw { code: 'nokey' };
    if (new TextEncoder().encode(prompt).length > 64000) throw { code: 'too_large' };
    const signal = AbortSignal.timeout(120_000);
    let response;
    let payload;
    try {
      response = await fetch(GEMINI_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': geminiKey },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: prompt }] }],
          generationConfig: {
            responseMimeType: 'application/json',
            thinkingConfig: { thinkingLevel: 'low' },
          },
        }),
        credentials: 'omit',
        redirect: 'error',
        signal,
      });
      payload = await response.json().catch(error => {
        if (error?.name === 'SyntaxError') return null;
        throw error;
      });
    } catch {
      throw { code: signal.aborted ? 'timeout' : 'upstream' };
    }
    if (!response.ok) {
      if (response.status === 429) throw { code: 'rate_limited' };
      if (response.status === 404) throw { code: 'model' };
      if (response.status === 401 || response.status === 403 ||
          payload?.error?.details?.some(detail => detail.reason === 'API_KEY_INVALID')) throw { code: 'badkey' };
      throw { code: 'api' };
    }

    const candidate = payload?.candidates?.[0];
    const finish = candidate?.finishReason;
    if (payload?.promptFeedback?.blockReason ||
        ['SAFETY', 'BLOCKLIST', 'PROHIBITED_CONTENT', 'RECITATION', 'SPII'].includes(finish)) {
      throw { code: 'refusal' };
    }
    if (finish && finish !== 'STOP') throw { code: 'incomplete' };
    const text = candidate?.content?.parts
      ?.filter(part => !part.thought && typeof part.text === 'string')
      .map(part => part.text).join('');
    let result;
    try {
      result = JSON.parse(text);
    } catch {
      throw { code: 'invalid_response' };
    }
    if (!Number.isFinite(result?.score) || !Array.isArray(result?.errors) ||
        typeof result?.corrected !== 'string' ||
        (result.strengths != null && !Array.isArray(result.strengths)) ||
        (result.tips != null && !Array.isArray(result.tips))) {
      throw { code: 'invalid_response' };
    }
    return result;
  }

  const explainError = error => ({
    timeout: '已等待 120 秒，Gemini 還沒完成批改。可以稍後重試。',
    upstream: '瀏覽器和 Gemini 的連線中斷或被阻擋。請檢查網路後重試。',
    nokey: '請先點右上角「Gemini 設定」，輸入你的 Gemini API 金鑰。',
    badkey: 'Gemini 拒絕這組金鑰。請在 AI Studio 檢查金鑰和專案權限。',
    rate_limited: 'Gemini 用量已達上限。請在 AI Studio 檢查目前的配額。',
    model: '這個專案目前無法使用設定的 Gemini 模型。',
    refusal: 'Gemini 無法處理這段內容。',
    too_large: '這次送出的文字過長。請縮短後再試。',
    incomplete: 'Gemini 回覆不完整。請縮短輸入或再試一次。',
    invalid_response: 'Gemini 回傳的格式有誤，請再試一次。',
  })[error?.code] || 'Gemini 這次沒有回應成功，請再試一次。';

  return { openSettings, review, explainError };
})();
