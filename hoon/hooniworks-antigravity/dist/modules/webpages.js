/* HooniWorks Module: Ongoing Webpage Management (Local + Convex Sync) */

const WEBPAGES_KEY = 'hooniworks-webpages-v1';
const WEBPAGES_BASE_URL_KEY = 'hooniworks-webpages-base-url';
const DEFAULT_BASE_URL = 'https://hoony-works.vercel.app';
const WEBPAGE_STATUSES = ['운영 중', '제작 중', '점검·비공개', '보관됨'];
const WEBPAGE_CATEGORIES = ['랜딩페이지', '브랜드·소개', '이벤트·프로모션', '포트폴리오', '문서·가이드', '기타'];
const WEBPAGE_HOSTS = ['Vercel', '자체 도메인', '노션', '아임웹·카페24', '기타'];

let webpageFilterStatus = 'all';
let webpageFilterWorkspace = 'all';
let webpageSearchQuery = '';
let webpagesInitialSynced = false;
let webpagesSyncInFlight = false;

function getBaseUrl() {
  try {
    const saved = localStorage.getItem(WEBPAGES_BASE_URL_KEY);
    const raw = (saved || DEFAULT_BASE_URL).trim().replace(/\/+$/, '');
    return sanitizeWebpageUrl(raw) || DEFAULT_BASE_URL;
  } catch {
    return DEFAULT_BASE_URL;
  }
}

function setBaseUrl(rawUrl) {
  const clean = sanitizeWebpageUrl(String(rawUrl || '').trim().replace(/\/+$/, ''));
  if (clean) {
    const normalized = clean.replace(/\/+$/, '');
    try { localStorage.setItem(WEBPAGES_BASE_URL_KEY, normalized); } catch {}
    return normalized;
  }
  return getBaseUrl();
}

function extractPathParts(fullUrl, fallbackBase = getBaseUrl()) {
  if (!fullUrl) return { slug: '', baseUrl: fallbackBase };
  try {
    const parsed = new URL(fullUrl);
    const origin = parsed.origin;
    const path = parsed.pathname.replace(/^\/+/, '');
    return {
      slug: path + (parsed.search || '') + (parsed.hash || ''),
      baseUrl: origin || fallbackBase,
    };
  } catch {
    return { slug: '', baseUrl: fallbackBase };
  }
}

function buildUrlFromSlug(rawSlug, rawBaseUrl) {
  const slug = String(rawSlug || '').trim();
  if (!slug) return null;
  // If user pasted a full URL, sanitize directly
  if (/^https?:\/\//i.test(slug)) {
    return sanitizeWebpageUrl(slug);
  }
  const cleanSlug = slug.replace(/^\/+/, '').replace(/\s+/g, '-');
  const cleanBase = sanitizeWebpageUrl(String(rawBaseUrl || getBaseUrl()).trim().replace(/\/+$/, ''));
  if (!cleanSlug || !cleanBase) {
    return null;
  }
  return sanitizeWebpageUrl(`${cleanBase.replace(/\/+$/, '')}/${cleanSlug}`);
}

function sanitizeWebpageUrl(raw) {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return '';
  const withProto = /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(withProto);
    if (!['http:', 'https:'].includes(parsed.protocol)) return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

function normalizeWebpage(p) {
  const now = new Date().toISOString();
  return {
    pageId: String(p.pageId || p.id || `wp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`),
    workspaceId: String(p.workspaceId || ''),
    title: String(p.title || '제목 없는 웹페이지').trim(),
    url: String(p.url || '').trim(),
    category: WEBPAGE_CATEGORIES.includes(p.category) ? p.category : (p.category || '랜딩페이지'),
    status: WEBPAGE_STATUSES.includes(p.status) ? p.status : '제작 중',
    host: String(p.host || 'Vercel').trim(),
    memo: String(p.memo || '').trim(),
    tags: Array.isArray(p.tags)
      ? p.tags.map(t => String(t).trim()).filter(Boolean)
      : String(p.tags || '').split(',').map(t => t.trim()).filter(Boolean),
    pinned: Boolean(p.pinned),
    createdAt: p.createdAt || now,
    updatedAt: p.updatedAt || now,
  };
}

const hwWebpages = {
  load() {
    try {
      const raw = localStorage.getItem(WEBPAGES_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed.map(normalizeWebpage) : [];
    } catch {
      return [];
    }
  },

  save(list) {
    try {
      localStorage.setItem(WEBPAGES_KEY, JSON.stringify(list));
      return true;
    } catch {
      toast('저장 공간이 부족해 웹페이지 목록을 저장하지 못했습니다.');
      return false;
    }
  },

  getAll() {
    return this.load().sort((a, b) => {
      if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
      return String(b.updatedAt || '').localeCompare(String(a.updatedAt || ''));
    });
  },

  upsert(item) {
    const list = this.load();
    const normalized = normalizeWebpage({ ...item, updatedAt: new Date().toISOString() });
    const idx = list.findIndex(x => x.pageId === normalized.pageId);
    if (idx >= 0) {
      normalized.createdAt = list[idx].createdAt || normalized.createdAt;
      list[idx] = normalized;
    } else {
      list.unshift(normalized);
    }
    if (!this.save(list)) return null;
    this.syncOneToCloud(normalized);
    return normalized;
  },

  remove(pageId) {
    const list = this.load();
    const next = list.filter(x => x.pageId !== pageId);
    if (!this.save(next)) return false;
    this.deleteOneFromCloud(pageId);
    return true;
  },

  async syncOneToCloud(page) {
    if (typeof hwConvex !== 'object' || !hwConvex.isConfigured()) return;
    try {
      await hwConvex.call('mutation', 'webpages:upsertWebpage', page);
    } catch (err) {
      console.warn('Convex webpage upsert error:', err);
    }
  },

  async deleteOneFromCloud(pageId) {
    if (typeof hwConvex !== 'object' || !hwConvex.isConfigured()) return;
    try {
      await hwConvex.call('mutation', 'webpages:deleteWebpage', { pageId });
    } catch (err) {
      console.warn('Convex webpage delete error:', err);
    }
  },

  async pullFromCloud() {
    if (typeof hwConvex !== 'object' || !hwConvex.isConfigured()) {
      toast('Convex 클라우드가 설정되어 있지 않습니다.');
      return;
    }
    if (webpagesSyncInFlight) return this.load().length;
    webpagesSyncInFlight = true;
    try {
      const remote = await hwConvex.call('query', 'webpages:listWebpages', { limit: 300 });
      if (!Array.isArray(remote)) return 0;
      const local = this.load();
      const mergedMap = new Map(local.map(p => [p.pageId, p]));
      for (const r of remote) {
        const norm = normalizeWebpage(r);
        const existing = mergedMap.get(norm.pageId);
        if (!existing || String(norm.updatedAt) >= String(existing.updatedAt)) {
          mergedMap.set(norm.pageId, norm);
        }
      }
      this.save(Array.from(mergedMap.values()));
      return mergedMap.size;
    } finally {
      webpagesSyncInFlight = false;
    }
  },

  ensureInitialSync() {
    if (webpagesInitialSynced || webpagesSyncInFlight) return;
    if (typeof hwConvex !== 'object' || !hwConvex.isConfigured()) return;
    webpagesInitialSynced = true;
    this.pullFromCloud()
      .then(() => {
        if (typeof render === 'function' && ['webpages', 'files'].includes(route)) {
          render();
        }
      })
      .catch(err => {
        webpagesInitialSynced = false;
        console.warn('Convex initial webpage sync error:', err);
      });
  },

  async pushAllToCloud() {
    if (typeof hwConvex !== 'object' || !hwConvex.isConfigured()) {
      toast('Convex 클라우드가 설정되어 있지 않습니다.');
      return;
    }
    const list = this.load();
    return await hwConvex.call('mutation', 'webpages:bulkSyncWebpages', { webpages: list });
  },
};

function webpageStatusBadgeClass(status) {
  if (status === '운영 중') return 'green';
  if (status === '제작 중') return 'yellow';
  if (status === '점검·비공개') return 'outline';
  return '';
}

function formatWebpageDate(iso) {
  if (!iso) return '-';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '-';
  return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`;
}

function workspaceLabelForPage(wsId) {
  if (!wsId) return { name: '공통 · 독립 페이지', color: '#7661dc' };
  const ws = works?.workspaces?.find(w => w.id === wsId);
  return ws ? { name: ws.brand?.name || wsId, color: ws.brand?.color || '#7661dc' } : { name: '연결 해제된 브랜드', color: '#9ca3af' };
}

function resolveOpenableWebpageUrl(rawUrl) {
  const safe = sanitizeWebpageUrl(rawUrl);
  if (!safe) return '#';
  try {
    const parsed = new URL(safe);
    if (
      typeof window !== 'undefined' &&
      window.location?.origin &&
      window.location.hostname !== 'hoony-works.vercel.app' &&
      parsed.hostname === 'hoony-works.vercel.app'
    ) {
      const pathname = parsed.pathname.endsWith('/')
        ? `${parsed.pathname}index.html`
        : parsed.pathname;
      return `${window.location.origin}${pathname}${parsed.search}${parsed.hash}`;
    }
    return safe;
  } catch {
    return safe;
  }
}

function renderWebpageCard(p) {
  const wsInfo = workspaceLabelForPage(p.workspaceId);
  const statusCls = webpageStatusBadgeClass(p.status);
  const safeUrl = sanitizeWebpageUrl(p.url) || '#';
  const openUrl = resolveOpenableWebpageUrl(p.url);
  const displayHost = (() => {
    try { return new URL(openUrl).host; } catch { return p.url; }
  })();

  return `<article class="panel webpage-card ${p.pinned ? 'is-pinned' : ''}" data-webpage-id="${esc(p.pageId)}">
    <div class="webpage-card-top">
      <div class="flex" style="gap:6px;flex-wrap:wrap">
        <span class="badge ${statusCls}">${esc(p.status)}</span>
        <span class="badge outline">${esc(p.category)}</span>
        ${p.host ? `<span class="sample-tag">${esc(p.host)}</span>` : ''}
      </div>
      <div class="flex" style="gap:4px">
        <button class="icon-btn webpage-pin-btn ${p.pinned ? 'active' : ''}" data-act="webpage-toggle-pin" data-webpage-id="${esc(p.pageId)}" title="${p.pinned ? '상단 고정 해제' : '상단 고정'}" aria-label="상단 고정">${p.pinned ? '★' : '☆'}</button>
        <button class="icon-btn" data-act="webpage-edit" data-webpage-id="${esc(p.pageId)}" title="수정" aria-label="웹페이지 수정">${icon('edit')}</button>
        <button class="icon-btn" data-act="webpage-delete" data-webpage-id="${esc(p.pageId)}" title="삭제" aria-label="웹페이지 삭제" style="color:#c53030">${icon('close')}</button>
      </div>
    </div>

    <div class="webpage-brand-pill">
      <span class="context-dot" style="background:${esc(wsInfo.color)}"></span>
      <span>${esc(wsInfo.name)}</span>
    </div>

    <h3 class="webpage-title">${esc(p.title)}</h3>
    <a class="webpage-url" href="${esc(openUrl)}" target="_blank" rel="noopener noreferrer" title="${esc(openUrl)}">
      ${icon('link')}<span>${esc(displayHost)}${esc(p.url.replace(/^https?:\/\/[^/]+/, '') || '')}</span>
    </a>

    ${p.memo ? `<p class="webpage-memo">${esc(p.memo)}</p>` : `<p class="webpage-memo muted">메모가 없습니다.</p>`}

    ${p.tags?.length ? `<div class="webpage-tags">${p.tags.map(t => `<span class="webpage-tag">#${esc(t)}</span>`).join('')}</div>` : ''}

    <div class="webpage-card-footer">
      <small>수정 ${formatWebpageDate(p.updatedAt)}</small>
      <div class="flex" style="gap:6px">
        <button class="btn sm" data-act="webpage-open-files" data-webpage-id="${esc(p.pageId)}" title="이 웹페이지의 파일 보기">${icon('folder')}파일 ${typeof hwFiles === 'object' ? hwFiles.countByWebpage(p.pageId) : 0}</button>
        <button class="btn sm" data-act="webpage-copy" data-webpage-id="${esc(p.pageId)}">${icon('copy')}복사</button>
        <a class="btn sm primary" href="${esc(openUrl)}" target="_blank" rel="noopener noreferrer">${icon('external')}열기</a>
      </div>
    </div>
  </article>`;
}

function webpagesPage() {
  hwWebpages.ensureInitialSync();
  if (typeof hwFiles === 'object' && typeof hwFiles.ensureInitialSync === 'function') {
    hwFiles.ensureInitialSync();
  }
  const all = hwWebpages.getAll();
  const liveCount = all.filter(p => p.status === '운영 중').length;
  const buildingCount = all.filter(p => p.status === '제작 중').length;
  const pinnedCount = all.filter(p => p.pinned).length;

  const q = webpageSearchQuery.trim().toLowerCase();
  const filtered = all.filter(p => {
    if (webpageFilterStatus !== 'all' && p.status !== webpageFilterStatus) return false;
    if (webpageFilterWorkspace === 'common' && p.workspaceId) return false;
    if (webpageFilterWorkspace !== 'all' && webpageFilterWorkspace !== 'common' && p.workspaceId !== webpageFilterWorkspace) return false;
    if (q) {
      const hay = [p.title, p.url, p.category, p.host, p.memo, ...(p.tags || [])].join(' ').toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const wsOptions = (works?.workspaces || [])
    .map(w => `<option value="${esc(w.id)}" ${webpageFilterWorkspace === w.id ? 'selected' : ''}>${esc(w.brand?.name || w.id)}</option>`)
    .join('');

  return `${pageHead(
    '웹페이지 관리',
    '상시로 제작·운영하는 랜딩, 브랜드, 이벤트 웹페이지를 한곳에서 정리하고 바로 열어보세요.',
    `<div class="flex" style="gap:8px;flex-wrap:wrap">
      <button class="btn" data-act="webpage-sync-cloud">${icon('refresh')}클라우드 동기화</button>
      <button class="btn primary" data-act="webpage-new">${icon('plus')}새 웹페이지 등록</button>
    </div>`,
    'WEBPAGE PORTFOLIO'
  )}
  ${statsHTML([
    [all.length, '전체 웹페이지', '등록된 랜딩·운영 페이지', 'link'],
    [liveCount, '운영 중', '현재 공개·배포 상태', 'check'],
    [buildingCount, '제작 중', '기획·개발 진행 중', 'clock'],
    [pinnedCount, '상단 고정', '자주 열어보는 페이지', 'spark']
  ])}
  <div class="filterbar webpage-toolbar">
    <div class="tabs no-margin">
      ${['all', ...WEBPAGE_STATUSES].map(st => {
        const label = st === 'all' ? '전체' : st;
        const cnt = st === 'all' ? all.length : all.filter(p => p.status === st).length;
        return `<button class="tab ${webpageFilterStatus === st ? 'active' : ''}" data-webpage-status="${esc(st)}">${esc(label)} <span class="badge">${cnt}</span></button>`;
      }).join('')}
    </div>
    <div class="webpage-controls">
      <select id="webpage-workspace-filter" aria-label="브랜드 필터">
        <option value="all" ${webpageFilterWorkspace === 'all' ? 'selected' : ''}>전체 브랜드</option>
        <option value="common" ${webpageFilterWorkspace === 'common' ? 'selected' : ''}>공통 · 독립 페이지</option>
        ${wsOptions}
      </select>
      <div class="search-box">${icon('search')}<input id="webpage-search" type="text" value="${esc(webpageSearchQuery)}" placeholder="페이지명, URL, 태그 검색" aria-label="웹페이지 검색"></div>
    </div>
  </div>
  ${filtered.length
    ? `<div class="webpage-grid">${filtered.map(renderWebpageCard).join('')}</div>`
    : `<section class="hw-empty panel">
        <span class="empty-orb">${icon('link')}</span>
        <span class="eyebrow">WEBPAGE DIRECTORY</span>
        <h2>${all.length ? '조건에 맞는 웹페이지가 없습니다.' : '등록된 웹페이지가 아직 없어요.'}</h2>
        <p>${all.length ? '검색어나 필터 조건을 변경해 보세요.' : '자주 만드는 랜딩페이지, 프로모션 페이지, 브랜드 사이트 URL과 작업 메모를 등록해 관리하세요.'}</p>
        ${all.length
          ? `<button class="btn" data-act="webpage-reset-filter">필터 초기화</button>`
          : `<button class="btn primary" data-act="webpage-new">${icon('plus')}첫 웹페이지 등록하기</button>`}
      </section>`}
  <div class="notice" style="margin-top:20px">
    ${icon('layers')}웹페이지 목록은 브라우저에 즉시 저장되며, Convex 클라우드 연결 시 자동으로 백업·동기화됩니다.
  </div>`;
}

function openWebpageModal(pageId = null) {
  const existing = pageId ? hwWebpages.load().find(p => p.pageId === pageId) : null;
  const savedBase = getBaseUrl();
  const { slug: initSlug, baseUrl: initBase } = existing
    ? extractPathParts(existing.url, savedBase)
    : { slug: '', baseUrl: savedBase };
  const previewUrl = initSlug ? `${initBase}/${initSlug.replace(/^\/+/, '')}` : `${initBase}/trip`;

  const wsOptions = (works?.workspaces || [])
    .map(w => `<option value="${esc(w.id)}" ${(existing?.workspaceId || '') === w.id ? 'selected' : ''}>${esc(w.brand?.name || w.id)}</option>`)
    .join('');

  openModal(
    existing ? '웹페이지 정보 수정' : '새 웹페이지 등록',
    `<div class="field">
      <label for="wp-title">페이지 이름 <span class="required">*</span></label>
      <input type="text" id="wp-title" maxlength="80" placeholder="예: 120pie 여름 신메뉴 랜딩페이지" value="${esc(existing?.title || '')}">
    </div>
    <div class="field">
      <label for="wp-slug">페이지 경로 <span class="required">*</span></label>
      <div class="subdomain-input-group">
        <input type="text" id="wp-base-url" class="slug-base-input" maxlength="160" value="${esc(initBase)}" aria-label="기본 사이트 주소" title="기본 사이트 주소 (변경 시 다음 등록에도 유지됩니다)">
        <span class="subdomain-dot">/</span>
        <input type="text" id="wp-slug" maxlength="200" placeholder="예: trip 또는 event/summer" value="${esc(initSlug)}" autocomplete="off">
      </div>
      <p class="hint" id="wp-url-preview">연결될 주소: <strong>${esc(previewUrl)}</strong></p>
    </div>
    <div class="brand-form-grid">
      <div class="field">
        <label for="wp-status">상태</label>
        <select id="wp-status">
          ${WEBPAGE_STATUSES.map(s => `<option value="${esc(s)}" ${(existing?.status || '운영 중') === s ? 'selected' : ''}>${esc(s)}</option>`).join('')}
        </select>
      </div>
      <div class="field">
        <label for="wp-category">페이지 유형</label>
        <select id="wp-category">
          ${WEBPAGE_CATEGORIES.map(c => `<option value="${esc(c)}" ${(existing?.category || '랜딩페이지') === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}
        </select>
      </div>
    </div>
    <div class="brand-form-grid">
      <div class="field">
        <label for="wp-workspace">연결 브랜드·상품</label>
        <select id="wp-workspace">
          <option value="">공통 · 독립 페이지</option>
          ${wsOptions}
        </select>
      </div>
      <div class="field">
        <label for="wp-host">호스팅 · 플랫폼</label>
        <select id="wp-host">
          ${WEBPAGE_HOSTS.map(h => `<option value="${esc(h)}" ${(existing?.host || 'Vercel') === h ? 'selected' : ''}>${esc(h)}</option>`).join('')}
        </select>
      </div>
    </div>
    <div class="field">
      <label for="wp-tags">태그 (쉼표로 구분)</label>
      <input type="text" id="wp-tags" maxlength="120" placeholder="예: 랜딩, 프로모션, 2026여름" value="${esc((existing?.tags || []).join(', '))}">
    </div>
    <div class="field">
      <label for="wp-memo">메모 · 작업 기록</label>
      <textarea id="wp-memo" maxlength="500" placeholder="담당자, 배포 브랜치, 수정 예정 사항 등을 적어두세요.">${esc(existing?.memo || '')}</textarea>
    </div>
    <label class="flex" style="gap:8px;align-items:center;cursor:pointer;margin-top:4px">
      <input type="checkbox" id="wp-pinned" ${existing?.pinned ? 'checked' : ''} style="width:auto">
      <span>목록 상단에 고정하기</span>
    </label>`,
    `<button class="btn" data-act="close-modal">취소</button>
     <button class="btn primary" data-act="webpage-save" data-webpage-id="${esc(existing?.pageId || '')}">${existing ? '변경사항 저장' : '웹페이지 등록'} ${icon('check')}</button>`
  );
}

window.addEventListener('click', async e => {
  const statusBtn = e.target.closest('[data-webpage-status]');
  if (statusBtn) {
    webpageFilterStatus = statusBtn.dataset.webpageStatus || 'all';
    render();
    return;
  }

  const el = e.target.closest('button[data-act], a[data-act]');
  if (!el) return;
  const a = el.dataset.act;
  if (!a || !a.startsWith('webpage-')) return;

  e.preventDefault();
  e.stopImmediatePropagation();

  if (a === 'webpage-new') {
    openWebpageModal();
  } else if (a === 'webpage-edit') {
    openWebpageModal(el.dataset.webpageId);
  } else if (a === 'webpage-save') {
    const title = $('#wp-title')?.value?.trim();
    const rawSlug = $('#wp-slug')?.value?.trim();
    const rawBase = $('#wp-base-url')?.value?.trim();
    if (!title) {
      toast('페이지 이름을 입력해 주세요.');
      $('#wp-title')?.focus();
      return;
    }
    const baseUrl = setBaseUrl(rawBase);
    const cleanUrl = buildUrlFromSlug(rawSlug, baseUrl);
    if (!cleanUrl) {
      toast('올바른 페이지 경로(예: trip)를 입력해 주세요.');
      $('#wp-slug')?.focus();
      return;
    }
    const saved = hwWebpages.upsert({
      pageId: el.dataset.webpageId || undefined,
      title,
      url: cleanUrl,
      status: $('#wp-status')?.value || '운영 중',
      category: $('#wp-category')?.value || '랜딩페이지',
      workspaceId: $('#wp-workspace')?.value || '',
      host: $('#wp-host')?.value || 'Vercel',
      tags: $('#wp-tags')?.value || '',
      memo: $('#wp-memo')?.value || '',
      pinned: Boolean($('#wp-pinned')?.checked),
    });
    if (saved) {
      closeModal();
      render();
      toast(el.dataset.webpageId ? `[${saved.title}] 정보를 수정했습니다.` : `[${saved.title}] 웹페이지를 등록했습니다.`);
    }
  } else if (a === 'webpage-delete') {
    const id = el.dataset.webpageId;
    const target = hwWebpages.load().find(p => p.pageId === id);
    if (!target) return;
    if (!confirm(`"${target.title}" 웹페이지를 목록에서 삭제하시겠습니까?`)) return;
    if (hwWebpages.remove(id)) {
      render();
      toast(`[${target.title}] 웹페이지를 삭제했습니다.`);
    }
  } else if (a === 'webpage-toggle-pin') {
    const id = el.dataset.webpageId;
    const target = hwWebpages.load().find(p => p.pageId === id);
    if (!target) return;
    hwWebpages.upsert({ ...target, pinned: !target.pinned });
    render();
    toast(target.pinned ? '상단 고정을 해제했습니다.' : '목록 상단에 고정했습니다.');
  } else if (a === 'webpage-copy') {
    const id = el.dataset.webpageId;
    const target = hwWebpages.load().find(p => p.pageId === id);
    if (!target) return;
    try {
      await navigator.clipboard.writeText(target.url);
      toast('URL을 클립보드에 복사했습니다.');
    } catch {
      toast(target.url);
    }
  } else if (a === 'webpage-reset-filter') {
    webpageFilterStatus = 'all';
    webpageFilterWorkspace = 'all';
    webpageSearchQuery = '';
    render();
  } else if (a === 'webpage-sync-cloud') {
    el.disabled = true;
    const oldText = el.textContent;
    el.textContent = '동기화 중…';
    try {
      await hwWebpages.pushAllToCloud();
      const total = await hwWebpages.pullFromCloud();
      render();
      toast(`Convex 클라우드와 웹페이지 ${total ?? hwWebpages.load().length}건을 동기화했습니다.`);
    } catch (err) {
      toast('클라우드 동기화 실패: ' + err.message);
    } finally {
      el.disabled = false;
      el.textContent = oldText;
    }
  }
}, true);

window.addEventListener('input', e => {
  if (e.target?.id === 'webpage-search') {
    webpageSearchQuery = e.target.value || '';
    const pos = e.target.selectionStart;
    render();
    const input = $('#webpage-search');
    if (input) {
      input.focus();
      try { input.setSelectionRange(pos, pos); } catch {}
    }
  } else if (e.target?.id === 'wp-slug' || e.target?.id === 'wp-base-url') {
    const slug = ($('#wp-slug')?.value || '').trim().replace(/^\/+/, '');
    const base = ($('#wp-base-url')?.value || getBaseUrl()).trim().replace(/\/+$/, '');
    const previewEl = $('#wp-url-preview');
    if (previewEl) {
      const built = slug ? (buildUrlFromSlug(slug, base) || `${base}/${slug}`) : `${base}/trip`;
      previewEl.innerHTML = `연결될 주소: <strong>${esc(built)}</strong>`;
    }
  }
});

window.addEventListener('change', e => {
  if (e.target?.id === 'webpage-workspace-filter') {
    webpageFilterWorkspace = e.target.value || 'all';
    render();
  }
});
