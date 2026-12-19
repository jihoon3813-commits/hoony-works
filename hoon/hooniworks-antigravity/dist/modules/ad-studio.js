/* HooniWorks AI Marketing Module 3: Ad Video Studio (#ad-video) */
const hwAdStudio = {
  tab: 'templates', // 'templates' | 'works'
  typeFilter: 'all', // 'all' | 'product' | 'service'
  industryFilter: 'all',
  templates: [],
  industries: [],
  projects: [],
  modelPresets: [],
  loadedWs: null,

  async ensureLoaded(force = false) {
    const ws = hwMarketing.wsId();
    if (this.loadedWs === ws && !force) return;
    this.loadedWs = ws;
    await hwMarketing.loadCapabilities(force);
    try {
      const [tpl, prj] = await Promise.all([
        hwMarketing.api('/templates?kind=video'),
        hwMarketing.api('/projects?kind=video')
      ]);
      this.templates = tpl.items || [];
      this.industries = tpl.industries || [];
      this.modelPresets = tpl.aiModelPresets || [];
      this.projects = prj.projects || [];
    } catch (err) {
      toast('광고영상 데이터를 불러오지 못했습니다: ' + err.message);
    }
  },

  render() {
    if (!data) return emptyNoWorkspaceView('광고영상 제작');
    if (this.loadedWs !== hwMarketing.wsId()) {
      this.ensureLoaded().then(() => render());
    }
    const filtered = this.templates.filter(t => {
      if (this.typeFilter !== 'all' && t.type !== this.typeFilter) return false;
      if (this.industryFilter !== 'all' && t.industry !== this.industryFilter) return false;
      return true;
    });
    return `
      <div class="mk-shell">
        <div class="mk-head-bar">
          <div>
            <span class="eyebrow">AI MARKETING · TVC AD VIDEO</span>
            <h1 style="margin:4px 0 6px">TV CF처럼 찍는 프리미엄 광고 영상</h1>
            <p class="muted" style="margin:0">대표컷 확인 → 스토리보드 편집 → 실제 영상·한국어 음성 생성 → 자막 유·무 MP4 내보내기.</p>
          </div>
          <div class="flex" style="gap:8px;flex-wrap:wrap">
            ${hwMarketing.renderCapBadges(hwMarketing.capabilities)}
            <button class="btn ghost" onclick="hwAdStudio.openGlobalPresetModal()">공통 설정</button>
          </div>
        </div>

        <div class="mk-head-bar">
          <div class="mk-tabs">
            <button class="mk-tab ${this.tab === 'templates' ? 'active' : ''}" onclick="hwAdStudio.setTab('templates')">템플릿 (${this.templates.length})</button>
            <button class="mk-tab ${this.tab === 'works' ? 'active' : ''}" onclick="hwAdStudio.setTab('works')">내 작업 (${this.projects.length})</button>
          </div>
          ${this.tab === 'templates' ? `
            <div class="mk-filters">
              <button class="mk-chip accent ${this.typeFilter === 'all' ? 'active' : ''}" onclick="hwAdStudio.setType('all')">전체</button>
              <button class="mk-chip accent ${this.typeFilter === 'product' ? 'active' : ''}" onclick="hwAdStudio.setType('product')">제품</button>
              <button class="mk-chip accent ${this.typeFilter === 'service' ? 'active' : ''}" onclick="hwAdStudio.setType('service')">서비스</button>
            </div>` : ''}
        </div>

        ${this.tab === 'templates' ? `
          <div class="mk-filters">
            <button class="mk-chip ${this.industryFilter === 'all' ? 'active' : ''}" onclick="hwAdStudio.setIndustry('all')">모든 업종 ${this.templates.length}</button>
            ${this.industries.map(ind => `<button class="mk-chip ${this.industryFilter === ind.label ? 'active' : ''}" onclick="hwAdStudio.setIndustry('${hwMarketing.esc(ind.label)}')">${hwMarketing.esc(ind.label)} ${ind.count}</button>`).join('')}
          </div>
          <div class="mk-video-grid">
            <button class="mk-card-new" style="min-height:220px" onclick="hwAdStudio.openCreateModal(null)">
              <span class="orb">+</span>
              <strong style="font-size:15px">템플릿 없이 시작</strong>
              <span style="font-size:12px;color:#625b80">내가 원하는 컨셉으로 자유 제작</span>
            </button>
            ${filtered.map(t => `
              <article class="mk-vcard" onclick="hwAdStudio.openCreateModal('${hwMarketing.esc(t.id)}')">
                <div class="mk-vcard-thumb">
                  <span class="mk-pill" style="align-self:flex-start;background:rgba(255,255,255,.16);color:#fff">VIDEO · ${t.durationSec}초</span>
                  <strong style="font-size:16px;line-height:1.25">${hwMarketing.esc(t.title)}</strong>
                </div>
                <div class="mk-vcard-body">
                  <p>${hwMarketing.esc(t.subtitle)}</p>
                  <div class="mk-pill-row">
                    <span class="mk-pill">${hwMarketing.esc(t.industry)}</span>
                    <span class="mk-pill">${t.type === 'service' ? '서비스' : '제품'}</span>
                    <span class="mk-pill">${hwMarketing.esc(t.aspectRatio)}</span>
                  </div>
                </div>
              </article>`).join('')}
          </div>
        ` : this.renderWorksList()}
      </div>`;
  },

  renderWorksList() {
    if (!this.projects.length) {
      return `<div class="panel" style="padding:36px;text-align:center">
        <h3>아직 생성한 광고영상 작업이 없습니다</h3>
        <p class="muted">‘템플릿’ 탭에서 연출 스타일을 고르거나 자유 제작으로 시작하세요.</p>
        <button class="btn primary" onclick="hwAdStudio.setTab('templates')">템플릿 둘러보기</button>
      </div>`;
    }
    return this.projects.map(p => `
      <div class="mk-proj-row">
        <div>
          <strong style="font-size:15px">${hwMarketing.esc(p.title)}</strong>
          <div class="mk-pill-row">
            <span class="mk-pill">${hwMarketing.esc(p.settings?.aspectRatio || '9:16')}</span>
            <span class="mk-pill">${p.settings?.durationSec || 20}초</span>
            <span class="mk-pill">${(p.nodes || []).length}컷</span>
            <span class="mk-pill">v${p.headVersion}</span>
            <span class="mk-pill">${hwMarketing.esc(p.state)}</span>
          </div>
        </div>
        <div class="flex" style="gap:8px">
          <button class="btn primary" onclick="hwAdStudio.openStoryboard('${hwMarketing.esc(p.projectId)}')">콘티 / 편집</button>
          <button class="btn ghost" onclick="hwAdStudio.deleteProject('${hwMarketing.esc(p.projectId)}')">삭제</button>
        </div>
      </div>`).join('');
  },

  setTab(tab) { this.tab = tab; render(); },
  setType(t) { this.typeFilter = t; render(); },
  setIndustry(ind) { this.industryFilter = ind; render(); },

  openCreateModal(templateId) {
    const sample = templateId ? this.templates.find(x => x.id === templateId) : null;
    const esc = hwMarketing.esc;
    const lastFilled = hwMarketing.lastImport?.filled || {};
    const html = `
      <div class="mk-dialog-head">
        <div>
          <span class="eyebrow">AD VIDEO · 광고 설정</span>
          <h3 style="margin:2px 0 0">${sample ? esc(sample.title) : '템플릿 없이 자유 제작'}</h3>
        </div>
        <button class="icon-btn" data-mk-close>✕</button>
      </div>
      <div class="mk-split">
        <div class="mk-split-left" style="color:#fff">
          <div class="mk-sec-preview active" style="background:#232530;color:#fff">
            <span class="tag">01 · 대표컷</span>
            <h4>제품·모델·로고 기준 확인</h4>
            <p style="color:#b7bac7">실제 제품 형태·인쇄·로고가 변형되지 않도록 원본을 고정합니다.</p>
          </div>
          <div class="mk-sec-preview" style="background:#232530;color:#fff">
            <span class="tag">02 · 스토리보드</span>
            <h4>컷별 장면·카메라·대사 편집</h4>
            <p style="color:#b7bac7">일괄 수정과 브랜드 발음 사전을 적용한 뒤 생성합니다.</p>
          </div>
          <div class="mk-sec-preview" style="background:#232530;color:#fff">
            <span class="tag">03 · 영상</span>
            <h4>실제 움직임 + 자막 유·무 MP4</h4>
            <p style="color:#b7bac7">Google 영상 API & FFmpeg로 720p / 1080p 실제 파일을 합성합니다.</p>
          </div>
        </div>
        <div class="mk-split-right">
          <div class="mk-form-grid">
            <div class="mk-field">
              <label>비율</label>
              <select id="avRatio">
                <option value="9:16" selected>9:16 (릴스·쇼츠·스토리)</option>
                <option value="16:9">16:9 (유튜브·웹 배너)</option>
                <option value="1:1">1:1 (인스타 피드·썸네일)</option>
                <option value="4:3">4:3 (블로그·발표)</option>
                <option value="3:4">3:4 (상세페이지·피드)</option>
                <option value="21:9">21:9 (와이드 시네마)</option>
              </select>
            </div>
            <div class="mk-field">
              <label>길이</label>
              <select id="avDuration">
                <option value="10">10초</option>
                <option value="15">15초</option>
                <option value="20" selected>20초</option>
                <option value="30">30초</option>
              </select>
            </div>
          </div>

          <div class="mk-field">
            <label>상품 링크 (선택 · 실패해도 입력 유지)</label>
            <div style="display:flex;gap:8px">
              <input id="avUrl" placeholder="https://..." value="${esc(hwMarketing.lastImport?.normalizedUrl || '')}">
              <button class="btn" type="button" id="avImportBtn">불러오기</button>
            </div>
          </div>
          <div id="avImportResult">${hwMarketing.renderImportSummary(hwMarketing.lastImport)}</div>

          <div class="mk-field">
            <label>제품 / 프로젝트 이름 *</label>
            <input id="avTitle" placeholder="예: 120겹파이 카페 도입 광고" value="${esc(lastFilled.productName || '')}">
          </div>
          <div class="mk-field">
            <label>특장점 (최대 150자)</label>
            <textarea id="avUsp" maxlength="150" placeholder="예: 바삭한 120겹 수제 파이, 커피 옆 한 자리로 객단가 상승">${esc((lastFilled.features || []).join(', ').slice(0, 150))}</textarea>
          </div>
          <div class="mk-form-grid">
            <div class="mk-field">
              <label>AI 모델 선택</label>
              <select id="avModel">
                ${this.modelPresets.map(m => `<option value="${esc(m.id)}">${esc(m.name)} (${esc(m.style)})</option>`).join('')}
              </select>
            </div>
            <div class="mk-field">
              <label>말하는 방식</label>
              <select id="avSpeech">
                <option value="내레이션만">내레이션만</option>
                <option value="인물이 직접 말하기">인물이 직접 말하기</option>
                <option value="대사 없음">대사 없음</option>
                <option value="알아서">알아서</option>
              </select>
            </div>
          </div>
          <div class="mk-form-grid">
            <div class="mk-field">
              <label>볼 사람</label>
              <select id="avAudience">
                <option value="알아서">알아서</option>
                <option value="20대">20대</option>
                <option value="30~40대">30~40대</option>
                <option value="50대 이상">50대 이상</option>
                <option value="부모님">부모님</option>
                <option value="직장인">직장인</option>
                <option value="카페 사장/사업자">카페 사장/사업자</option>
              </select>
            </div>
            <div class="mk-field">
              <label>분위기</label>
              <select id="avMood">
                <option value="알아서">알아서</option>
                <option value="밝고 경쾌하게">밝고 경쾌하게</option>
                <option value="고급스럽게">고급스럽게</option>
                <option value="따뜻하게">따뜻하게</option>
                <option value="재미있게">재미있게</option>
                <option value="믿음직하게">믿음직하게</option>
              </select>
            </div>
          </div>
        </div>
      </div>
      <div class="mk-dialog-foot">
        <span style="font-size:12px;color:#625f70">영상 생성 전 대표컷·스토리보드를 먼저 확인합니다.</span>
        <div class="flex" style="gap:8px">
          <button class="btn ghost" data-mk-close>취소</button>
          <button class="mk-cta-yellow" id="avCreateBtn">콘티 만들기</button>
        </div>
      </div>`;

    hwMarketing.openModal(html, {
      onMount: (el) => {
        el.querySelector('#avImportBtn')?.addEventListener('click', async () => {
          const url = el.querySelector('#avUrl').value.trim();
          const btn = el.querySelector('#avImportBtn');
          if (!url) { toast('URL을 입력해 주세요.'); return; }
          btn.disabled = true; btn.textContent = '분석 중...';
          try {
            const imp = await hwMarketing.runImport({ url });
            el.querySelector('#avImportResult').innerHTML = hwMarketing.renderImportSummary(imp);
            if (imp.filled?.productName && !el.querySelector('#avTitle').value) el.querySelector('#avTitle').value = imp.filled.productName;
            if (imp.filled?.features?.length && !el.querySelector('#avUsp').value) el.querySelector('#avUsp').value = imp.filled.features.join(', ').slice(0, 150);
          } catch (err) {
            el.querySelector('#avImportResult').innerHTML = `<div class="mk-notice err">수집 실패: ${esc(err.message)}</div>`;
          } finally { btn.disabled = false; btn.textContent = '불러오기'; }
        });

        el.querySelector('#avCreateBtn')?.addEventListener('click', async () => {
          const title = el.querySelector('#avTitle').value.trim();
          const usp = el.querySelector('#avUsp').value.trim();
          if (!title && !usp) { toast('제품 이름 또는 특장점을 입력해 주세요.'); return; }
          try {
            const created = await hwMarketing.api('/projects', {
              method: 'POST',
              body: {
                kind: 'video',
                title: title || usp.slice(0, 24),
                selectedRecipeId: sample?.id || null,
                productFields: { productName: title, usp },
                settings: {
                  aspectRatio: el.querySelector('#avRatio').value,
                  durationSec: Number(el.querySelector('#avDuration').value),
                  modelRef: el.querySelector('#avModel').value,
                  speechMode: el.querySelector('#avSpeech').value,
                  audience: el.querySelector('#avAudience').value,
                  mood: el.querySelector('#avMood').value,
                  usp
                }
              }
            });
            await this.ensureLoaded(true);
            this.openStoryboard(created.project.projectId);
          } catch (err) { toast('생성 실패: ' + err.message); }
        });
      }
    });
  },

  async openStoryboard(projectId) {
    try {
      const res = await hwMarketing.api(`/projects/${encodeURIComponent(projectId)}`);
      const project = res.project;
      const esc = hwMarketing.esc;

      const renderCuts = (el) => {
        el.querySelector('#avCutsList').innerHTML = (project.nodes || []).map((c, i) => `
          <div class="mk-sec-card">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">
              <strong>CUT ${i + 1} · ${c.startSec}–${c.endSec}초 (${esc(c.mode)})</strong>
              <button class="btn ghost" style="padding:4px 8px;font-size:12px" data-gen-clip="${esc(c.nodeId)}">클립 생성</button>
            </div>
            <div class="mk-form-grid">
              <div class="mk-field"><label>장면 설명</label><textarea data-cut="${i}:scene" style="min-height:52px">${esc(c.scene)}</textarea></div>
              <div class="mk-field"><label>카메라워크</label><textarea data-cut="${i}:camera" style="min-height:52px">${esc(c.camera)}</textarea></div>
            </div>
            <div class="mk-form-grid">
              <div class="mk-field"><label>내레이션</label><input data-cut="${i}:narration" value="${esc(c.narration)}"></div>
              <div class="mk-field"><label>BGM / SFX</label><input data-cut="${i}:sound" value="${esc(c.sound)}"></div>
            </div>
          </div>`).join('');

        el.querySelectorAll('[data-cut]').forEach(inp => {
          inp.addEventListener('input', () => {
            const [idx, key] = inp.dataset.cut.split(':');
            if (project.nodes[Number(idx)]) project.nodes[Number(idx)][key] = inp.value;
          });
        });
        el.querySelectorAll('[data-gen-clip]').forEach(btn => {
          btn.addEventListener('click', async () => {
            btn.disabled = true; btn.textContent = '요청 중...';
            try {
              const r = await hwMarketing.api(`/projects/${encodeURIComponent(project.projectId)}/jobs`, {
                method: 'POST',
                body: { action: 'clip', targetIds: [btn.dataset.genClip] }
              });
              toast(`영상 요청 상태: ${r.job.state}`);
            } catch (err) { toast(err.message); }
            finally { btn.disabled = false; btn.textContent = '클립 생성'; }
          });
        });
      };

      const pron = project.settings?.pronunciation || {};
      const pronText = Object.entries(pron).map(([k, v]) => `${k}=${v}`).join('\n');

      const html = `
        <div class="mk-dialog-head">
          <div>
            <strong>${esc(project.title)}</strong>
            <span class="mk-pill" style="margin-left:8px">${esc(project.settings?.aspectRatio)} · ${project.settings?.durationSec}초 · ${(project.nodes || []).length}컷</span>
          </div>
          <div class="flex" style="gap:6px;flex-wrap:wrap">
            <button class="btn ghost" id="avAiBoardBtn">AI 콘티 생성</button>
            <button class="btn ghost" id="avSaveBtn">저장</button>
            <button class="btn ghost" id="avVoiceBtn">한국어 음성</button>
            <button class="btn ghost" id="avSrtBtn">SRT</button>
            <button class="btn primary" id="avMp4Btn">MP4 합성</button>
            <button class="icon-btn" data-mk-close>✕</button>
          </div>
        </div>
        <div class="mk-dialog-body">
          <div class="mk-field">
            <label>브랜드 발음 사전 (한 줄에 하나씩, 예: 120PIE&COFFEE=백이십파이앤커피)</label>
            <textarea id="avPron" style="min-height:48px" placeholder="120PIE&COFFEE=백이십파이앤커피">${esc(pronText)}</textarea>
          </div>
          <div id="avCutsList"></div>
        </div>`;

      hwMarketing.openModal(html, {
        onMount: (el) => {
          renderCuts(el);
          const parsePron = () => {
            const obj = {};
            el.querySelector('#avPron').value.split(/\r?\n/).forEach(line => {
              const eq = line.indexOf('=');
              if (eq > 0) obj[line.slice(0, eq).trim()] = line.slice(eq + 1).trim();
            });
            return obj;
          };
          el.querySelector('#avSaveBtn')?.addEventListener('click', async () => {
            try {
              const saved = await hwMarketing.api(`/projects/${encodeURIComponent(project.projectId)}`, {
                method: 'PATCH',
                body: { expectedVersion: project.headVersion, nodes: project.nodes, settings: { pronunciation: parsePron() } }
              });
              Object.assign(project, saved.project);
              await this.ensureLoaded(true);
              toast('스토리보드를 저장했습니다.');
            } catch (err) { toast(err.message); }
          });
          el.querySelector('#avAiBoardBtn')?.addEventListener('click', async () => {
            const btn = el.querySelector('#avAiBoardBtn');
            btn.disabled = true; btn.textContent = '생성 중...';
            try {
              const r = await hwMarketing.api(`/projects/${encodeURIComponent(project.projectId)}/jobs`, {
                method: 'POST',
                body: { action: 'storyboard' }
              });
              Object.assign(project, r.project);
              renderCuts(el);
              toast('AI 스토리보드를 반영했습니다.');
            } catch (err) { toast(err.message); }
            finally { btn.disabled = false; btn.textContent = 'AI 콘티 생성'; }
          });
          el.querySelector('#avVoiceBtn')?.addEventListener('click', async () => {
            try {
              const r = await hwMarketing.api(`/projects/${encodeURIComponent(project.projectId)}/jobs`, {
                method: 'POST',
                body: { action: 'voice' }
              });
              if (r.job?.resultRef?.exportId) {
                hwMarketing.triggerDownload(`/api/workspaces/${encodeURIComponent(hwMarketing.wsId())}/marketing/exports/${r.job.resultRef.exportId}`, r.job.resultRef.fileName);
              }
              toast('한국어 내레이션 음성을 생성했습니다.');
            } catch (err) { toast(err.message); }
          });
          el.querySelector('#avSrtBtn')?.addEventListener('click', async () => {
            try {
              const r = await hwMarketing.api(`/projects/${encodeURIComponent(project.projectId)}/export`, {
                method: 'POST',
                body: { variant: 'srt' }
              });
              hwMarketing.triggerDownload(r.downloadUrl, r.export.fileName);
              toast('SRT 자막을 내려받았습니다.');
            } catch (err) { toast(err.message); }
          });
          el.querySelector('#avMp4Btn')?.addEventListener('click', async () => {
            try {
              const r = await hwMarketing.api(`/projects/${encodeURIComponent(project.projectId)}/export`, {
                method: 'POST',
                body: { variant: 'mp4_subtitled' }
              });
              hwMarketing.triggerDownload(r.downloadUrl, r.export.fileName);
              toast('실제 MP4 파일을 내려받았습니다.');
            } catch (err) { toast(err.message); }
          });
        }
      });
    } catch (err) { toast('프로젝트를 열 수 없습니다: ' + err.message); }
  },

  async openGlobalPresetModal() {
    let preset = { defaultUsp: '', pronunciation: {} };
    try {
      const r = await hwMarketing.api('/presets');
      preset = r.preset || preset;
    } catch {}
    const pronText = Object.entries(preset.pronunciation || {}).map(([k, v]) => `${k}=${v}`).join('\n');
    hwMarketing.openModal(`
      <div class="mk-dialog-head">
        <strong>광고영상 공통 설정 (Global Configurator)</strong>
        <button class="icon-btn" data-mk-close>✕</button>
      </div>
      <div class="mk-dialog-body">
        <div class="mk-field">
          <label>기본 제품 특장점 (최대 150자)</label>
          <textarea id="gpUsp" maxlength="150">${hwMarketing.esc(preset.defaultUsp || '')}</textarea>
        </div>
        <div class="mk-field">
          <label>기본 브랜드 발음 사전 (예: 120PIE&COFFEE=백이십파이앤커피)</label>
          <textarea id="gpPron">${hwMarketing.esc(pronText)}</textarea>
        </div>
      </div>
      <div class="mk-dialog-foot">
        <span></span>
        <button class="mk-cta-yellow" id="gpSaveBtn">설정 저장</button>
      </div>`, {
      onMount: (el) => {
        el.querySelector('#gpSaveBtn')?.addEventListener('click', async () => {
          const obj = {};
          el.querySelector('#gpPron').value.split(/\r?\n/).forEach(line => {
            const eq = line.indexOf('=');
            if (eq > 0) obj[line.slice(0, eq).trim()] = line.slice(eq + 1).trim();
          });
          await hwMarketing.api('/presets', {
            method: 'PUT',
            body: { defaultUsp: el.querySelector('#gpUsp').value.trim(), pronunciation: obj }
          });
          hwMarketing.closeModal();
          toast('공통 설정을 저장했습니다.');
        });
      }
    });
  },

  async deleteProject(projectId) {
    if (!confirm('이 광고영상 작업을 삭제할까요?')) return;
    try {
      await hwMarketing.api(`/projects/${encodeURIComponent(projectId)}`, { method: 'DELETE' });
      await this.ensureLoaded(true);
      render();
      toast('삭제되었습니다.');
    } catch (err) { toast(err.message); }
  }
};
