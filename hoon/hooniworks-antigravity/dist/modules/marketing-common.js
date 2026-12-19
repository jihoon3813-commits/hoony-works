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
