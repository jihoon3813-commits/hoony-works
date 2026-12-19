/* HooniWorks AI Marketing Module 1: Shared API, Capabilities, URL Importer & Modals */
const hwMarketing = {
  capabilities: null,
  lastImport: null,
  modalEl: null,

  wsId() {
    return (typeof data === 'object' && data?.id) ? data.id : 'brand-120pie';
  },

  async api(subPath, options = {}) {
    const ws = encodeURIComponent(this.wsId());
    return await hwApi(`/api/workspaces/${ws}/marketing${subPath}`, options);
  },

  async loadCapabilities(force = false) {
    if (this.capabilities && !force) return this.capabilities;
    try {
      const res = await this.api('/capabilities');
      this.capabilities = res;
      return res;
    } catch {
      return null;
    }
  },

  esc(s) {
    return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  },

  closeModal() {
    if (this.modalEl) {
      this.modalEl.remove();
      this.modalEl = null;
    }
  },

  openModal(html, { className = '', onMount } = {}) {
    this.closeModal();
    const wrap = document.createElement('div');
    wrap.className = 'mk-backdrop';
    wrap.innerHTML = `<div class="mk-dialog ${className}" role="dialog" aria-modal="true">${html}</div>`;
    wrap.addEventListener('click', (e) => {
      if (e.target === wrap) this.closeModal();
    });
    document.body.appendChild(wrap);
    this.modalEl = wrap;
    wrap.querySelectorAll('[data-mk-close]').forEach(btn => btn.addEventListener('click', () => this.closeModal()));
    if (typeof onMount === 'function') onMount(wrap);
    return wrap;
  },

  renderCapBadges(caps) {
    if (!caps) return `<span class="mk-cap warn"><i></i>서버 연결 확인 중</span>`;
    const oa = caps.providers?.OpenAI;
    const gg = caps.providers?.Google;
    const ff = caps.ffmpeg;
    return `
      <div class="mk-caps">
        <span class="mk-cap ${oa?.configured ? (oa.liveVerified ? 'ok' : 'warn') : 'off'}" title="${this.esc(oa?.missingReason || `모델: ${oa?.textModel} / ${oa?.imageModel}`)}">
          <i></i>OpenAI ${oa?.configured ? (oa.liveVerified ? '연결 확인됨' : '키 등록됨(미검증)') : '키 미등록'}
        </span>
        <span class="mk-cap ${gg?.configured ? (gg.liveVerified ? 'ok' : 'warn') : 'off'}" title="${this.esc(gg?.missingReason || `영상: ${gg?.videoModel} / 이미지: ${gg?.imageModel}`)}">
          <i></i>Google ${gg?.configured ? (gg.liveVerified ? '연결 확인됨' : '키 등록됨(미검증)') : '키 미등록'}
        </span>
        <span class="mk-cap ${ff?.available ? 'ok' : 'warn'}" title="${this.esc(ff?.available ? ff.version : 'FFmpeg 미설치 — 실제 MP4 인코딩 불가')}">
          <i></i>FFmpeg ${ff?.available ? '실파일 인코딩 가능' : '미설치'}
        </span>
        <span class="mk-cap">남은 예산 <b>${Number(caps.budget?.remaining || 0).toLocaleString()}원</b></span>
      </div>`;
  },

  async runImport({ url = '', rawText = '', images = [] }) {
    const res = await this.api('/imports', {
      method: 'POST',
      body: { url, rawText, images, enableAi: true, enableVisionOcr: true }
    });
    this.lastImport = res;
    return res;
  },

  renderImportSummary(imp) {
    if (!imp) return '';
    const f = imp.filled || {};
    const warn = imp.aiMeta?.warning ? `<div class="mk-notice warn" style="margin-bottom:10px">${this.esc(imp.aiMeta.warning)}</div>` : '';
    const err = imp.fetchError ? `<div class="mk-notice err" style="margin-bottom:10px">URL 수집 실패: ${this.esc(imp.fetchError.message)}</div>` : '';
    const reviews = (imp.needsReview || []).map(r => `<li><b>${this.esc(r.field)}</b>: ${this.esc(r.reason)} ${r.quote ? `<code>${this.esc(r.quote)}</code>` : ''}</li>`).join('');
    return `
      ${err}${warn}
      <div class="mk-notice" style="margin-bottom:10px">
        <strong>채운 내용</strong>: 상품명 <b>${this.esc(f.productName || '미확인')}</b> ·
        특징 ${(f.features || []).length}개 ·
        이미지 후보 ${(imp.imageCandidates || []).length}장
        ${imp.missing?.length ? `<br><strong>못 찾은 내용</strong>: ${this.esc(imp.missing.join(', '))}` : ''}
        ${reviews ? `<ul style="margin:6px 0 0 18px">${reviews}</ul>` : ''}
      </div>`;
  },

  async triggerDownload(url, fallbackName) {
    const a = document.createElement('a');
    a.href = url;
    a.download = fallbackName || 'download';
    document.body.appendChild(a);
    a.click();
    a.remove();
  }
};

// Admin API Key Manager injected into "API 및 사용 설정" (#settings)
const hwAdminKeys = {
  meta: null,
  loaded: false,
  loading: false,
  loadError: null,
  testing: {},
  lastMsg: {},
  draftKeys: { OpenAI: '', Google: '' },

  async refresh(force = false) {
    if (this.loading) return;
    if (this.loaded && !force) return;
    this.loading = true;
    this.loadError = null;
    try {
      const r = await hwApi('/api/admin/providers');
      this.meta = r.providers || {};
      if (r.status && typeof hwServer === 'object') {
        hwServer.providers = r.status;
      }
      if (typeof hwMarketing === 'object') hwMarketing.capabilities = null;
    } catch (err) {
      this.meta = {};
      this.loadError = err.message || '서버 상태를 불러오지 못했습니다. 서버를 재시작했는지 확인해 주세요.';
    } finally {
      this.loaded = true;
      this.loading = false;
    }
  },

  async save(provider) {
    const inp = document.getElementById(`adm-key-${provider}`);
    const val = ((inp?.value) || this.draftKeys[provider] || '').trim();
    if (!val) {
      this.lastMsg[provider] = { ok: false, text: `${provider} API 키를 먼저 입력해 주세요.` };
      render();
      toast(`${provider} API 키를 입력해 주세요.`);
      return;
    }
    try {
      const r = await hwApi('/api/admin/providers', {
        method: 'POST',
        body: { provider, apiKey: val }
      });
      this.meta = r.providers;
      this.loaded = true;
      this.loadError = null;
      this.draftKeys[provider] = '';
      if (r.status && typeof hwServer === 'object') hwServer.providers = r.status;
      if (typeof hwMarketing === 'object') hwMarketing.capabilities = null;
      this.lastMsg[provider] = { ok: true, text: '암호화 저장 완료 — 이제 [연결 테스트]로 실제 통신을 확인하세요.' };
      if (inp) inp.value = '';
      render();
      toast(`${provider} API 키를 저장했습니다.`);
    } catch (err) {
      this.lastMsg[provider] = { ok: false, text: err.message };
      render();
      toast(err.message);
    }
  },

  async clear(provider) {
    if (!confirm(`어드민에 저장된 ${provider} API 키를 삭제할까요? (환경변수 키는 유지됩니다)`)) return;
    try {
      const r = await hwApi('/api/admin/providers', {
        method: 'POST',
        body: { provider, action: 'clear' }
      });
      this.meta = r.providers;
      if (r.status && typeof hwServer === 'object') hwServer.providers = r.status;
      if (typeof hwMarketing === 'object') hwMarketing.capabilities = null;
      this.lastMsg[provider] = { ok: true, text: '어드민 저장 키를 삭제했습니다.' };
      render();
    } catch (err) {
      toast(err.message);
    }
  },

  async test(provider) {
    const inp = document.getElementById(`adm-key-${provider}`);
    const typed = ((inp?.value) || this.draftKeys[provider] || '').trim();
    this.testing[provider] = true;
    this.lastMsg[provider] = null;
    render();
    try {
      const r = await hwApi('/api/admin/providers/test', {
        method: 'POST',
        body: { provider, ...(typed ? { apiKey: typed } : {}) }
      });
      this.meta = r.providers || this.meta;
      this.loaded = true;
      if (r.status && typeof hwServer === 'object') hwServer.providers = r.status;
      if (typeof hwMarketing === 'object') hwMarketing.capabilities = null;
      if (r.ok) {
        const models = (r.detectedModels || []).slice(0, 5).join(', ');
        this.lastMsg[provider] = {
          ok: true,
          text: `연결 성공 (HTTP ${r.httpStatus}, ${r.latencyMs}ms)${models ? ` · 확인 모델: ${models}` : ''}`
        };
        toast(`${provider} API 연결 확인 성공!`);
      } else {
        this.lastMsg[provider] = {
          ok: false,
          text: `${r.error || '연결 실패'}${r.latencyMs ? ` (${r.latencyMs}ms)` : ''}`
        };
        toast(`${provider} API 연결 실패`);
      }
    } catch (err) {
      this.lastMsg[provider] = { ok: false, text: err.message };
      toast(err.message);
    } finally {
      this.testing[provider] = false;
      render();
    }
  },

  async saveModels(provider) {
    const fields = provider === 'OpenAI'
      ? ['textModel', 'imageModel', 'voiceModel']
      : ['textModel', 'imageModel', 'videoModel', 'voiceModel'];
    const models = {};
    for (const k of fields) {
      const el = document.getElementById(`adm-model-${provider}-${k}`);
      if (el) models[k] = el.value.trim();
    }
    try {
      const r = await hwApi('/api/admin/providers', {
        method: 'POST',
        body: { provider, action: 'save_models', models }
      });
      this.meta = r.providers;
      if (r.status && typeof hwServer === 'object') hwServer.providers = r.status;
      if (typeof hwMarketing === 'object') hwMarketing.capabilities = null;
      this.lastMsg[provider] = { ok: true, text: '모델 설정을 저장했습니다. 다음 생성 요청부터 바로 적용됩니다.' };
      render();
      toast(`${provider} 모델 설정을 저장했습니다.`);
    } catch (err) {
      this.lastMsg[provider] = { ok: false, text: err.message };
      render();
      toast(err.message);
    }
  },

  toggleShow(provider) {
    const inp = document.getElementById(`adm-key-${provider}`);
    if (!inp) return;
    inp.type = inp.type === 'password' ? 'text' : 'password';
  },

  renderCard() {
    if (!this.loaded && !this.loading) {
      this.refresh().then(() => {
        if (typeof route === 'string' && route === 'settings') render();
      });
    }
    const esc = hwMarketing.esc;
    const isServerless = Boolean(this.meta?.isServerless);
    const row = (provider, title, placeholder, hint) => {
      const m = this.meta?.[provider] || hwServer?.providers?.[provider] || {};
      const configured = Boolean(m.configured);
      const verified = Boolean(m.verifiedAt || m.liveVerified);
      const srcLabel = m.source === 'env' ? '환경변수(.env / Vercel)' : (m.source === 'admin' ? '어드민 암호화 저장' : '미등록');
      const badgeCls = verified ? 'ok' : (configured ? 'warn' : 'off');
      const badgeText = verified ? '실연결 확인됨' : (configured ? '키 등록됨(미검증)' : '미연결');
      const msg = this.lastMsg[provider];
      const busy = Boolean(this.testing[provider]);
      const draft = this.draftKeys[provider] || '';
      const activeModels = hwServer?.providers?.[provider] || {};
      const detected = Array.isArray(m.detectedModels) ? m.detectedModels : [];
      const presets = provider === 'OpenAI'
        ? {
            textModel: ['gpt-6.2-sol', 'gpt-6.3-astra', 'gpt-6.1-terra', 'gpt-6-luna', 'gpt-4.1-mini', 'gpt-4.1', 'gpt-4o', ...detected],
            imageModel: ['gpt-image-2.6-sunburst', 'gpt-image-2.6-flare', 'gpt-image-2.5-sunburst', 'gpt-image-1.5', ...detected.filter(d => /image/i.test(d))],
            voiceModel: ['gpt-live-1.2', 'gpt-4o-mini-tts', 'tts-1-hd', 'tts-1', ...detected.filter(d => /tts|live|audio/i.test(d))]
          }
        : {
            textModel: ['gemini-4-hydrogen', 'gemini-4-neon', 'gemini-4-carbon', 'gemini-3.8-flash', 'gemini-3.6-flash', 'gemini-3.5-flash-lite', ...detected.filter(d => /gemini/i.test(d))],
            imageModel: ['imagen-4.0-generate-001', 'nano-banana-3', 'nano-banana-pro', 'gemini-2.5-flash-image', ...detected.filter(d => /imagen|image|banana/i.test(d))],
            videoModel: ['gemini-omni-1.2-flash', 'veo-3.1', 'veo-3.1-fast', 'veo-2.0-generate-001', ...detected.filter(d => /veo|omni/i.test(d))],
            voiceModel: ['gemini-4-hydrogen', 'gemini-3.8-flash', 'gemini-transcribe-1', ...detected.filter(d => /gemini/i.test(d))]
          };
      const roleLabels = provider === 'OpenAI'
        ? [['textModel', '텍스트·기획'], ['imageModel', '이미지 생성'], ['voiceModel', '음성(TTS)']]
        : [['textModel', '텍스트·기획'], ['imageModel', '이미지 생성'], ['videoModel', '영상 생성'], ['voiceModel', '음성/보조']];
      const modelRows = roleLabels.map(([k, label]) => {
        const curVal = m.models?.[k] || activeModels[k] || '';
        const listId = `dl-${provider}-${k}`;
        const opts = [...new Set(presets[k] || [])].filter(Boolean);
        return `
          <div style="display:flex;flex-direction:column;gap:4px">
            <label style="font-size:11px;font-weight:700;color:#5d586e">${esc(label)}</label>
            <input id="adm-model-${provider}-${k}" list="${listId}" value="${esc(curVal)}" placeholder="모델명 입력 또는 선택" style="border:1px solid #d5d0e3;border-radius:8px;padding:7px 10px;font-size:12.5px;background:#fff;width:100%">
            <datalist id="${listId}">${opts.map(o => `<option value="${esc(o)}"></option>`).join('')}</datalist>
          </div>`;
      }).join('');
      return `
        <div style="border:1px solid #e6e2ef;border-radius:14px;padding:16px;background:#faf9fc;margin-top:12px">
          <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px">
            <div>
              <strong style="font-size:15px">${esc(title)}</strong>
              <span class="small muted" style="margin-left:8px">${esc(hint)}</span>
            </div>
            <span class="mk-cap ${badgeCls}"><i></i>${badgeText}</span>
          </div>
          <div class="small muted" style="margin-bottom:10px">
            현재 소스: <b>${esc(srcLabel)}</b>
            ${m.masked ? ` · 키: <code>${esc(m.masked)}</code>` : ''}
            ${m.verifiedAt ? ` · 마지막 확인: ${esc(m.verifiedAt.slice(0, 19).replace('T', ' '))}` : ''}
          </div>
          <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center">
            <input id="adm-key-${provider}" type="password" autocomplete="off" spellcheck="false" value="${esc(draft)}" oninput="hwAdminKeys.draftKeys.${provider}=this.value" onkeydown="if(event.key==='Enter'){event.preventDefault();hwAdminKeys.save('${provider}');}" placeholder="${configured ? '새 키로 교체할 때만 입력하세요' : placeholder}" style="flex:1;min-width:220px;border:1px solid #d5d0e3;border-radius:10px;padding:9px 12px;font-size:13px;background:#fff">
            <button class="btn ghost sm" type="button" onclick="hwAdminKeys.toggleShow('${provider}')">보기</button>
            <button class="btn primary sm" type="button" onclick="hwAdminKeys.save('${provider}')">키 저장</button>
            <button class="btn sm" type="button" ${busy ? 'disabled' : ''} onclick="hwAdminKeys.test('${provider}')">${busy ? '확인 중...' : '연결 테스트'}</button>
            ${m.source === 'admin' ? `<button class="btn ghost sm" type="button" onclick="hwAdminKeys.clear('${provider}')">삭제</button>` : ''}
          </div>
          <div style="margin-top:12px;padding-top:12px;border-top:1px dashed #dfdae9">
            <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px">
              <span style="font-size:12px;font-weight:700;color:#3c3750">사용 모델 선택 (최신 모델 직접 입력·선택 가능)</span>
              <button class="btn sm" type="button" onclick="hwAdminKeys.saveModels('${provider}')">모델 저장</button>
            </div>
            <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(175px,1fr));gap:8px">${modelRows}</div>
          </div>
          ${msg ? `<div class="mk-notice ${msg.ok ? '' : 'err'}" style="margin-top:10px;padding:8px 12px;font-size:12px">${esc(msg.text)}</div>` : ''}
        </div>`;
    };

    return `
      <section class="panel" style="margin-top:20px">
        <div class="flex between" style="flex-wrap:wrap;gap:8px">
          <div>
            <h3>어드민 API 키 입력 및 연결 확인</h3>
            <p class="settings-note" style="margin-top:4px">
              입력한 키는 서버에서 <b>AES-256-GCM 암호화</b>되어 저장되며, 브라우저로 평문이 다시 노출되지 않습니다. [연결 테스트]는 생성 비용이 들지 않는 모델 조회 API로 검증합니다.
            </p>
          </div>
          <span class="badge outline">${icon('lock')}서버 암호화 저장</span>
        </div>
        ${this.loadError ? `<div class="mk-notice warn" style="margin-top:10px">서버 상태 조회 안내: ${esc(this.loadError)}</div>` : ''}
        ${isServerless ? `<div class="mk-notice warn" style="margin-top:10px">현재 Vercel 서버리스 환경입니다. 여기서 입력한 키는 인스턴스가 재시작되면 초기화될 수 있으므로, 운영 영구 적용은 Vercel <b>Environment Variables</b>에 <code>OPENAI_API_KEY</code>, <code>GOOGLE_API_KEY</code>를 등록해 주세요.</div>` : ''}
        ${row('OpenAI', 'OpenAI API', 'sk-proj-... 입력', 'GPT-4.1 mini · GPT-Image 1.5 · TTS')}
        ${row('Google', 'Google Gemini API', 'AIza... 입력', 'Gemini 2.5 Flash · Imagen 4 · Omni/Veo 영상')}
      </section>`;
  }
};

if (typeof settingsPage === 'function') {
  const _prevSettingsPageForAdminKeys = settingsPage;
  settingsPage = function () {
    const html = _prevSettingsPageForAdminKeys();
    return html + hwAdminKeys.renderCard();
  };
}
