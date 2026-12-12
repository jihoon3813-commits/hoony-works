/* HooniWorks Module: Multi-Webpage File Vault (Photos, Videos, Documents, Archives) */

const FILES_KEY = 'hooniworks-files-v1';
const FILE_TYPES = ['사진', '영상', '문서', '디자인·기타'];

let fileFilterType = 'all';
let fileFilterWebpage = (() => {
  try {
    const qp = new URLSearchParams(window.location.search).get('webpageId');
    return qp ? qp.trim() : 'all';
  } catch {
    return 'all';
  }
})();
let fileSearchQuery = '';
let pendingUploadFile = null;
let filesInitialSynced = false;
let filesSyncInFlight = false;

function inferFileType(mimeType = '', fileName = '') {
  const m = String(mimeType).toLowerCase();
  const ext = String(fileName).split('.').pop().toLowerCase();
  if (m.startsWith('image/') || ['png', 'jpg', 'jpeg', 'webp', 'gif', 'svg', 'avif'].includes(ext)) return '사진';
  if (m.startsWith('video/') || ['mp4', 'mov', 'webm', 'avi', 'mkv'].includes(ext)) return '영상';
  if (
    m.includes('pdf') ||
    m.includes('word') ||
    m.includes('document') ||
    m.includes('sheet') ||
    m.includes('presentation') ||
    m.startsWith('text/') ||
    ['pdf', 'doc', 'docx', 'hwp', 'hwpx', 'txt', 'md', 'xls', 'xlsx', 'ppt', 'pptx', 'csv'].includes(ext)
  ) {
    return '문서';
  }
  return '디자인·기타';
}

function formatFileBytes(bytes) {
  const n = Number(bytes) || 0;
  if (n <= 0) return '-';
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  if (n < 1024 * 1024 * 1024) return `${(n / (1024 * 1024)).toFixed(1)} MB`;
  return `${(n / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

function fileExtensionBadge(fileName = '', fileType = '') {
  const ext = String(fileName).includes('.') ? String(fileName).split('.').pop().toUpperCase().slice(0, 5) : '';
  if (ext) return ext;
  if (fileType === '사진') return 'IMG';
  if (fileType === '영상') return 'VID';
  if (fileType === '문서') return 'DOC';
  return 'FILE';
}

function sanitizeFileUrl(raw) {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('data:image/')) return trimmed;
  const withProto = /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(withProto);
    if (!['http:', 'https:'].includes(parsed.protocol)) return '';
    return parsed.toString();
  } catch {
    return '';
  }
}

function normalizeFileRecord(f) {
  const now = new Date().toISOString();
  const fileName = String(f.fileName || f.title || 'untitled').trim();
  return {
    fileId: String(f.fileId || f.id || `file-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`),
    webpageId: String(f.webpageId || ''),
    workspaceId: String(f.workspaceId || ''),
    title: String(f.title || fileName).trim(),
    fileName,
    fileType: FILE_TYPES.includes(f.fileType) ? f.fileType : inferFileType(f.mimeType, fileName),
    mimeType: String(f.mimeType || ''),
    sizeBytes: Number(f.sizeBytes) || 0,
    url: String(f.url || '').trim(),
    storageId: f.storageId || undefined,
    memo: String(f.memo || '').trim(),
    tags: Array.isArray(f.tags)
      ? f.tags.map(t => String(t).trim()).filter(Boolean)
      : String(f.tags || '').split(',').map(t => t.trim()).filter(Boolean),
    pinned: Boolean(f.pinned),
    createdAt: f.createdAt || now,
    updatedAt: f.updatedAt || now,
  };
}

const hwFiles = {
  load() {
    try {
      const raw = localStorage.getItem(FILES_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed.map(normalizeFileRecord) : [];
    } catch {
      return [];
    }
  },

  save(list) {
    try {
      localStorage.setItem(FILES_KEY, JSON.stringify(list));
      return true;
    } catch {
      toast('브라우저 저장 공간이 부족합니다. 대용량 파일은 클라우드 동기화를 권장합니다.');
      return false;
    }
  },

  getAll() {
    return this.load().sort((a, b) => {
      if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
      return String(b.updatedAt || '').localeCompare(String(a.updatedAt || ''));
    });
  },

  countByWebpage(webpageId) {
    if (!webpageId) return 0;
    return this.load().filter(f => f.webpageId === webpageId).length;
  },

  async upsert(item) {
    const list = this.load();
    const normalized = normalizeFileRecord({ ...item, updatedAt: new Date().toISOString() });
    const idx = list.findIndex(x => x.fileId === normalized.fileId);
    if (idx >= 0) {
      normalized.createdAt = list[idx].createdAt || normalized.createdAt;
      list[idx] = normalized;
    } else {
      list.unshift(normalized);
    }

    if (typeof hwConvex === 'object' && hwConvex.isConfigured()) {
      await this.syncOneToCloud(normalized);
      await this.pullFromCloud(true);
      return this.load().find(x => x.fileId === normalized.fileId) || normalized;
    }

    if (!this.save(list)) return null;
    return normalized;
  },

  async remove(fileId) {
    if (typeof hwConvex === 'object' && hwConvex.isConfigured()) {
      await this.deleteOneFromCloud(fileId);
    }
    const list = this.load();
    const next = list.filter(x => x.fileId !== fileId);
    return this.save(next);
  },

  async uploadBinaryToConvex(file) {
    if (typeof hwConvex !== 'object' || !hwConvex.isConfigured()) {
      throw new Error('Convex 연결 설정이 되어 있지 않습니다.');
    }
    const uploadUrl = await hwConvex.call('mutation', 'files:generateUploadUrl', {});
    const res = await fetch(uploadUrl, {
      method: 'POST',
      headers: { 'Content-Type': file.type || 'application/octet-stream' },
      body: file,
    });
    if (!res.ok) throw new Error(`Convex 파일 업로드 실패 (${res.status})`);
    const json = await res.json();
    if (!json.storageId) throw new Error('Convex storageId를 받지 못했습니다.');
    return json.storageId;
  },

  async syncOneToCloud(item) {
    if (typeof hwConvex !== 'object' || !hwConvex.isConfigured()) return;
    const payload = { ...item };
    if (payload.storageId && String(payload.url || '').startsWith('data:')) {
      payload.url = '';
    }
    if (!payload.storageId) delete payload.storageId;
    await hwConvex.call('mutation', 'files:upsertFile', payload);
  },

  async deleteOneFromCloud(fileId) {
    if (typeof hwConvex !== 'object' || !hwConvex.isConfigured()) return;
    await hwConvex.call('mutation', 'files:deleteFile', { fileId });
  },

  async pullFromCloud(replaceLocal = false) {
    if (typeof hwConvex !== 'object' || !hwConvex.isConfigured()) {
      return 0;
    }
    if (filesSyncInFlight) return this.load().length;
    filesSyncInFlight = true;
    try {
      const remote = await hwConvex.call('query', 'files:listFiles', { limit: 300 });
      if (!Array.isArray(remote)) return 0;
      const remoteNormalized = remote.map(normalizeFileRecord);
      if (replaceLocal) {
        this.save(remoteNormalized);
        return remoteNormalized.length;
      }
      const local = this.load();
      const mergedMap = new Map(local.map(f => [f.fileId, f]));
      for (const norm of remoteNormalized) {
        const existing = mergedMap.get(norm.fileId);
        if (!existing || String(norm.updatedAt) >= String(existing.updatedAt)) {
          mergedMap.set(norm.fileId, norm);
        }
      }
      this.save(Array.from(mergedMap.values()));
      return mergedMap.size;
    } finally {
      filesSyncInFlight = false;
    }
  },

  ensureInitialSync() {
    if (filesInitialSynced || filesSyncInFlight) return;
    if (typeof hwConvex !== 'object' || !hwConvex.isConfigured()) return;
    filesInitialSynced = true;
    this.pullFromCloud(true)
      .then(() => {
        if (typeof render === 'function' && ['files', 'webpages'].includes(route)) {
          render();
        }
      })
      .catch(err => {
        filesInitialSynced = false;
        console.warn('Convex initial file sync error:', err);
      });
  },

  async pushAllToCloud() {
    if (typeof hwConvex !== 'object' || !hwConvex.isConfigured()) {
      toast('Convex 클라우드가 설정되어 있지 않습니다.');
      return;
    }
    const list = this.load().map(item => {
      const copy = { ...item };
      if (copy.storageId && String(copy.url || '').startsWith('data:')) {
        copy.url = '';
      }
      if (!copy.storageId) delete copy.storageId;
      return copy;
    });
    return await hwConvex.call('mutation', 'files:bulkSyncFiles', { files: list });
  },
};

function webpageInfoForFile(webpageId) {
  if (!webpageId) return { title: '공통 · 미지정', slug: '' };
  const pages = typeof hwWebpages === 'object' ? hwWebpages.load() : [];
  const found = pages.find(p => p.pageId === webpageId);
  if (!found) return { title: '연결 해제된 웹페이지', slug: '' };
  let path = '';
  try { path = new URL(found.url).pathname; } catch {}
  return { title: found.title, slug: path && path !== '/' ? path : '' };
}

function fileTypeBadgeClass(type) {
  if (type === '사진') return 'green';
  if (type === '영상') return 'yellow';
  if (type === '문서') return 'outline';
  return '';
}

function renderFilePreviewVisual(f) {
  const safeUrl = sanitizeFileUrl(f.url);
  if (f.fileType === '사진' && safeUrl) {
    return `<div class="file-preview-box is-image"><img src="${esc(safeUrl)}" alt="${esc(f.title)}" loading="lazy"></div>`;
  }
  const ext = fileExtensionBadge(f.fileName, f.fileType);
  const iconName = f.fileType === '영상' ? 'video' : f.fileType === '사진' ? 'image' : 'blog';
  return `<div class="file-preview-box is-doc">
    <div class="file-ext-pill">${esc(ext)}</div>
    ${icon(iconName)}
    <small>${esc(f.fileType)}${f.sizeBytes ? ` · ${formatFileBytes(f.sizeBytes)}` : ''}</small>
  </div>`;
}

function renderFileCard(f) {
  const wpInfo = webpageInfoForFile(f.webpageId);
  const safeUrl = sanitizeFileUrl(f.url);
  const dateStr = typeof formatWebpageDate === 'function' ? formatWebpageDate(f.updatedAt) : f.updatedAt?.slice(0, 10);

  return `<article class="panel file-card ${f.pinned ? 'is-pinned' : ''}" data-file-id="${esc(f.fileId)}">
    <div class="webpage-card-top">
      <div class="flex" style="gap:6px;flex-wrap:wrap">
        <span class="badge ${fileTypeBadgeClass(f.fileType)}">${esc(f.fileType)}</span>
        ${f.storageId ? `<span class="sample-tag">클라우드 보관</span>` : ''}
      </div>
      <div class="flex" style="gap:4px">
        <button class="icon-btn webpage-pin-btn ${f.pinned ? 'active' : ''}" data-act="file-toggle-pin" data-file-id="${esc(f.fileId)}" title="${f.pinned ? '상단 고정 해제' : '상단 고정'}" aria-label="상단 고정">${f.pinned ? '★' : '☆'}</button>
        <button class="icon-btn" data-act="file-edit" data-file-id="${esc(f.fileId)}" title="수정" aria-label="파일 정보 수정">${icon('edit')}</button>
        <button class="icon-btn" data-act="file-delete" data-file-id="${esc(f.fileId)}" title="삭제" aria-label="파일 삭제" style="color:#c53030">${icon('close')}</button>
      </div>
    </div>

    ${renderFilePreviewVisual(f)}

    <div class="webpage-brand-pill" title="${esc(wpInfo.title)}">
      ${icon('link')}
      <span>${esc(wpInfo.title)}${wpInfo.slug ? ` (${esc(wpInfo.slug)})` : ''}</span>
    </div>

    <h3 class="webpage-title">${esc(f.title)}</h3>
    <div class="file-filename" title="${esc(f.fileName)}">${esc(f.fileName)}${f.sizeBytes ? ` · ${formatFileBytes(f.sizeBytes)}` : ''}</div>

    ${f.memo ? `<p class="webpage-memo">${esc(f.memo)}</p>` : `<p class="webpage-memo muted">메모가 없습니다.</p>`}

    ${f.tags?.length ? `<div class="webpage-tags">${f.tags.map(t => `<span class="webpage-tag">#${esc(t)}</span>`).join('')}</div>` : ''}

    <div class="webpage-card-footer">
      <small>수정 ${esc(dateStr || '-')}</small>
      <div class="flex" style="gap:6px">
        ${safeUrl && !safeUrl.startsWith('data:') ? `<button class="btn sm" data-act="file-copy" data-file-id="${esc(f.fileId)}">${icon('copy')}링크 복사</button>` : ''}
        ${safeUrl ? `<a class="btn sm primary" href="${esc(safeUrl)}" target="_blank" rel="noopener noreferrer" ${safeUrl.startsWith('data:') ? `download="${esc(f.fileName)}"` : ''}>${icon('external')}열기</a>` : `<span class="sample-tag">링크 없음</span>`}
      </div>
    </div>
  </article>`;
}

function filesPage() {
  hwFiles.ensureInitialSync();
  if (typeof hwWebpages === 'object' && typeof hwWebpages.ensureInitialSync === 'function') {
    hwWebpages.ensureInitialSync();
  }
  const activeConvex = typeof hwConvex === 'object' ? hwConvex.getActiveDeployment() : null;
  const all = hwFiles.getAll();
  const photoCount = all.filter(f => f.fileType === '사진').length;
  const videoCount = all.filter(f => f.fileType === '영상').length;
  const docCount = all.filter(f => f.fileType === '문서' || f.fileType === '디자인·기타').length;

  const pages = typeof hwWebpages === 'object' ? hwWebpages.getAll() : [];
  const q = fileSearchQuery.trim().toLowerCase();

  const filtered = all.filter(f => {
    if (fileFilterType !== 'all' && f.fileType !== fileFilterType) return false;
    if (fileFilterWebpage === 'common' && f.webpageId) return false;
    if (fileFilterWebpage !== 'all' && fileFilterWebpage !== 'common' && f.webpageId !== fileFilterWebpage) return false;
    if (q) {
      const wpTitle = webpageInfoForFile(f.webpageId).title;
      const hay = [f.title, f.fileName, f.fileType, f.memo, wpTitle, ...(f.tags || [])].join(' ').toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const wpOptions = pages
    .map(p => `<option value="${esc(p.pageId)}" ${fileFilterWebpage === p.pageId ? 'selected' : ''}>${esc(p.title)}</option>`)
    .join('');

  return `${pageHead(
    '파일 관리',
    '사진, 영상, 문서 등 웹페이지마다 등록한 모든 파일을 한곳에서 보관하고 관리하세요.',
    `<div class="flex" style="gap:8px;flex-wrap:wrap">
      <button class="btn" data-act="file-sync-cloud">${icon('refresh')}클라우드 동기화</button>
      <button class="btn primary" data-act="file-new">${icon('plus')}새 파일 등록</button>
    </div>`,
    'WEBPAGE FILE VAULT'
  )}
  ${statsHTML([
    [all.length, '전체 파일', '문서함 총 등록 파일', 'folder'],
    [photoCount, '사진', '이미지 · 배너 · 썸네일', 'image'],
    [videoCount, '영상', '홍보 · 숏폼 · 가이드 영상', 'video'],
    [docCount, '문서 · 기타', 'PDF · 기획서 · 압축파일', 'blog']
  ])}
  <div class="filterbar webpage-toolbar">
    <div class="tabs no-margin">
      ${['all', ...FILE_TYPES].map(tp => {
        const label = tp === 'all' ? '전체' : tp;
        const cnt = tp === 'all' ? all.length : all.filter(f => f.fileType === tp).length;
        return `<button class="tab ${fileFilterType === tp ? 'active' : ''}" data-file-type="${esc(tp)}">${esc(label)} <span class="badge">${cnt}</span></button>`;
      }).join('')}
    </div>
    <div class="webpage-controls">
      <select id="file-webpage-filter" aria-label="웹페이지 필터">
        <option value="all" ${fileFilterWebpage === 'all' ? 'selected' : ''}>전체 웹페이지</option>
        <option value="common" ${fileFilterWebpage === 'common' ? 'selected' : ''}>공통 · 미지정</option>
        ${wpOptions}
      </select>
      <div class="search-box">${icon('search')}<input id="file-search" type="text" value="${esc(fileSearchQuery)}" placeholder="파일명, 웹페이지, 태그 검색" aria-label="파일 검색"></div>
    </div>
  </div>
  ${filtered.length
    ? `<div class="webpage-grid">${filtered.map(renderFileCard).join('')}</div>`
    : `<section class="hw-empty panel">
        <span class="empty-orb">${icon('folder')}</span>
        <span class="eyebrow">FILE DOCUMENT BOX</span>
        <h2>${all.length ? '조건에 맞는 파일이 없습니다.' : '등록된 파일이 아직 없어요.'}</h2>
        <p>${all.length ? '검색어나 웹페이지 필터를 변경해 보세요.' : '어떤 웹페이지에서든 사용하는 사진, 영상, PDF·기획 문서 등을 올려 한곳에서 관리하세요.'}</p>
        ${all.length
          ? `<button class="btn" data-act="file-reset-filter">필터 초기화</button>`
          : `<button class="btn primary" data-act="file-new">${icon('plus')}첫 파일 등록하기</button>`}
      </section>`}
  <div class="notice" style="margin-top:20px">
    ${icon('layers')}파일 관리는 <strong>Convex (${esc(activeConvex?.shortName || '클라우드')})</strong> 스토리지와 데이터베이스를 통해 실시간 저장·관리됩니다.
  </div>`;
}

function openFileModal(fileId = null, presetWebpageId = '') {
  pendingUploadFile = null;
  const existing = fileId ? hwFiles.load().find(f => f.fileId === fileId) : null;
  const selectedWp = existing ? existing.webpageId : presetWebpageId;
  const pages = typeof hwWebpages === 'object' ? hwWebpages.getAll() : [];
  const wpOptions = pages
    .map(p => `<option value="${esc(p.pageId)}" ${selectedWp === p.pageId ? 'selected' : ''}>${esc(p.title)}</option>`)
    .join('');

  openModal(
    existing ? '파일 정보 수정' : '새 파일 등록',
    `<div class="field">
      <label for="fm-upload">파일 직접 선택 (사진 · 영상 · 문서 등)</label>
      <div class="file-dropzone" id="fm-dropzone">
        <input type="file" id="fm-upload" hidden>
        <button type="button" class="btn sm" id="fm-pick-btn">${icon('upload')}파일 선택하기</button>
        <span id="fm-picked-info">${existing ? esc(existing.fileName) : '선택된 파일 없음 (또는 아래에 외부 링크 입력)'}</span>
      </div>
    </div>
    <div class="field">
      <label for="fm-title">파일 제목 <span class="required">*</span></label>
      <input type="text" id="fm-title" maxlength="100" placeholder="예: /trip 메인 배너 이미지 또는 소개서 PDF" value="${esc(existing?.title || '')}">
    </div>
    <div class="brand-form-grid">
      <div class="field">
        <label for="fm-type">파일 분류</label>
        <select id="fm-type">
          ${FILE_TYPES.map(t => `<option value="${esc(t)}" ${(existing?.fileType || '사진') === t ? 'selected' : ''}>${esc(t)}</option>`).join('')}
        </select>
      </div>
      <div class="field">
        <label for="fm-webpage">연결 웹페이지</label>
        <select id="fm-webpage">
          <option value="">공통 · 미지정</option>
          ${wpOptions}
        </select>
      </div>
    </div>
    <div class="field">
      <label for="fm-url">파일 URL (외부 링크 또는 자동 생성)</label>
      <input type="text" id="fm-url" maxlength="500" placeholder="https://... (파일 직접 선택 시 자동 업로드)" value="${esc(existing?.url && !existing.url.startsWith('data:') ? existing.url : '')}">
    </div>
    <div class="field">
      <label for="fm-tags">태그 (쉼표로 구분)</label>
      <input type="text" id="fm-tags" maxlength="120" placeholder="예: 배너, 상세페이지, PDF" value="${esc((existing?.tags || []).join(', '))}">
    </div>
    <div class="field">
      <label for="fm-memo">메모 · 용도</label>
      <textarea id="fm-memo" maxlength="400" placeholder="어디에 쓰이는 파일인지 간단히 적어두세요.">${esc(existing?.memo || '')}</textarea>
    </div>
    <label class="flex" style="gap:8px;align-items:center;cursor:pointer;margin-top:4px">
      <input type="checkbox" id="fm-pinned" ${existing?.pinned ? 'checked' : ''} style="width:auto">
      <span>문서함 상단에 고정하기</span>
    </label>`,
    `<button class="btn" data-act="close-modal">취소</button>
     <button class="btn primary" data-act="file-save" data-file-id="${esc(existing?.fileId || '')}">${existing ? '변경사항 저장' : '파일 등록'} ${icon('check')}</button>`
  );
}

function readAsDataUrlSmall(file) {
  return new Promise(resolve => {
    if (!file || !file.type.startsWith('image/') || file.size > 350 * 1024) {
      resolve('');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => resolve('');
    reader.readAsDataURL(file);
  });
}

window.addEventListener('click', async e => {
  if (e.target?.id === 'fm-pick-btn' || e.target?.closest('#fm-pick-btn')) {
    $('#fm-upload')?.click();
    return;
  }

  const typeBtn = e.target.closest('[data-file-type]');
  if (typeBtn) {
    fileFilterType = typeBtn.dataset.fileType || 'all';
    render();
    return;
  }

  const wpJumpBtn = e.target.closest('[data-act="webpage-open-files"]');
  if (wpJumpBtn) {
    e.preventDefault();
    e.stopImmediatePropagation();
    fileFilterWebpage = wpJumpBtn.dataset.webpageId || 'all';
    fileFilterType = 'all';
    navigate('files');
    return;
  }

  const el = e.target.closest('button[data-act], a[data-act]');
  if (!el) return;
  const a = el.dataset.act;
  if (!a || !a.startsWith('file-')) return;

  e.preventDefault();
  e.stopImmediatePropagation();

  if (a === 'file-new') {
    openFileModal(null, el.dataset.webpageId || '');
  } else if (a === 'file-edit') {
    openFileModal(el.dataset.fileId);
  } else if (a === 'file-save') {
    const existingId = el.dataset.fileId || '';
    const existing = existingId ? hwFiles.load().find(f => f.fileId === existingId) : null;
    const title = $('#fm-title')?.value?.trim();
    const rawUrl = $('#fm-url')?.value?.trim();

    if (!title) {
      toast('파일 제목을 입력해 주세요.');
      $('#fm-title')?.focus();
      return;
    }

    let finalUrl = rawUrl ? sanitizeFileUrl(rawUrl) : (existing?.url || '');
    if (rawUrl && !finalUrl) {
      toast('올바른 파일 URL(http:// 또는 https://)을 입력해 주세요.');
      $('#fm-url')?.focus();
      return;
    }

    let storageId = existing?.storageId;
    let fileName = existing?.fileName || title;
    let mimeType = existing?.mimeType || '';
    let sizeBytes = existing?.sizeBytes || 0;

    if (pendingUploadFile) {
      fileName = pendingUploadFile.name;
      mimeType = pendingUploadFile.type || '';
      sizeBytes = pendingUploadFile.size || 0;

      el.disabled = true;
      const oldText = el.textContent;
      el.textContent = 'Convex 업로드 중…';
      try {
        storageId = await hwFiles.uploadBinaryToConvex(pendingUploadFile);
      } catch (err) {
        el.disabled = false;
        el.textContent = oldText;
        toast('Convex 파일 업로드 실패: ' + err.message);
        return;
      } finally {
        el.disabled = false;
        el.textContent = oldText;
      }
    }

    try {
      const saved = await hwFiles.upsert({
        fileId: existingId || undefined,
        title,
        fileName,
        fileType: $('#fm-type')?.value || inferFileType(mimeType, fileName),
        webpageId: $('#fm-webpage')?.value || '',
        mimeType,
        sizeBytes,
        url: finalUrl,
        storageId,
        tags: $('#fm-tags')?.value || '',
        memo: $('#fm-memo')?.value || '',
        pinned: Boolean($('#fm-pinned')?.checked),
      });

      if (saved) {
        pendingUploadFile = null;
        closeModal();
        render();
        toast(existingId ? `[${saved.title}] Convex에 수정 저장했습니다.` : `[${saved.title}] Convex 문서함에 등록했습니다.`);
      }
    } catch (err) {
      toast('Convex 저장 실패: ' + err.message);
    }
  } else if (a === 'file-delete') {
    const id = el.dataset.fileId;
    const target = hwFiles.load().find(f => f.fileId === id);
    if (!target) return;
    if (!confirm(`"${target.title}" 파일을 Convex 문서함에서 삭제하시겠습니까?`)) return;
    try {
      if (await hwFiles.remove(id)) {
        render();
        toast(`[${target.title}] 파일을 삭제했습니다.`);
      }
    } catch (err) {
      toast('Convex 삭제 실패: ' + err.message);
    }
  } else if (a === 'file-toggle-pin') {
    const id = el.dataset.fileId;
    const target = hwFiles.load().find(f => f.fileId === id);
    if (!target) return;
    try {
      await hwFiles.upsert({ ...target, pinned: !target.pinned });
      render();
      toast(target.pinned ? '상단 고정을 해제했습니다.' : '문서함 상단에 고정했습니다.');
    } catch (err) {
      toast('Convex 업데이트 실패: ' + err.message);
    }
  } else if (a === 'file-copy') {
    const id = el.dataset.fileId;
    const target = hwFiles.load().find(f => f.fileId === id);
    if (!target?.url) return;
    try {
      await navigator.clipboard.writeText(target.url);
      toast('파일 링크를 클립보드에 복사했습니다.');
    } catch {
      toast(target.url);
    }
  } else if (a === 'file-reset-filter') {
    fileFilterType = 'all';
    fileFilterWebpage = 'all';
    fileSearchQuery = '';
    render();
  } else if (a === 'file-sync-cloud') {
    el.disabled = true;
    const oldText = el.textContent;
    el.textContent = '동기화 중…';
    try {
      await hwFiles.pushAllToCloud();
      const total = await hwFiles.pullFromCloud();
      render();
      toast(`Convex 클라우드와 파일 ${total ?? hwFiles.load().length}건을 동기화했습니다.`);
    } catch (err) {
      toast('클라우드 동기화 실패: ' + err.message);
    } finally {
      el.disabled = false;
      el.textContent = oldText;
    }
  }
}, true);

window.addEventListener('change', e => {
  if (e.target?.id === 'file-webpage-filter') {
    fileFilterWebpage = e.target.value || 'all';
    render();
  } else if (e.target?.id === 'fm-upload') {
    const file = e.target.files?.[0];
    if (!file) return;
    pendingUploadFile = file;
    const infoEl = $('#fm-picked-info');
    if (infoEl) infoEl.textContent = `${file.name} (${formatFileBytes(file.size)})`;
    const titleEl = $('#fm-title');
    if (titleEl && !titleEl.value.trim()) {
      titleEl.value = file.name.replace(/\.[^.]+$/, '');
    }
    const typeEl = $('#fm-type');
    if (typeEl) {
      typeEl.value = inferFileType(file.type, file.name);
    }
  }
});

window.addEventListener('input', e => {
  if (e.target?.id === 'file-search') {
    fileSearchQuery = e.target.value || '';
    const pos = e.target.selectionStart;
    render();
    const input = $('#file-search');
    if (input) {
      input.focus();
      try { input.setSelectionRange(pos, pos); } catch {}
    }
  }
});
