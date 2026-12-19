/* HooniWorks AI Marketing Module 2: Detail Page Studio (#detail-page) */
const hwDetailStudio = {
  tab: 'create', // 'create' | 'projects'
  styleFilter: 'all', // 'all' | 'modern' | 'editorial'
  templates: [],
  projects: [],
  loadedWs: null,

  async ensureLoaded(force = false) {
    const ws = hwMarketing.wsId();
    if (this.loadedWs === ws && !force) return;
    this.loadedWs = ws;
    await hwMarketing.loadCapabilities(force);
    try {
      const [tpl, prj] = await Promise.all([
        hwMarketing.api('/templates?kind=detail'),
        hwMarketing.api('/projects?kind=detail')
      ]);
      this.templates = tpl.items || [];
      this.projects = prj.projects || [];
    } catch (err) {
      toast('상세페이지 데이터를 불러오지 못했습니다: ' + err.message);
    }
  },

  render() {
    if (!data) return emptyNoWorkspaceView('상세페이지 제작');
    if (this.loadedWs !== hwMarketing.wsId()) {
      this.ensureLoaded().then(() => render());
    }
    return `
      <div class="mk-shell">
        <div class="mk-head-bar">
          <div>
            <span class="eyebrow">AI MARKETING · DETAIL PAGE</span>
            <h1 style="margin:4px 0 6px">상세페이지 제작</h1>
            <p class="muted" style="margin:0">스타일을 고르고 상품 URL 또는 특징을 입력하면 모바일 세로형 상세페이지를 바로 제작·편집·다운로드합니다.</p>
          </div>
          ${hwMarketing.renderCapBadges(hwMarketing.capabilities)}
        </div>

        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:14px">
          <button class="mk-card-new" style="min-height:148px;align-items:flex-start;text-align:left" onclick="hwDetailStudio.openMaterialsModal({ style: 'editorial', title: '에디토리얼' })">
            <div style="display:flex;align-items:center;gap:12px">
              <span class="orb" style="width:42px;height:42px;font-size:20px;background:#23242c">+</span>
              <div>
                <strong style="font-size:16px;color:#1b1c22;display:block">에디토리얼 스타일로 만들기</strong>
                <span style="font-size:12.5px;color:#5e5a6b">스토리·여백·대비 중심 세로형 상세페이지</span>
              </div>
            </div>
          </button>
          <button class="mk-card-new" style="min-height:148px;align-items:flex-start;text-align:left;background:linear-gradient(135deg,#fff8ea,#ffefc9);border-color:#ebd08e" onclick="hwDetailStudio.openMaterialsModal({ style: 'modern', title: '모던' })">
            <div style="display:flex;align-items:center;gap:12px">
              <span class="orb" style="width:42px;height:42px;font-size:20px;background:#f29a1f">+</span>
              <div>
                <strong style="font-size:16px;color:#1b1c22;display:block">모던 스타일로 만들기</strong>
                <span style="font-size:12.5px;color:#6c5c39">큰 제품 사진·볼드 타이포·스펙 카드 중심</span>
              </div>
            </div>
          </button>
        </div>

        <div>
          <div class="mk-head-bar" style="margin-bottom:12px">
            <h3 style="margin:0">내 상세페이지 프로젝트 (${this.projects.length})</h3>
          </div>
          ${this.renderProjectsList()}
        </div>
      </div>`;
  },

  renderCoverCard(t) {
    const esc = hwMarketing.esc;
    return `
      <article class="mk-cover ${esc(t.style)}" onclick="hwDetailStudio.openSamplePreview('${esc(t.id)}')">
        <div class="mk-cover-top">
          <span class="mk-style-badge">${t.style === 'modern' ? '모던 스타일' : '에디토리얼 스타일'}</span>
          <span class="mk-cover-kicker">${esc(t.industry)} · ${t.type === 'service' ? '서비스' : '제품'}</span>
          <div class="mk-cover-title">${esc(t.title)}</div>
          <p class="mk-cover-sub">${esc(t.subtitle)}</p>
        </div>
        <div class="mk-cover-visual" style="background:linear-gradient(135deg,${esc(t.accentColor)}22,${esc(t.accentColor)}88)">
          <span class="mk-pill" style="background:#fff;color:#17181a">${(t.orderedBlocks || []).length}개 섹션 흐름</span>
        </div>
        <div class="mk-cover-foot">
          <span>${esc(t.industry)}</span>
          <span>전체 보기</span>
        </div>
      </article>`;
  },

  renderProjectsList() {
    if (!this.projects.length) {
      return `<div class="panel" style="padding:36px;text-align:center">
        <h3>아직 저장된 상세페이지 프로젝트가 없습니다</h3>
        <p class="muted">위 버튼에서 스타일을 고르고 새 상세페이지를 만들어 보세요.</p>
      </div>`;
    }
    return this.projects.map(p => {
      const ts = p.createdAt ? p.createdAt.slice(0, 16).replace('T', ' ') : '';
      return `
      <div class="mk-proj-row">
        <div>
          <strong style="font-size:15px">${hwMarketing.esc(p.title)}</strong>
          <div class="mk-pill-row">
            <span class="mk-pill">${p.style === 'modern' ? '모던' : '에디토리얼'}</span>
            <span class="mk-pill">${(p.nodes || []).length}장</span>
            <span class="mk-pill">v${p.headVersion}</span>
            <span class="mk-pill">${hwMarketing.esc(p.state)}</span>
            ${ts ? `<span class="mk-pill">${hwMarketing.esc(ts)}</span>` : ''}
            ${p.approvedVersion === p.headVersion ? `<span class="mk-pill" style="background:#e6f6ee;color:#1b6e44">승인됨</span>` : ''}
          </div>
        </div>
        <div class="flex" style="gap:8px">
          <button class="btn primary" onclick="hwDetailStudio.openEditor('${hwMarketing.esc(p.projectId)}')">열기 / 편집</button>
          <button class="btn ghost" style="color:#c53030" onclick="hwDetailStudio.deleteProject('${hwMarketing.esc(p.projectId)}')">삭제</button>
        </div>
      </div>`;
    }).join('');
  },

  setTab(tab) {
    this.tab = tab;
    render();
  },

  setStyle(style) {
    this.styleFilter = style;
    render();
  },

  openSamplePreview(sampleId) {
    const t = this.templates.find(x => x.id === sampleId);
    if (!t) return;
    const esc = hwMarketing.esc;
    const blocks = (t.orderedBlocks || ['hero', 'problem', 'story', 'summary', 'point', 'detail', 'faq', 'spec', 'cta']);
    const isModern = t.style === 'modern';
    const html = `
      <div class="mk-dialog-head">
        <div>
          <strong>${isModern ? '모던 스타일' : '에디토리얼 스타일'}</strong>
          <span style="color:#a9abb5;margin-left:8px;font-size:13px">${esc(t.title)}</span>
        </div>
        <button class="icon-btn" data-mk-close style="color:#fff">✕</button>
      </div>
      <div class="mk-dialog-body" style="max-height:70vh;overflow-y:auto">
        <div style="max-width:520px;margin:0 auto;background:#fbfaf6;color:#17181a;font-family:Pretendard,sans-serif">
          ${blocks.map((b, i) => `
            <section style="padding:46px 28px;background:${i % 2 ? '#f3f1ea' : (!isModern && ['problem', 'detail'].includes(b) ? '#17181c' : '#fbfaf6')};color:${!isModern && ['problem', 'detail'].includes(b) && i % 2 === 0 ? '#f6f5f1' : '#17181a'}">
              <div style="font-size:11px;font-weight:800;letter-spacing:.12em;color:${esc(t.accentColor)}">${esc(b.toUpperCase())}</div>
              <h3 style="font-size:${i === 0 ? '30px' : '22px'};font-weight:${isModern ? '800' : (i === 0 ? '300' : '700')};margin:10px 0 8px;line-height:1.25">
                ${i === 0 ? esc(t.title) : `${esc(b.toUpperCase())} 섹션 예시`}
              </h3>
              <p style="font-size:14px;opacity:.75;line-height:1.6;margin:0">${i === 0 ? esc(t.subtitle) : '실제 생성 시 상품 정보와 승인된 사진이 이 배치와 여백으로 채워집니다.'}</p>
            </section>`).join('')}
        </div>
      </div>
      <div class="mk-dialog-foot">
        <button class="mk-cta-yellow" style="width:100%" id="mkUseStyleBtn">이 스타일로 만들기</button>
      </div>`;
    hwMarketing.openModal(html, {
      className: 'mobile-preview',
      onMount: (el) => {
        el.querySelector('#mkUseStyleBtn')?.addEventListener('click', () => {
          this.openMaterialsModal(t);
        });
      }
    });
  },

  openMaterialsModal(sample) {
    const esc = hwMarketing.esc;
    const defaultStyle = sample?.style || 'editorial';
    // Always start fresh when opening the creation modal (never leak previous URL import)
    hwMarketing.lastImport = null;
    const lastFilled = {};
    const html = `
      <div class="mk-dialog-head">
        <div>
          <span class="eyebrow">DETAIL PAGE · 재료 입력</span>
          <h3 style="margin:2px 0 0">${sample ? `${esc(sample.title)} 스타일로 만들기` : '새 상세페이지 만들기'}</h3>
        </div>
        <button class="icon-btn" data-mk-close>✕</button>
      </div>
      <div class="mk-dialog-body">
        <div class="mk-form-grid">
          <div class="mk-field">
            <label>스타일</label>
            <select id="dpStyle">
              <option value="editorial" ${defaultStyle === 'editorial' ? 'selected' : ''}>에디토리얼 스타일</option>
              <option value="modern" ${defaultStyle === 'modern' ? 'selected' : ''}>모던 스타일</option>
            </select>
          </div>
          <div class="mk-field">
            <label>분량 (장 수)</label>
            <select id="dpLength">
              <option value="10">짧게 (10장)</option>
              <option value="20" selected>보통 (20장)</option>
              <option value="30">길게 (30장)</option>
            </select>
          </div>
        </div>

        <div class="mk-field">
          <label>판매 페이지 링크로 자동 채우기 (선택 · 실패해도 입력 내용은 유지됩니다)</label>
          <div style="display:flex;gap:8px">
            <input id="dpUrl" type="url" placeholder="https://..." value="${esc(hwMarketing.lastImport?.normalizedUrl || '')}">
            <button class="btn" type="button" id="dpImportBtn">불러오기</button>
          </div>
        </div>
        <div id="dpImportResult">${hwMarketing.renderImportSummary(hwMarketing.lastImport)}</div>

        <div class="mk-form-grid">
          <div class="mk-field">
            <label>상품명 *</label>
            <input id="dpName" placeholder="예: 모로 텀블러 500ml" value="${esc(lastFilled.productName || '')}">
          </div>
          <div class="mk-field">
            <label>가격 / 조건 (선택 · 승인 전 자동 확정 안 됨)</label>
            <input id="dpPrice" placeholder="예: 정가 39,000원 / 판매가 29,000원" value="${esc(lastFilled.price || '')}">
          </div>
        </div>
        <div class="mk-field">
          <label>상품 설명 / 특징 (줄바꿈으로 여러 특징 입력)</label>
          <textarea id="dpFeatures" placeholder="핵심 특징을 한 줄씩 입력하거나 URL에서 불러오세요.">${esc((lastFilled.features || []).join('\n') || lastFilled.description || '')}</textarea>
        </div>
        <div class="mk-form-grid">
          <div class="mk-field">
            <label>구성품 / 옵션 (쉼표 구분)</label>
            <input id="dpComponents" placeholder="예: 본품, 뚜껑, 전용 파우치" value="${esc((lastFilled.components || []).join(', '))}">
          </div>
          <div class="mk-field">
            <label>CTA 버튼 문구 / 도착 URL</label>
            <input id="dpCtaText" placeholder="예: 지금 확인하기" value="${esc(lastFilled.ctaText || data?.brand?.cta || '지금 확인하기')}">
          </div>
        </div>
        <div class="mk-field">
          <label>추가 내용 (줄 시작 <code># 주제</code>마다 별도 장으로 분리)</label>
          <textarea id="dpCustom" placeholder="# 보관 방법&#10;서늘한 곳에 보관하세요."></textarea>
        </div>
      </div>
      <div class="mk-dialog-foot">
        <span style="font-size:12px;color:#625f70">생성 API 호출 없이 초안 기획을 먼저 만들고, 각 장별 AI 생성·편집이 가능합니다.</span>
        <div class="flex" style="gap:8px">
          <button class="btn ghost" data-mk-close>취소</button>
          <button class="mk-cta-yellow" id="dpCreateBtn">이 기획으로 만들기</button>
        </div>
      </div>`;

    hwMarketing.openModal(html, {
      onMount: (el) => {
        el.querySelector('#dpImportBtn')?.addEventListener('click', async () => {
          const btn = el.querySelector('#dpImportBtn');
          const url = el.querySelector('#dpUrl').value.trim();
          const resBox = el.querySelector('#dpImportResult');
          if (!url) { toast('URL을 입력해 주세요.'); return; }
          btn.disabled = true;
          btn.textContent = '분석 중...';
          try {
            const imp = await hwMarketing.runImport({ url });
            resBox.innerHTML = hwMarketing.renderImportSummary(imp);
            const f = imp.filled || {};
            if (f.productName && !el.querySelector('#dpName').value) el.querySelector('#dpName').value = f.productName;
            if (f.price && !el.querySelector('#dpPrice').value) el.querySelector('#dpPrice').value = f.price;
            if ((f.features?.length || f.description) && !el.querySelector('#dpFeatures').value) {
              el.querySelector('#dpFeatures').value = (f.features || []).join('\n') || f.description || '';
            }
            if (f.components?.length && !el.querySelector('#dpComponents').value) {
              el.querySelector('#dpComponents').value = f.components.join(', ');
            }
            toast('상품 정보를 분석했습니다.');
          } catch (err) {
            resBox.innerHTML = `<div class="mk-notice err">수집 실패: ${esc(err.message)} — 입력한 내용은 그대로 유지됩니다.</div>`;
          } finally {
            btn.disabled = false;
            btn.textContent = '불러오기';
          }
        });

        el.querySelector('#dpCreateBtn')?.addEventListener('click', async () => {
          const name = el.querySelector('#dpName').value.trim();
          if (!name) { toast('상품명을 입력해 주세요.'); return; }
          const style = el.querySelector('#dpStyle').value;
          const lengthCount = Number(el.querySelector('#dpLength').value) || 10;
          const features = el.querySelector('#dpFeatures').value.split(/\r?\n/).map(s => s.trim()).filter(Boolean);
          const components = el.querySelector('#dpComponents').value.split(',').map(s => s.trim()).filter(Boolean);
          try {
            const created = await hwMarketing.api('/projects', {
              method: 'POST',
              body: {
                kind: 'detail',
                title: name,
                selectedRecipeId: sample?.id || null,
                style,
                settings: { lengthCount, accentColor: sample?.accentColor },
                productFields: {
                  productName: name,
                  description: features[0] || '',
                  features,
                  components,
                  price: el.querySelector('#dpPrice').value.trim(),
                  ctaText: el.querySelector('#dpCtaText').value.trim() || '지금 확인하기',
                  ctaUrl: el.querySelector('#dpUrl').value.trim(),
                  customTopics: el.querySelector('#dpCustom').value.trim(),
                  images: (hwMarketing.lastImport?.imageCandidates || []).slice(0, 3).map(i => i.url)
                }
              }
            });
            await this.ensureLoaded(true);
            this.openEditor(created.project.projectId);
          } catch (err) {
            toast('프로젝트 생성 실패: ' + err.message);
          }
        });
      }
    });
  },

  async openEditor(projectId) {
    try {
      const res = await hwMarketing.api(`/projects/${encodeURIComponent(projectId)}`);
      const project = res.project;
      let activeIdx = 0;

      const renderPreviewCard = (n, i) => {
        const esc = hwMarketing.esc;
        const p = n.payload || {};
        const isModern = project.style === 'modern';
        const isInv = !isModern && ['problem', 'detail', 'scene', 'howto'].includes(n.type);
        const isCta = n.type === 'cta';
        const cls = isCta ? (isModern ? 'cta-modern' : 'cta-editorial') : (isInv ? 'inv' : (i % 2 === 1 ? 'alt' : ''));
        const chips = Array.isArray(p.chips) ? p.chips.filter(Boolean) : [];
        const rows = Array.isArray(p.rows) ? p.rows.filter(r => r && (r.key || r.value)) : [];
        const media = p.imageUrl
          ? `<img class="mk-dp-media" src="${esc(p.imageUrl)}" alt="${esc(p.title || '')}">`
          : (['hero', 'story', 'point', 'detail'].includes(n.type)
              ? `<div class="mk-dp-placeholder"><strong>대표 사진 자리</strong><span>우측 [사진 생성] 또는 이미지 URL 입력</span></div>`
              : '');
        return `
          <div class="mk-sec-preview ${cls} ${i === activeIdx ? 'active' : ''}" data-idx="${i}">
            <span class="mk-sec-num">${i + 1}</span>
            <div class="mk-dp-inner">
              ${p.label ? `<div class="mk-dp-lab">${esc(p.label)}</div>` : ''}
              ${n.type === 'hero'
                ? `<h3 class="mk-dp-h1 ${isModern ? 'modern' : 'editorial'}">${esc(p.title || '')}${p.emphasis ? ` <em>${esc(p.emphasis)}</em>` : ''}</h3>`
                : `<h4 class="mk-dp-h2">${esc(p.title || '')}${p.emphasis ? ` <em>${esc(p.emphasis)}</em>` : ''}</h4>`}
              ${p.body ? `<p class="mk-dp-body">${esc(p.body)}</p>` : ''}
              ${chips.length ? `<div class="mk-dp-chips">${chips.map(c => `<span class="mk-dp-chip">${esc(typeof c === 'string' ? c : `${c.label || ''} ${c.value || ''}`)}</span>`).join('')}</div>` : ''}
              ${rows.length ? `<div class="mk-dp-grid">${rows.map(r => `<div class="mk-dp-card"><strong>${esc(r.key || r.title || '')}</strong><span>${esc(r.value || r.text || '')}</span></div>`).join('')}</div>` : ''}
              ${isCta ? `<div class="mk-dp-cta-btn ${isModern ? 'modern' : 'editorial'}">${esc(p.ctaText || '지금 확인하기')} →</div>` : ''}
            </div>
            ${media}
          </div>`;
      };

      const renderInside = (el) => {
        const nodes = project.nodes || [];
        const esc = hwMarketing.esc;
        const isModern = project.style === 'modern';
        const acc = project.settings?.accentColor || (isModern ? '#f29a1f' : '#7fb7c4');
        const accText = isModern ? '#9e671a' : '#3a717e';
        const imgReady = nodes.filter(n => n.payload?.imageUrl).length;

        el.querySelector('#dpEditLeft').innerHTML = `
          <div class="mk-stage-frame" style="--dp-acc:${esc(acc)};--dp-acc-text:${esc(accText)}">
            ${nodes.map((n, i) => renderPreviewCard(n, i)).join('')}
          </div>
          <div class="mk-dp-footbar" style="margin-top:10px;border-radius:10px">
            <span>사진 ${imgReady}/${nodes.length} · ${isModern ? '모던' : '에디토리얼'}</span>
            <span>좌측 장을 누르면 우측 폼으로 이동</span>
          </div>`;

        el.querySelector('#dpEditRight').innerHTML = nodes.map((n, i) => {
          const p = n.payload || {};
          const chipStr = Array.isArray(p.chips) ? p.chips.map(c => typeof c === 'string' ? c : `${c.label || ''} ${c.value || ''}`.trim()).join(', ') : '';
          return `
          <div class="mk-sec-card ${i === activeIdx ? 'active' : ''}" data-card="${i}">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:10px">
              <strong>${i + 1}. ${esc(n.type.toUpperCase())} ${n.locked ? '(고정)' : ''}</strong>
              <div class="flex" style="gap:6px">
                ${!n.locked && i > 1 ? `<button class="btn ghost" style="padding:4px 8px;font-size:12px" data-move="${i}:-1">↑</button>` : ''}
                ${!n.locked && i < nodes.length - 2 ? `<button class="btn ghost" style="padding:4px 8px;font-size:12px" data-move="${i}:1">↓</button>` : ''}
                <button class="btn ghost" style="padding:4px 8px;font-size:12px" data-clear-img="${i}">사진 비우기</button>
                <button class="btn primary" style="padding:4px 10px;font-size:12px" data-gen-sec="${esc(n.nodeId)}">사진 생성</button>
              </div>
            </div>
            <div class="mk-form-grid" style="margin-bottom:8px">
              <div class="mk-field" style="margin-bottom:0">
                <label>라벨 (Eyebrow)</label>
                <input data-edit="${i}:label" value="${esc(p.label || '')}">
              </div>
              <div class="mk-field" style="margin-bottom:0">
                <label>칩 (쉼표 구분)</label>
                <input data-edit-chips="${i}" placeholder="예: 겹 120, 필링 9종" value="${esc(chipStr)}">
              </div>
            </div>
            <div class="mk-form-grid" style="margin-bottom:8px">
              <div class="mk-field" style="margin-bottom:0">
                <label>큰 제목</label>
                <input data-edit="${i}:title" value="${esc(p.title || '')}">
              </div>
              <div class="mk-field" style="margin-bottom:0">
                <label>강조 제목 (색상/굵기)</label>
                <input data-edit="${i}:emphasis" value="${esc(p.emphasis || '')}">
              </div>
            </div>
            <div class="mk-field" style="margin-bottom:8px">
              <label>본문 설명</label>
              <textarea data-edit="${i}:body" style="min-height:54px">${esc(p.body || '')}</textarea>
            </div>
            <div class="mk-field" style="margin-bottom:0">
              <label>이미지 URL (직접 교체 가능)</label>
              <input data-edit="${i}:imageUrl" placeholder="https://... (비워두면 AI 사진 생성 자리)" value="${esc(p.imageUrl || '')}">
            </div>
          </div>`;
        }).join('');

        el.querySelectorAll('[data-idx]').forEach(p => {
          p.addEventListener('click', () => {
            activeIdx = Number(p.dataset.idx);
            el.querySelectorAll('#dpEditLeft [data-idx]').forEach(c => c.classList.toggle('active', Number(c.dataset.idx) === activeIdx));
            el.querySelectorAll('#dpEditRight [data-card]').forEach(c => c.classList.toggle('active', Number(c.dataset.card) === activeIdx));
            el.querySelector(`[data-card="${activeIdx}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
          });
        });
        const refreshSinglePreview = (idx) => {
          const leftCard = el.querySelector(`#dpEditLeft [data-idx="${idx}"]`);
          if (!leftCard) return;
          const tmp = document.createElement('div');
          tmp.innerHTML = renderPreviewCard(project.nodes[idx], idx).trim();
          leftCard.replaceWith(tmp.firstElementChild);
        };
        el.querySelectorAll('[data-edit]').forEach(inp => {
          inp.addEventListener('input', () => {
            const [idx, key] = inp.dataset.edit.split(':');
            const node = project.nodes[Number(idx)];
            if (node) {
              node.payload[key] = inp.value;
              refreshSinglePreview(Number(idx));
            }
          });
        });
        el.querySelectorAll('[data-edit-chips]').forEach(inp => {
          inp.addEventListener('input', () => {
            const idx = Number(inp.dataset.editChips);
            const node = project.nodes[idx];
            if (node) {
              node.payload.chips = inp.value.split(',').map(s => s.trim()).filter(Boolean);
              refreshSinglePreview(idx);
            }
          });
        });
        el.querySelectorAll('[data-clear-img]').forEach(btn => {
          btn.addEventListener('click', () => {
            const idx = Number(btn.dataset.clearImg);
            if (project.nodes[idx]) {
              project.nodes[idx].payload.imageUrl = '';
              renderInside(el);
            }
          });
        });
        el.querySelectorAll('[data-move]').forEach(btn => {
          btn.addEventListener('click', () => {
            const [idxStr, dirStr] = btn.dataset.move.split(':');
            const idx = Number(idxStr), next = idx + Number(dirStr);
            if (next < 1 || next >= project.nodes.length - 1) return;
            const tmp = project.nodes[idx];
            project.nodes[idx] = project.nodes[next];
            project.nodes[next] = tmp;
            activeIdx = next;
            renderInside(el);
          });
        });
        el.querySelectorAll('[data-gen-sec]').forEach(btn => {
          btn.addEventListener('click', async () => {
            const nodeId = btn.dataset.genSec;
            btn.disabled = true;
            btn.textContent = '생성 중...';
            try {
              const r = await hwMarketing.api(`/projects/${encodeURIComponent(project.projectId)}/jobs`, {
                method: 'POST',
                body: { action: 'section', targetIds: [nodeId] }
              });
              Object.assign(project, r.project);
              renderInside(el);
              toast('섹션 이미지를 생성했습니다.');
            } catch (err) {
              toast(err.message);
              btn.disabled = false;
              btn.textContent = '사진 생성';
            }
          });
        });
      };

      const html = `
        <div class="mk-dialog-head">
          <div>
            <strong>${hwMarketing.esc(project.title)}</strong>
            <span class="mk-pill" style="margin-left:8px">${project.style === 'modern' ? '모던' : '에디토리얼'} · ${(project.nodes || []).length}장 · v${project.headVersion}</span>
          </div>
          <div class="flex" style="gap:6px;flex-wrap:wrap">
            <button class="btn ghost" id="dpAiPlanBtn">AI 기획안 생성</button>
            <button class="btn ghost" id="dpGenAllImgsBtn">빈 사진 일괄 생성</button>
            <button class="btn ghost" id="dpFullViewBtn">전체 미리보기</button>
            <button class="btn ghost" id="dpSaveBtn">변경 저장</button>
            <button class="btn ghost" id="dpHtmlBtn">HTML 다운로드</button>
            <button class="btn primary" id="dpZipBtn">ZIP 다운로드</button>
            <button class="icon-btn" data-mk-close>✕</button>
          </div>
        </div>
        <div class="mk-split">
          <div class="mk-split-left" id="dpEditLeft"></div>
          <div class="mk-split-right" id="dpEditRight"></div>
        </div>`;

      hwMarketing.openModal(html, {
        onMount: (el) => {
          renderInside(el);
          el.querySelector('#dpGenAllImgsBtn')?.addEventListener('click', async () => {
            const btn = el.querySelector('#dpGenAllImgsBtn');
            const targets = (project.nodes || []).filter(n => !n.payload?.imageUrl && ['hero', 'story', 'point', 'detail', 'scene'].includes(n.type)).slice(0, 6);
            if (!targets.length) { toast('생성할 빈 사진 섹션이 없습니다.'); return; }
            if (!confirm(`${targets.length}개 섹션의 AI 상업 사진을 순서대로 생성할까요? (이미지 API 비용 발생)`)) return;
            btn.disabled = true;
            let okCount = 0;
            for (let i = 0; i < targets.length; i++) {
              btn.textContent = `사진 생성 (${i + 1}/${targets.length})`;
              try {
                const r = await hwMarketing.api(`/projects/${encodeURIComponent(project.projectId)}/jobs`, {
                  method: 'POST',
                  body: { action: 'section', targetIds: [targets[i].nodeId] }
                });
                Object.assign(project, r.project);
                okCount++;
                renderInside(el);
              } catch (err) {
                toast(`섹션 생성 실패: ${err.message}`);
                break;
              }
            }
            btn.disabled = false;
            btn.textContent = '빈 사진 일괄 생성';
            if (okCount) toast(`${okCount}장의 AI 사진을 생성했습니다.`);
          });
          el.querySelector('#dpFullViewBtn')?.addEventListener('click', async () => {
            try {
              await hwMarketing.api(`/projects/${encodeURIComponent(project.projectId)}`, {
                method: 'PATCH',
                body: { expectedVersion: project.headVersion, nodes: project.nodes }
              }).then(s => Object.assign(project, s.project));
              const r = await hwMarketing.api(`/projects/${encodeURIComponent(project.projectId)}/export`, {
                method: 'POST',
                body: { variant: 'html' }
              });
              window.open(r.downloadUrl, '_blank', 'noopener');
            } catch (err) { toast(err.message); }
          });
          el.querySelector('#dpSaveBtn')?.addEventListener('click', async () => {
            try {
              const saved = await hwMarketing.api(`/projects/${encodeURIComponent(project.projectId)}`, {
                method: 'PATCH',
                body: { expectedVersion: project.headVersion, nodes: project.nodes }
              });
              Object.assign(project, saved.project);
              await this.ensureLoaded(true);
              renderInside(el);
              toast('저장되었습니다 (유료 API 호출 없음).');
            } catch (err) { toast(err.message); }
          });
          el.querySelector('#dpAiPlanBtn')?.addEventListener('click', async () => {
            const btn = el.querySelector('#dpAiPlanBtn');
            btn.disabled = true; btn.textContent = '기획 중...';
            try {
              const r = await hwMarketing.api(`/projects/${encodeURIComponent(project.projectId)}/jobs`, {
                method: 'POST',
                body: { action: 'plan' }
              });
              Object.assign(project, r.project);
              renderInside(el);
              toast('AI 기획안을 반영했습니다.');
            } catch (err) { toast(err.message); }
            finally { btn.disabled = false; btn.textContent = 'AI 기획안 생성'; }
          });
          el.querySelector('#dpHtmlBtn')?.addEventListener('click', async () => {
            try {
              const r = await hwMarketing.api(`/projects/${encodeURIComponent(project.projectId)}/export`, {
                method: 'POST',
                body: { variant: 'html' }
              });
              hwMarketing.triggerDownload(r.downloadUrl, r.export.fileName);
              toast('애니메이션 HTML을 내려받았습니다.');
            } catch (err) { toast(err.message); }
          });
          el.querySelector('#dpZipBtn')?.addEventListener('click', async () => {
            try {
              const r = await hwMarketing.api(`/projects/${encodeURIComponent(project.projectId)}/export`, {
                method: 'POST',
                body: { variant: 'zip' }
              });
              hwMarketing.triggerDownload(r.downloadUrl, r.export.fileName);
              toast('ZIP 패키지를 내려받았습니다.');
            } catch (err) { toast(err.message); }
          });
        }
      });
    } catch (err) {
      toast('프로젝트를 열 수 없습니다: ' + err.message);
    }
  },

  deleteProject(projectId) {
    const p = this.projects.find(x => x.projectId === projectId);
    const title = p?.title || '이 상세페이지 프로젝트';
    hwMarketing.openModal(`
      <div class="mk-dialog-head">
        <strong>프로젝트 삭제</strong>
        <button class="icon-btn" data-mk-close>✕</button>
      </div>
      <div class="mk-dialog-body" style="padding:24px;background:#fff;color:#1e1d26">
        <p style="margin:0;font-size:14.5px;line-height:1.6"><strong>${hwMarketing.esc(title)}</strong> 프로젝트를 삭제할까요?<br><span style="color:#6d687b;font-size:12.5px">삭제 후에는 복구할 수 없습니다.</span></p>
      </div>
      <div class="mk-dialog-foot" style="background:#faf9fc">
        <span></span>
        <div class="flex" style="gap:8px">
          <button class="btn ghost" data-mk-close>취소</button>
          <button class="btn primary" id="dpConfirmDeleteBtn" style="background:#d93025;border-color:#d93025">삭제 확인</button>
        </div>
      </div>`, {
      className: 'mk-confirm',
      onMount: (el) => {
        el.querySelector('#dpConfirmDeleteBtn')?.addEventListener('click', async () => {
          const btn = el.querySelector('#dpConfirmDeleteBtn');
          btn.disabled = true;
          btn.textContent = '삭제 중...';
          try {
            await hwMarketing.api(`/projects/${encodeURIComponent(projectId)}`, { method: 'DELETE' });
            hwMarketing.closeModal();
            await this.ensureLoaded(true);
            render();
            toast('삭제되었습니다.');
          } catch (err) {
            btn.disabled = false;
            btn.textContent = '삭제 확인';
            toast('삭제 실패: ' + err.message);
          }
        });
      }
    });
  }
};
