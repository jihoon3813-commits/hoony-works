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

        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:14px">
          <button class="mk-card-new" style="min-height:142px;align-items:flex-start;text-align:left" onclick="hwDetailStudio.openMaterialsModal({ style: 'editorial', title: '에디토리얼' })">
            <div style="display:flex;align-items:center;gap:12px">
              <span class="orb" style="width:42px;height:42px;font-size:20px;background:#2b2119">+</span>
              <div>
                <strong style="font-size:15.5px;color:#1b1c22;display:block">기본 · 에디토리얼 스타일</strong>
                <span style="font-size:12px;color:#5e5a6b">아이보리·에스프레소·골드 화보형</span>
              </div>
            </div>
          </button>
          <button class="mk-card-new" style="min-height:142px;align-items:flex-start;text-align:left;background:linear-gradient(135deg,#eef5ff,#e0edff);border-color:#a5c4f8" onclick="hwDetailStudio.openMaterialsModal({ style: 'modern', title: '모던' })">
            <div style="display:flex;align-items:center;gap:12px">
              <span class="orb" style="width:42px;height:42px;font-size:20px;background:#1d4ed8">+</span>
              <div>
                <strong style="font-size:15.5px;color:#0f172a;display:block">기본 · 모던 스타일</strong>
                <span style="font-size:12px;color:#3b5170">네이비·아이스블루·신뢰 카탈로그형</span>
              </div>
            </div>
          </button>
          <button class="mk-card-new" style="min-height:142px;align-items:flex-start;text-align:left;background:linear-gradient(135deg,#faf5ff,#efe4ff);border-color:#c4a5f8" onclick="hwDetailStudio.openMaterialsModal({ style: 'reference', title: '참고 URL 디자인' })">
            <div style="display:flex;align-items:center;gap:12px">
              <span class="orb" style="width:42px;height:42px;font-size:20px;background:#6d5ce7">★</span>
              <div>
                <strong style="font-size:15.5px;color:#231942;display:block">참고 URL 디자인으로 만들기</strong>
                <span style="font-size:12px;color:#574880">원하는 URL의 색상·폰트·섹션 구조를 그대로 적용</span>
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
    const isRefMode = sample?.style === 'reference';
    const defaultStyle = isRefMode ? 'editorial' : (sample?.style || 'editorial');
    // Always start fresh when opening the creation modal (never leak previous URL import)
    hwMarketing.lastImport = null;
    let analyzedDesign = null;
    const lastFilled = {};
    const html = `
      <div class="mk-dialog-head">
        <div>
          <span class="eyebrow">DETAIL PAGE · 재료 및 디자인 설정</span>
          <h3 style="margin:2px 0 0">${isRefMode ? '참고 URL 디자인으로 상세페이지 만들기' : (sample ? `${esc(sample.title)} 스타일로 만들기` : '새 상세페이지 만들기')}</h3>
        </div>
        <button class="icon-btn" data-mk-close>✕</button>
      </div>
      <div class="mk-dialog-body">
        <div style="border:1.5px solid ${isRefMode ? '#6d5ce7' : '#e4dff2'};background:${isRefMode ? '#f7f4ff' : '#faf9fd'};border-radius:14px;padding:14px 16px;margin-bottom:14px">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">
            <strong style="font-size:13.5px;color:#2b224a">1. 디자인 기준 선택 (기본 디자인 또는 참고 URL 디자인)</strong>
            <span class="mk-pill" style="background:#fff">참고 URL의 문구·사진은 복사하지 않고 디자인·구조만 추출</span>
          </div>
          <div class="mk-form-grid" style="margin-bottom:10px">
            <div class="mk-field" style="margin-bottom:0">
              <label>기본 스타일</label>
              <select id="dpStyle">
                <option value="editorial" ${defaultStyle === 'editorial' ? 'selected' : ''}>기본 · 에디토리얼 (아이보리·에스프레소·골드)</option>
                <option value="modern" ${defaultStyle === 'modern' ? 'selected' : ''}>기본 · 모던 (네이비·아이스블루·골드)</option>
              </select>
            </div>
            <div class="mk-field" style="margin-bottom:0">
              <label>분량 (장 수 · 참고 URL 분석 시 참고 구조에 자동 맞춤)</label>
              <select id="dpLength">
                <option value="10">짧게 (10장)</option>
                <option value="20" selected>보통 (20장)</option>
                <option value="30">길게 (30장)</option>
              </select>
            </div>
          </div>
          <div class="mk-field" style="margin-bottom:8px">
            <label>참고 디자인 URL (선택 · 공개 웹페이지 예: https://sono-partners.com/products/happy450-mili-new)</label>
            <div style="display:flex;gap:8px">
              <input id="dpRefDesignUrl" type="url" placeholder="따라 만들고 싶은 상세페이지 주소를 넣고 [디자인 분석]을 누르세요">
              <button class="btn primary" type="button" id="dpAnalyzeDesignBtn">URL 분석</button>
            </div>
          </div>
          <div id="dpRefImgZone" style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px;padding:10px 12px;border:1.5px dashed #c8bdf0;border-radius:10px;background:#fff">
            <div style="font-size:12.5px;color:#4a4366">
              <b>Behance · Pinterest · 스마트스토어처럼 접근 차단(403)되는 사이트는?</b><br>
              <span style="color:#6d6685">시안 화면을 캡처해서 <b>Ctrl+V 붙여넣기</b>하거나 이미지 파일을 올리면 Vision AI가 색감·구조를 그대로 분석합니다.</span>
            </div>
            <div style="display:flex;align-items:center;gap:8px">
              <input id="dpRefDesignFile" type="file" accept="image/png,image/jpeg,image/webp" style="display:none">
              <button class="btn sm" type="button" id="dpRefDesignFileBtn">캡처 이미지 업로드</button>
            </div>
          </div>
          <div id="dpDesignPreviewBox" style="margin-top:10px"></div>
        </div>

        <div class="mk-field">
          <label>2. 내 상품 판매 페이지 URL (선택 · 상품명·특징·가격 정보만 추출)</label>
          <div style="display:flex;gap:8px">
            <input id="dpUrl" type="url" placeholder="https://..." value="${esc(hwMarketing.lastImport?.normalizedUrl || '')}">
            <button class="btn" type="button" id="dpImportBtn">상품 불러오기</button>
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
        <div style="display:flex;flex-wrap:wrap;gap:16px;padding:12px 14px;border-radius:12px;background:#f7f5fc;border:1px solid #e4dff2;font-size:13px">
          <label style="display:flex;align-items:center;gap:8px;cursor:pointer;font-weight:700;color:#2b2540">
            <input type="checkbox" id="dpAutoAiPlan" checked>
            <span>만들기와 동시에 AI 카피·기획안 자동 작성 (빠나나AI 스타일)</span>
          </label>
          <label style="display:flex;align-items:center;gap:8px;cursor:pointer;color:#5a556a">
            <input type="checkbox" id="dpUseSourceImgs">
            <span>원본 사이트 사진 자동 삽입 (글자 있는 배너는 비추천)</span>
          </label>
        </div>
      </div>
      <div class="mk-dialog-foot">
        <span style="font-size:12px;color:#625f70">AI 카피 자동 작성 후 편집기에서 [AI 사진 일괄 생성]을 누르면 글자 없는 화보 사진까지 채워집니다.</span>
        <div class="flex" style="gap:8px">
          <button class="btn ghost" data-mk-close>취소</button>
          <button class="mk-cta-yellow" id="dpCreateBtn">이 기획으로 만들기</button>
        </div>
      </div>`;

    hwMarketing.openModal(html, {
      onMount: (el) => {
        const renderDesignProfileResult = (dp, sourceLabel) => {
          const box = el.querySelector('#dpDesignPreviewBox');
          analyzedDesign = dp;
          if (analyzedDesign?.baseStyle) {
            el.querySelector('#dpStyle').value = analyzedDesign.baseStyle;
          }
          const pal = analyzedDesign?.palette || {};
          const swatches = [['배경', pal.bg], ['교차', pal.bg2], ['다크', pal.invBg], ['강조', pal.acc], ['딥', pal.deepBg]]
            .filter(([, c]) => c)
            .map(([lbl, c]) => `<span style="display:inline-flex;align-items:center;gap:5px;padding:3px 9px;border-radius:999px;background:#fff;border:1px solid #e2deec;font-size:11.5px"><i style="width:12px;height:12px;border-radius:50%;background:${esc(c)};border:1px solid rgba(0,0,0,.15);display:inline-block"></i>${lbl} <code>${esc(c)}</code></span>`).join('');
          const bp = (analyzedDesign?.sectionBlueprint || []).map(b => b.toUpperCase()).join(' → ');
          box.innerHTML = `
            <div class="mk-notice" style="background:#fff;border-color:#cbbdf5">
              <div style="font-weight:800;color:#2b224a;margin-bottom:6px">✓ ${esc(sourceLabel)} 디자인 DNA 추출 완료: ${esc(analyzedDesign.summary || '')}</div>
              <div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:8px">${swatches}</div>
              <div style="font-size:11.5px;color:#5a556a"><b>감지된 섹션 구조 (${(analyzedDesign.sectionBlueprint || []).length}장):</b> ${esc(bp)}</div>
            </div>`;
        };

        const compressImageToDataUrl = (file) => new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onerror = () => reject(new Error('이미지 파일을 읽지 못했습니다.'));
          reader.onload = () => {
            const img = new Image();
            img.onerror = () => resolve(reader.result);
            img.onload = () => {
              const maxSide = 1600;
              let w = img.width, h = img.height;
              if (w > maxSide || h > maxSide) {
                const ratio = Math.min(maxSide / w, maxSide / h);
                w = Math.round(w * ratio);
                h = Math.round(h * ratio);
              }
              const canvas = document.createElement('canvas');
              canvas.width = w; canvas.height = h;
              canvas.getContext('2d').drawImage(img, 0, 0, w, h);
              resolve(canvas.toDataURL('image/jpeg', 0.86));
            };
            img.src = reader.result;
          };
          reader.readAsDataURL(file);
        });

        const analyzeDesignImageFile = async (file) => {
          const box = el.querySelector('#dpDesignPreviewBox');
          const btn = el.querySelector('#dpRefDesignFileBtn');
          if (!file) return;
          btn.disabled = true;
          btn.textContent = 'Vision AI 분석 중...';
          box.innerHTML = `<div class="mk-notice">참고 디자인 이미지를 Vision AI로 분석하고 있습니다...</div>`;
          try {
            const dataUrl = await compressImageToDataUrl(file);
            const r = await hwMarketing.api('/analyze-design', {
              method: 'POST',
              body: { imageDataUrl: dataUrl, url: el.querySelector('#dpRefDesignUrl').value.trim() }
            });
            renderDesignProfileResult(r.designProfile, '캡처 이미지(Vision AI)');
            toast('참고 이미지에서 디자인 DNA를 추출했습니다!');
          } catch (err) {
            analyzedDesign = null;
            box.innerHTML = `<div class="mk-notice err">이미지 디자인 분석 실패: ${esc(err.message)}</div>`;
          } finally {
            btn.disabled = false;
            btn.textContent = '캡처 이미지 업로드';
          }
        };

        el.querySelector('#dpRefDesignFileBtn')?.addEventListener('click', () => {
          el.querySelector('#dpRefDesignFile')?.click();
        });
        el.querySelector('#dpRefDesignFile')?.addEventListener('change', (e) => {
          const file = e.target.files?.[0];
          if (file) analyzeDesignImageFile(file);
        });
        el.addEventListener('paste', (e) => {
          const items = Array.from(e.clipboardData?.items || []);
          const imgItem = items.find(it => it.type && it.type.startsWith('image/'));
          if (imgItem) {
            const file = imgItem.getAsFile();
            if (file) {
              e.preventDefault();
              analyzeDesignImageFile(file);
            }
          }
        });

        el.querySelector('#dpAnalyzeDesignBtn')?.addEventListener('click', async () => {
          const btn = el.querySelector('#dpAnalyzeDesignBtn');
          const refUrl = el.querySelector('#dpRefDesignUrl').value.trim();
          const box = el.querySelector('#dpDesignPreviewBox');
          if (!refUrl) { toast('참고 디자인 URL을 입력해 주세요.'); return; }
          btn.disabled = true;
          btn.textContent = '분석 중...';
          try {
            const r = await hwMarketing.api('/analyze-design', {
              method: 'POST',
              body: { url: refUrl }
            });
            renderDesignProfileResult(r.designProfile, '참고 URL');
            toast('참고 URL의 디자인과 섹션 구조를 분석했습니다!');
          } catch (err) {
            analyzedDesign = null;
            const hint = /403|401|차단/.test(err.message)
              ? '<br><b>해결 방법:</b> Behance·Pinterest·스마트스토어 등은 서버 직접 접근을 차단합니다. 해당 페이지를 캡처해 위 점선 영역에서 <b>Ctrl+V 붙여넣기</b> 또는 <b>[캡처 이미지 업로드]</b>를 사용해 주세요!'
              : '';
            box.innerHTML = `<div class="mk-notice err">디자인 분석 실패: ${esc(err.message)}${hint}</div>`;
          } finally {
            btn.disabled = false;
            btn.textContent = 'URL 분석';
          }
        });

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
          const btn = el.querySelector('#dpCreateBtn');
          const style = el.querySelector('#dpStyle').value;
          const lengthCount = Number(el.querySelector('#dpLength').value) || 10;
          const features = el.querySelector('#dpFeatures').value.split(/\r?\n/).map(s => s.trim()).filter(Boolean);
          const components = el.querySelector('#dpComponents').value.split(',').map(s => s.trim()).filter(Boolean);
          const autoAiPlan = Boolean(el.querySelector('#dpAutoAiPlan')?.checked);
          const useSourceImgs = Boolean(el.querySelector('#dpUseSourceImgs')?.checked);
          btn.disabled = true;
          btn.textContent = autoAiPlan ? 'AI 기획안 생성 중...' : '프로젝트 생성 중...';
          try {
            const created = await hwMarketing.api('/projects', {
              method: 'POST',
              body: {
                kind: 'detail',
                title: name,
                selectedRecipeId: sample?.id || null,
                style: analyzedDesign?.baseStyle || style,
                settings: {
                  lengthCount: analyzedDesign?.sectionBlueprint?.length || lengthCount,
                  accentColor: analyzedDesign?.palette?.acc || sample?.accentColor,
                  designProfile: analyzedDesign || null,
                  useReferenceDesign: Boolean(analyzedDesign),
                  referenceDesignUrl: analyzedDesign?.sourceUrl || null
                },
                productFields: {
                  productName: name,
                  description: features[0] || '',
                  features,
                  components,
                  price: el.querySelector('#dpPrice').value.trim(),
                  ctaText: el.querySelector('#dpCtaText').value.trim() || '지금 상담 신청하기',
                  ctaUrl: el.querySelector('#dpUrl').value.trim(),
                  customTopics: el.querySelector('#dpCustom').value.trim(),
                  images: useSourceImgs ? (hwMarketing.lastImport?.imageCandidates || []).slice(0, 4).map(i => i.url) : []
                }
              }
            });
            if (autoAiPlan) {
              try {
                await hwMarketing.api(`/projects/${encodeURIComponent(created.project.projectId)}/jobs`, {
                  method: 'POST',
                  body: { action: 'plan' }
                });
                toast('AI 카피·기획안을 자동 생성했습니다!');
              } catch (aiErr) {
                toast('초안 생성 완료 (AI 기획 생략: ' + aiErr.message + ')');
              }
            }
            await this.ensureLoaded(true);
            this.openEditor(created.project.projectId);
          } catch (err) {
            btn.disabled = false;
            btn.textContent = '이 기획으로 만들기';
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
      const wsEnc = encodeURIComponent(hwMarketing.wsId());
      const pidEnc = encodeURIComponent(project.projectId);

      const getPreviewSrc = () => `/api/workspaces/${wsEnc}/marketing/projects/${pidEnc}/preview-html?editor=1&v=${project.headVersion}&t=${Date.now()}`;

      const reloadIframe = (el) => {
        const frame = el.querySelector('#dpPreviewFrame');
        if (frame) frame.src = getPreviewSrc();
        const countEl = el.querySelector('#dpImgCounter');
        if (countEl) {
          const ready = (project.nodes || []).filter(n => n.payload?.imageUrl).length;
          countEl.textContent = `사진 ${ready}/${(project.nodes || []).length} · ${project.style === 'modern' ? '모던' : '에디토리얼'} · v${project.headVersion}`;
        }
      };

      const saveQuiet = async () => {
        const saved = await hwMarketing.api(`/projects/${pidEnc}`, {
          method: 'PATCH',
          body: { expectedVersion: project.headVersion, style: project.style, settings: project.settings, nodes: project.nodes }
        });
        Object.assign(project, saved.project);
      };

      const renderRight = (el) => {
        const nodes = project.nodes || [];
        const esc = hwMarketing.esc;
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
                <button class="btn primary" style="padding:4px 10px;font-size:12px" data-gen-sec="${esc(n.nodeId)}">AI 사진 생성</button>
              </div>
            </div>
            <div class="mk-form-grid" style="margin-bottom:8px">
              <div class="mk-field" style="margin-bottom:0">
                <label>라벨 (영문 Eyebrow)</label>
                <input data-edit="${i}:label" value="${esc(p.label || '')}">
              </div>
              <div class="mk-field" style="margin-bottom:0">
                <label>핵심 수치 (Metric, 선택)</label>
                <input data-edit="${i}:metric" placeholder="예: 120겹 / 100% / 8종" value="${esc(p.metric || '')}">
              </div>
            </div>
            <div class="mk-form-grid" style="margin-bottom:8px">
              <div class="mk-field" style="margin-bottom:0">
                <label>도입 제목 (1줄 · Light 300)</label>
                <input data-edit="${i}:title" value="${esc(p.title || '')}">
              </div>
              <div class="mk-field" style="margin-bottom:0">
                <label>강조 제목 (2줄 · Black 900)</label>
                <input data-edit="${i}:emphasis" value="${esc(p.emphasis || '')}">
              </div>
            </div>
            <div class="mk-field" style="margin-bottom:8px">
              <label>본문 설명</label>
              <textarea data-edit="${i}:body" style="min-height:52px">${esc(p.body || '')}</textarea>
            </div>
            <div class="mk-form-grid" style="margin-bottom:0">
              <div class="mk-field" style="margin-bottom:0">
                <label>칩 (짧은 단어, 쉼표 구분)</label>
                <input data-edit-chips="${i}" placeholder="예: 120겹, 필링 9종" value="${esc(chipStr)}">
              </div>
              <div class="mk-field" style="margin-bottom:0">
                <label>이미지 URL (직접 교체)</label>
                <input data-edit="${i}:imageUrl" placeholder="비워두고 [AI 사진 생성]" value="${esc(p.imageUrl || '')}">
              </div>
            </div>
          </div>`;
        }).join('');

        el.querySelectorAll('[data-edit]').forEach(inp => {
          inp.addEventListener('input', () => {
            const [idx, key] = inp.dataset.edit.split(':');
            const node = project.nodes[Number(idx)];
            if (node) node.payload[key] = inp.value;
          });
        });
        el.querySelectorAll('[data-edit-chips]').forEach(inp => {
          inp.addEventListener('input', () => {
            const idx = Number(inp.dataset.editChips);
            const node = project.nodes[idx];
            if (node) node.payload.chips = inp.value.split(',').map(s => s.trim()).filter(Boolean);
          });
        });
        el.querySelectorAll('[data-clear-img]').forEach(btn => {
          btn.addEventListener('click', async () => {
            const idx = Number(btn.dataset.clearImg);
            if (project.nodes[idx]) {
              project.nodes[idx].payload.imageUrl = '';
              await saveQuiet();
              renderRight(el);
              reloadIframe(el);
            }
          });
        });
        el.querySelectorAll('[data-move]').forEach(btn => {
          btn.addEventListener('click', async () => {
            const [idxStr, dirStr] = btn.dataset.move.split(':');
            const idx = Number(idxStr), next = idx + Number(dirStr);
            if (next < 1 || next >= project.nodes.length - 1) return;
            const tmp = project.nodes[idx];
            project.nodes[idx] = project.nodes[next];
            project.nodes[next] = tmp;
            activeIdx = next;
            await saveQuiet();
            renderRight(el);
            reloadIframe(el);
          });
        });
        el.querySelectorAll('[data-gen-sec]').forEach(btn => {
          btn.addEventListener('click', async () => {
            const nodeId = btn.dataset.genSec;
            const imgProvider = el.querySelector('#dpImgProvider')?.value || 'Google';
            btn.disabled = true;
            btn.textContent = '생성 중...';
            try {
              const r = await hwMarketing.api(`/projects/${pidEnc}/jobs`, {
                method: 'POST',
                body: { action: 'section', targetIds: [nodeId], provider: imgProvider }
              });
              Object.assign(project, r.project);
              renderRight(el);
              reloadIframe(el);
              toast(`AI 화보 사진을 생성했습니다 (${r.job?.model || imgProvider}).`);
            } catch (err) {
              toast(err.message);
              btn.disabled = false;
              btn.textContent = 'AI 사진 생성';
            }
          });
        });
      };

      const html = `
        <div class="mk-dialog-head">
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
            <strong>${hwMarketing.esc(project.title)}</strong>
            <select id="dpStyleSwitch" style="border:1px solid #d5d0e3;border-radius:8px;padding:4px 8px;font-size:12px;font-weight:700">
              ${project.settings?.designProfile ? `<option value="reference" ${project.settings?.useReferenceDesign !== false ? 'selected' : ''}>★ 참고 URL 디자인 적용</option>` : ''}
              <option value="editorial" ${(!project.settings?.designProfile || project.settings?.useReferenceDesign === false) && project.style !== 'modern' ? 'selected' : ''}>기본 · 에디토리얼 (아이보리·에스프레소·골드)</option>
              <option value="modern" ${(!project.settings?.designProfile || project.settings?.useReferenceDesign === false) && project.style === 'modern' ? 'selected' : ''}>기본 · 모던 (네이비·아이스블루·골드)</option>
            </select>
            <select id="dpImgProvider" style="border:1px solid #d5d0e3;border-radius:8px;padding:4px 8px;font-size:12px;font-weight:700">
              <option value="Google" selected>사진: Google Nano Banana 3</option>
              <option value="OpenAI">사진: OpenAI GPT-Image</option>
            </select>
          </div>
          <div class="flex" style="gap:6px;flex-wrap:wrap">
            <button class="btn ghost" id="dpAiPlanBtn">AI 카피 다시 쓰기</button>
            <button class="btn primary" id="dpGenAllImgsBtn" style="background:#2b2119;border-color:#2b2119">AI 사진 일괄 생성</button>
            <button class="btn ghost" id="dpSaveBtn">변경 반영·저장</button>
            <button class="btn ghost" id="dpFullViewBtn">새 탭 미리보기</button>
            <button class="btn ghost" id="dpHtmlBtn">HTML</button>
            <button class="btn primary" id="dpZipBtn">ZIP</button>
            <button class="icon-btn" data-mk-close>✕</button>
          </div>
        </div>
        <div class="mk-split">
          <div class="mk-split-left" style="padding:14px;display:flex;flex-direction:column;gap:8px">
            <iframe id="dpPreviewFrame" src="${getPreviewSrc()}" style="flex:1;width:100%;border:0;border-radius:12px;background:#f6efe4"></iframe>
            <div class="mk-dp-footbar" style="border-radius:10px">
              <span id="dpImgCounter">사진 ${(project.nodes || []).filter(n => n.payload?.imageUrl).length}/${(project.nodes || []).length} · ${project.style === 'modern' ? '모던' : '에디토리얼'} · v${project.headVersion}</span>
              <span>실제 860px 디자인 · 번호 클릭 시 우측 이동</span>
            </div>
          </div>
          <div class="mk-split-right" id="dpEditRight"></div>
        </div>`;

      const onMsg = (ev) => {
        if (ev.data?.type === 'hw-detail-select' && typeof ev.data.idx === 'number') {
          activeIdx = ev.data.idx;
          const modal = hwMarketing.modalEl;
          if (!modal) return;
          modal.querySelectorAll('#dpEditRight [data-card]').forEach(c => c.classList.toggle('active', Number(c.dataset.card) === activeIdx));
          modal.querySelector(`#dpEditRight [data-card="${activeIdx}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      };
      window.addEventListener('message', onMsg);

      hwMarketing.openModal(html, {
        onMount: (el) => {
          renderRight(el);
          el.querySelectorAll('[data-mk-close]').forEach(b => b.addEventListener('click', () => window.removeEventListener('message', onMsg)));

          el.querySelector('#dpStyleSwitch')?.addEventListener('change', async (e) => {
            const v = e.target.value;
            if (v === 'reference') {
              project.settings.useReferenceDesign = true;
              project.style = project.settings?.designProfile?.baseStyle || 'editorial';
            } else {
              project.settings.useReferenceDesign = false;
              project.style = v;
            }
            try {
              await saveQuiet();
              await this.ensureLoaded(true);
              reloadIframe(el);
              toast(`${v === 'reference' ? '참고 URL 디자인' : (v === 'modern' ? '기본 모던' : '기본 에디토리얼')}으로 전환했습니다.`);
            } catch (err) { toast(err.message); }
          });

          el.querySelector('#dpGenAllImgsBtn')?.addEventListener('click', async () => {
            const btn = el.querySelector('#dpGenAllImgsBtn');
            const imgProvider = el.querySelector('#dpImgProvider')?.value || 'Google';
            const targets = (project.nodes || []).filter(n => !n.payload?.imageUrl && ['hero', 'story', 'point', 'detail', 'scene', 'cta'].includes(n.type)).slice(0, 6);
            if (!targets.length) { toast('생성할 빈 사진 섹션이 없습니다.'); return; }
            btn.disabled = true;
            let okCount = 0;
            for (let i = 0; i < targets.length; i++) {
              btn.textContent = `AI 사진 생성 (${i + 1}/${targets.length})`;
              try {
                const r = await hwMarketing.api(`/projects/${pidEnc}/jobs`, {
                  method: 'POST',
                  body: { action: 'section', targetIds: [targets[i].nodeId], provider: imgProvider }
                });
                Object.assign(project, r.project);
                okCount++;
                renderRight(el);
                reloadIframe(el);
              } catch (err) {
                toast(`사진 생성 오류: ${err.message}`);
                break;
              }
            }
            btn.disabled = false;
            btn.textContent = 'AI 사진 일괄 생성';
            if (okCount) toast(`${okCount}장의 AI 화보 사진을 생성했습니다.`);
          });

          el.querySelector('#dpFullViewBtn')?.addEventListener('click', async () => {
            try {
              await saveQuiet();
              window.open(`/api/workspaces/${wsEnc}/marketing/projects/${pidEnc}/preview-html?v=${project.headVersion}`, '_blank', 'noopener');
            } catch (err) { toast(err.message); }
          });

          el.querySelector('#dpSaveBtn')?.addEventListener('click', async () => {
            try {
              await saveQuiet();
              await this.ensureLoaded(true);
              reloadIframe(el);
              toast('저장하고 미리보기에 반영했습니다 (유료 API 호출 없음).');
            } catch (err) { toast(err.message); }
          });

          el.querySelector('#dpAiPlanBtn')?.addEventListener('click', async () => {
            const btn = el.querySelector('#dpAiPlanBtn');
            btn.disabled = true; btn.textContent = 'AI 기획 중...';
            try {
              const r = await hwMarketing.api(`/projects/${pidEnc}/jobs`, {
                method: 'POST',
                body: { action: 'plan' }
              });
              Object.assign(project, r.project);
              await this.ensureLoaded(true);
              renderRight(el);
              reloadIframe(el);
              toast('AI 카피·기획안을 새로 생성했습니다.');
            } catch (err) { toast(err.message); }
            finally { btn.disabled = false; btn.textContent = 'AI 카피 다시 쓰기'; }
          });

          el.querySelector('#dpHtmlBtn')?.addEventListener('click', async () => {
            try {
              await saveQuiet();
              const r = await hwMarketing.api(`/projects/${pidEnc}/export`, {
                method: 'POST',
                body: { variant: 'html' }
              });
              hwMarketing.triggerDownload(r.downloadUrl, r.export.fileName);
              toast('애니메이션 HTML을 내려받았습니다.');
            } catch (err) { toast(err.message); }
          });

          el.querySelector('#dpZipBtn')?.addEventListener('click', async () => {
            try {
              await saveQuiet();
              const r = await hwMarketing.api(`/projects/${pidEnc}/export`, {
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
