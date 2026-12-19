import fs from 'node:fs';
import path from 'node:path';
import { RENDER_DIR, getApiKey } from './config.mjs';
import { HttpError, makeId, sha256Hex, requireWorkspaceAccess } from './security.mjs';
import {
  getProviderCapabilities,
  generateLiveImage,
  generateLiveVideo,
  generateLiveTts,
  generateStructuredJson,
  applyPronunciationDict
} from './providers.mjs';
import {
  DETAIL_STYLE,
  DETAIL_SAMPLES,
  VIDEO_SAMPLES,
  AI_MODEL_PRESETS,
  filterTemplates
} from './marketing-data.mjs';
import { importProductFromSource } from './product-importer.mjs';
import {
  detectFfmpeg,
  buildDetailPageHtml,
  buildSrtSubtitles,
  renderRealMp4WithFfmpeg,
  VIDEO_RESOLUTION_MATRIX
} from './media-worker.mjs';
import { buildZipBuffer } from './zip-builder.mjs';

function ensureMarketingStore(db) {
  db.marketing ||= {};
  const m = db.marketing;
  if (!Array.isArray(m.imports)) m.imports = [];
  if (!Array.isArray(m.productRevisions)) m.productRevisions = [];
  if (!Array.isArray(m.projects)) m.projects = [];
  if (!Array.isArray(m.jobs)) m.jobs = [];
  if (!Array.isArray(m.usage)) m.usage = [];
  if (!Array.isArray(m.exports)) m.exports = [];
  if (!Array.isArray(m.presets)) m.presets = [];
  return m;
}

function buildDefaultDetailNodes(sample, lengthCount = 10, productFields = {}, brandName = '') {
  const style = sample?.style || 'editorial';
  const name = productFields.productName || brandName || '상품명';
  const desc = productFields.description || '상품 특징을 입력하면 AI가 상세페이지 문구를 구성합니다.';
  const features = Array.isArray(productFields.features) && productFields.features.length
    ? productFields.features
    : ['핵심 포인트 1', '핵심 포인트 2', '핵심 포인트 3'];
  const specs = Array.isArray(productFields.specs) ? productFields.specs : [];
  const faq = Array.isArray(productFields.faq) ? productFields.faq : [];
  const priceText = productFields.salePrice || productFields.price || '';
  const imgs = Array.isArray(productFields.images) ? productFields.images.filter(Boolean) : [];
  const heroImg = imgs[0] || '';
  const storyImg = imgs[1] || '';
  const pointImg = imgs[2] || '';
  const detailImg = imgs[3] || '';

  const cleanTitle = String(name).split('|')[0].trim();
  const makeShortChip = (str, fallback) => {
    const first = String(str || '').split(/[,·/()]/)[0].trim();
    const words = first.split(/\s+/).slice(0, 2).join(' ');
    return words.length >= 2 && words.length <= 12 ? words : fallback;
  };
  const chips = features.slice(0, 2).map((f, i) => makeShortChip(f, `핵심 0${i + 1}`));
  const baseSequence = [
    { type: 'hero', label: sample?.kicker || (style === 'modern' ? 'SIGNATURE PICK' : 'EDITORIAL NOTE'), title: cleanTitle, emphasis: style === 'modern' ? '다르게 완성했습니다' : '한 겹의 기준', body: desc, chips, imageUrl: heroImg },
    { type: 'problem', label: 'PROBLEM', title: '고민하던 그 부분,\n제대로 해결됐나요?', body: '비슷해 보여도 결과는 디테일에서 갈립니다. 선택 전 꼭 확인해야 할 핵심만 짚어 드립니다.', rows: [{ key: 'CHECK 01', value: '눈에 띄는 차별점이 분명한가요?' }, { key: 'CHECK 02', value: '실제 사용·운영 과정이 간편한가요?' }] },
    { type: 'story', label: 'BRAND STORY', title: `${brandName || cleanTitle},\n처음부터 다르게`, body: desc, imageUrl: storyImg },
    { type: 'summary', label: 'AT A GLANCE', title: '선택받는 세 가지 이유', rows: features.slice(0, 3).map((f, i) => ({ key: `0${i + 1}`, value: f })) },
    { type: 'point', label: 'POINT 01', title: features[0] || '첫 번째 핵심 특징', body: '경험하는 순간 차이가 바로 느껴집니다.', imageUrl: pointImg },
    { type: 'point', label: 'POINT 02', title: features[1] || '두 번째 핵심 특징', body: '불필요한 과정은 덜고 핵심만 남겼습니다.' },
    { type: 'point', label: 'POINT 03', title: features[2] || '세 번째 핵심 특징', body: '꼼꼼한 구성과 마감으로 완성했습니다.' },
    { type: 'detail', label: 'DETAIL', title: '가까이 볼수록\n분명한 디테일', body: '원재료·소재·구성까지 한눈에 확인하세요.', imageUrl: detailImg },
    { type: 'scene', label: 'SCENE', title: '매일의 순간이 달라집니다', body: '실제 공간과 상황에 자연스럽게 어우러집니다.' },
    { type: 'howto', label: 'HOW TO USE', title: '시작은 이렇게 간단해요', rows: [{ key: 'STEP 01', value: '구성품과 기본 안내를 확인합니다.' }, { key: 'STEP 02', value: '용도에 맞게 바로 적용합니다.' }] },
    { type: 'faq', label: 'FAQ', title: '자주 묻는 질문', rows: faq.length ? faq.map(q => ({ key: q.q, value: q.a })) : [{ key: '이용·도입 안내', value: '세부 조건은 하단 안내 버튼에서 바로 확인하실 수 있습니다.' }] },
    { type: 'spec', label: 'SPEC', title: '제품 정보', rows: specs.length ? specs : [{ key: '상품명', value: cleanTitle }, ...(priceText ? [{ key: '가격', value: priceText }] : [])] },
    { type: 'policy', label: 'NOTICE', title: '구매·이용 안내', body: '가격·약정·교환 조건은 승인된 최신 기준으로 안내합니다.' },
    { type: 'cta', label: brandName || 'START NOW', title: `${cleanTitle},\n지금 바로 시작해 보세요`, body: priceText ? `안내 가격: ${priceText}` : '세부 조건과 혜택을 확인해 보세요.', ctaText: productFields.ctaText || '지금 확인하기', imageUrl: heroImg }
  ];

  // Expand or slice to match requested length (10, 20, 30) keeping hero first and cta last
  const target = Math.max(4, Math.min(30, Number(lengthCount) || 10));
  const middle = baseSequence.slice(1, -1);
  const picked = [];
  for (let i = 0; i < target - 2; i++) {
    const base = middle[i % middle.length];
    const dup = Math.floor(i / middle.length);
    picked.push({
      ...base,
      title: dup > 0 ? `${base.title} (${dup + 1})` : base.title,
      label: dup > 0 ? `${base.label} ${dup + 1}` : base.label
    });
  }
  const all = [baseSequence[0], ...picked, baseSequence[baseSequence.length - 1]];
  return all.map((s, idx) => ({
    nodeId: `sec-${String(idx + 1).padStart(3, '0')}`,
    type: s.type,
    locked: idx === 0 || idx === all.length - 1,
    mediaState: s.imageUrl ? 'ready' : 'pending',
    mediaMode: 'image',
    payload: {
      label: s.label,
      title: s.title,
      emphasis: s.emphasis || '',
      body: s.body || '',
      chips: s.chips || [],
      rows: s.rows || [],
      imageUrl: s.imageUrl || '',
      videoUrl: '',
      ctaText: s.ctaText || ''
    },
    history: []
  }));
}

function buildDefaultVideoCuts(durationSec = 20, brandName = '브랜드', usp = '', speechMode = '내레이션만') {
  const dur = [10, 15, 20, 30].includes(Number(durationSec)) ? Number(durationSec) : 20;
  const cutSpecs = dur === 10
    ? [[0, 3], [3, 7], [7, 10]]
    : dur === 15
      ? [[0, 3], [3, 7], [7, 11], [11, 15]]
      : dur === 30
        ? [[0, 4], [4, 9], [9, 14], [14, 19], [19, 25], [25, 30]]
        : [[0, 4], [4, 9], [9, 15], [15, 20]];
  const templates = [
    { role: '후킹', scene: `${brandName} 대표 제품이 자연광 아래 등장하며 시선을 끈다.`, camera: '완만한 줌인 (eye-level)', transition: '', sound: '잔잔한 룸톤 + 짧은 어쿠스틱 인트로', mode: 'generated' },
    { role: '핵심 특징', scene: `실제 제품 원본의 형태와 디테일을 그대로 유지하며 클로즈업으로 보여 준다.`, camera: '수평 슬라이더 트래킹', transition: '디졸브', sound: '부드러운 효과음', mode: 'composite' },
    { role: '사용 장면', scene: `일상 공간에서 자연스럽게 제품을 사용하는 모습과 질감 강조.`, camera: '핸드헬드 근접 추적', transition: '', sound: '현장음 + 리듬감 있는 BGM', mode: 'generated' },
    { role: '디테일', scene: `구성품과 마감을 깔끔하게 나열해 신뢰감을 높인다.`, camera: '탑다운 팬', transition: '', sound: '경쾌한 클릭음', mode: 'composite' },
    { role: '결과·혜택', scene: `사용 후 만족스러운 분위기와 핵심 포인트 요약.`, camera: '미디엄 샷 고정', transition: '컷', sound: 'BGM 클라이맥스', mode: 'generated' },
    { role: '엔드카드', scene: `${brandName} 공식 로고와 핵심 CTA 문구를 선명하게 고정한다.`, camera: '고정 (static)', transition: '페이드', sound: 'BGM 아웃트로', mode: 'endcard' }
  ];
  return cutSpecs.map(([s, e], idx) => {
    const isLast = idx === cutSpecs.length - 1;
    const tpl = isLast ? templates[5] : templates[idx % 5];
    const line = isLast
      ? `지금 ${brandName}에서 확인해 보세요.`
      : idx === 0
        ? (usp ? usp.slice(0, 32) : `${brandName}의 새로운 기준`)
        : `${brandName} ${tpl.role} 포인트`;
    return {
      nodeId: `cut-${String(idx + 1).padStart(2, '0')}`,
      cutNo: idx + 1,
      startSec: s,
      endSec: e,
      inFrame: s * 30,
      outFrame: e * 30,
      mode: tpl.mode,
      scene: tpl.scene,
      camera: tpl.camera,
      transition: tpl.transition,
      narration: speechMode === '대사 없음' || speechMode === '인물이 직접 말하기' ? '' : line,
      dialogue: speechMode === '인물이 직접 말하기' ? line : '',
      sound: tpl.sound,
      caption: line,
      mediaState: 'pending',
      videoUrl: '',
      imageUrl: '',
      locked: isLast
    };
  });
}

function estimateCost({ kind, action, lengthCount = 10, resolution = '720p', cutCount = 4, targetCount = 1 }) {
  const hasOpenAi = Boolean(getApiKey('OpenAI'));
  const hasGoogle = Boolean(getApiKey('Google'));
  const isLive = hasOpenAi || hasGoogle;
  const priceMap = {
    plan: { unitKrw: 120, label: 'AI 기획안 생성' },
    compare3: { unitKrw: 320, label: '3안 비교 기획' },
    hero: { unitKrw: 90, label: '대표컷 이미지 생성' },
    section: { unitKrw: 90, label: '섹션 이미지 재생성' },
    storyboard: { unitKrw: 150, label: '스토리보드 생성' },
    clip: { unitKrw: resolution === '1080p' ? 1400 : 900, label: `실제 영상 클립 (${resolution})` },
    voice: { unitKrw: 40, label: '한국어 TTS 음성 합성' },
    revise: { unitKrw: 80, label: 'AI 부분/일괄 수정' },
    compose: { unitKrw: 0, label: '로컬 MP4 합성' },
    export: { unitKrw: 0, label: 'ZIP/HTML 내보내기' }
  };
  const entry = priceMap[action] || { unitKrw: 100, label: action };
  const units = action === 'clip' ? Math.max(1, targetCount || cutCount) : action === 'section' ? Math.max(1, targetCount || lengthCount) : Math.max(1, targetCount);
  const maxCostKrw = isLive ? entry.unitKrw * units : 0;
  return {
    estimateId: makeId('est'),
    kind,
    action,
    label: entry.label,
    units,
    unitCostKrw: entry.unitKrw,
    maxCostKrw,
    currency: 'KRW',
    providerMode: isLive ? 'live' : 'unconfigured',
    priceCheckedDate: '2026-12-19',
    expiresAt: new Date(Date.now() + 15 * 60 * 1000).toISOString()
  };
}

export async function handleMarketingRequest({ req, res, method, subPath, urlObj, db, userId, workspaceId, readBody, sendJson }) {
  const m = ensureMarketingStore(db);
  const ws = db.workspaces.find(w => w.id === workspaceId);
  if (!ws) throw new HttpError(404, '워크스페이스를 찾을 수 없습니다.', 'WORKSPACE_NOT_FOUND');

  // 1. GET /capabilities
  if (method === 'GET' && subPath === '/marketing/capabilities') {
    requireWorkspaceAccess(db, userId, workspaceId, 'viewer');
    const ffmpeg = await detectFfmpeg();
    const providers = getProviderCapabilities();
    sendJson(res, 200, {
      ok: true,
      providers,
      ffmpeg: {
        available: ffmpeg.ffmpegAvailable,
        ffprobeAvailable: ffmpeg.ffprobeAvailable,
        version: ffmpeg.ffmpegVersion
      },
      features: {
        detailPageStudio: true,
        adVideoStudio: true,
        urlImport: true,
        visionOcr: Boolean(providers.OpenAI.configured || providers.Google.configured),
        realImageGen: Boolean(providers.OpenAI.configured || providers.Google.configured),
        realVideoGen: Boolean(providers.Google.configured),
        realTtsKorean: Boolean(providers.OpenAI.configured),
        realMp4Encoding: ffmpeg.ffmpegAvailable
      },
      budget: {
        limit: db.settings?.budget ?? 50000,
        used: db.settings?.usedBudget ?? 0,
        reserved: db.settings?.reservedBudget ?? 0,
        remaining: Math.max(0, (db.settings?.budget ?? 50000) - (db.settings?.usedBudget ?? 0) - (db.settings?.reservedBudget ?? 0))
      },
      aiModelPresets: AI_MODEL_PRESETS,
      resolutionMatrix: VIDEO_RESOLUTION_MATRIX
    });
    return true;
  }

  // 2. GET /templates
  if (method === 'GET' && subPath === '/marketing/templates') {
    requireWorkspaceAccess(db, userId, workspaceId, 'viewer');
    const data = filterTemplates({
      kind: urlObj.searchParams.get('kind') || 'detail',
      industry: urlObj.searchParams.get('industry') || '',
      type: urlObj.searchParams.get('type') || '',
      style: urlObj.searchParams.get('style') || '',
      q: urlObj.searchParams.get('q') || ''
    });
    sendJson(res, 200, { ok: true, ...data, aiModelPresets: AI_MODEL_PRESETS });
    return true;
  }

  // 3. GET / PUT /presets
  if (subPath === '/marketing/presets') {
    if (method === 'GET') {
      requireWorkspaceAccess(db, userId, workspaceId, 'viewer');
      const preset = m.presets.find(p => p.workspaceId === workspaceId) || {
        workspaceId,
        defaultAssetUrls: [],
        defaultUsp: '',
        modelRef: 'none',
        pronunciation: {},
        updatedAt: null
      };
      sendJson(res, 200, { ok: true, preset });
      return true;
    }
    if (method === 'PUT') {
      requireWorkspaceAccess(db, userId, workspaceId, 'editor');
      const body = await readBody(req);
      let preset = m.presets.find(p => p.workspaceId === workspaceId);
      const next = {
        workspaceId,
        defaultAssetUrls: Array.isArray(body.defaultAssetUrls) ? body.defaultAssetUrls.slice(0, 9) : (preset?.defaultAssetUrls || []),
        defaultUsp: String(body.defaultUsp ?? preset?.defaultUsp ?? '').slice(0, 150),
        modelRef: String(body.modelRef ?? preset?.modelRef ?? 'none'),
        pronunciation: body.pronunciation && typeof body.pronunciation === 'object' ? body.pronunciation : (preset?.pronunciation || {}),
        updatedAt: new Date().toISOString()
      };
      if (preset) Object.assign(preset, next);
      else { m.presets.push(next); preset = next; }
      db.save();
      sendJson(res, 200, { ok: true, preset });
      return true;
    }
  }

  // 4. POST /imports
  if (method === 'POST' && subPath === '/marketing/imports') {
    requireWorkspaceAccess(db, userId, workspaceId, 'editor');
    const body = await readBody(req);
    const url = String(body.url || '').trim();
    const rawText = String(body.rawText || '').trim();
    const imageDataList = Array.isArray(body.images) ? body.images.slice(0, 4) : [];

    const result = await importProductFromSource({
      url,
      rawText,
      imageDataList,
      workspaceId,
      itemId: body.itemId || '',
      enableAi: body.enableAi !== false,
      enableVisionOcr: body.enableVisionOcr !== false
    });
    m.imports.push(result);
    db.save();
    sendJson(res, result.ok ? 200 : 422, result);
    return true;
  }

  // 5. GET /imports/:id
  const impGetMatch = subPath.match(/^\/marketing\/imports\/([^/]+)$/);
  if (method === 'GET' && impGetMatch) {
    requireWorkspaceAccess(db, userId, workspaceId, 'viewer');
    const imp = m.imports.find(i => i.importId === impGetMatch[1] && i.workspaceId === workspaceId);
    if (!imp) throw new HttpError(404, '수집 이력을 찾을 수 없습니다.', 'IMPORT_NOT_FOUND');
    sendJson(res, 200, { ok: true, importRecord: imp });
    return true;
  }

  // 6. POST /imports/:id/apply
  const impApplyMatch = subPath.match(/^\/marketing\/imports\/([^/]+)\/apply$/);
  if (method === 'POST' && impApplyMatch) {
    requireWorkspaceAccess(db, userId, workspaceId, 'editor');
    const imp = m.imports.find(i => i.importId === impApplyMatch[1] && i.workspaceId === workspaceId);
    if (!imp) throw new HttpError(404, '수집 이력을 찾을 수 없습니다.', 'IMPORT_NOT_FOUND');
    const body = await readBody(req);
    const itemId = String(body.itemId || imp.itemId || ws.id);
    const lockKeys = Array.isArray(body.lockKeys) ? body.lockKeys : [];
    const selectedFields = body.fields && typeof body.fields === 'object' ? body.fields : imp.filled;
    const prevRevs = m.productRevisions.filter(r => r.workspaceId === workspaceId && r.itemId === itemId);
    const nextRevNum = prevRevs.length ? Math.max(...prevRevs.map(r => r.revision)) + 1 : 1;
    const rev = {
      workspaceId,
      itemId,
      revisionId: makeId('prev'),
      revision: nextRevNum,
      importId: imp.importId,
      fields: selectedFields,
      fieldLocks: lockKeys,
      assetIds: Array.isArray(body.assetIds) ? body.assetIds : [],
      createdAt: new Date().toISOString()
    };
    m.productRevisions.push(rev);
    db.save();
    sendJson(res, 200, { ok: true, productRevision: rev });
    return true;
  }

  // 7. GET /projects & POST /projects
  if (subPath === '/marketing/projects') {
    if (method === 'GET') {
      requireWorkspaceAccess(db, userId, workspaceId, 'viewer');
      const kind = urlObj.searchParams.get('kind');
      const items = m.projects
        .filter(p => p.workspaceId === workspaceId && (!kind || p.kind === kind))
        .sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)));
      sendJson(res, 200, { ok: true, projects: items, total: items.length });
      return true;
    }
    if (method === 'POST') {
      requireWorkspaceAccess(db, userId, workspaceId, 'editor');
      const body = await readBody(req);
      const kind = body.kind === 'video' ? 'video' : 'detail';
      const now = new Date().toISOString();
      const projectId = makeId(kind === 'video' ? 'vid' : 'dtl');
      const sample = kind === 'detail'
        ? DETAIL_SAMPLES.find(s => s.id === body.selectedRecipeId) || null
        : VIDEO_SAMPLES.find(s => s.id === body.selectedRecipeId) || null;
      const productFields = body.productFields || {};
      const style = kind === 'detail' ? (body.style || sample?.style || 'editorial') : undefined;
      const lengthCount = kind === 'detail' ? Number(body.settings?.lengthCount || 10) : undefined;
      const durationSec = kind === 'video' ? Number(body.settings?.durationSec || sample?.durationSec || 20) : undefined;
      const aspectRatio = kind === 'video' ? (body.settings?.aspectRatio || sample?.aspectRatio || '9:16') : undefined;

      const nodes = kind === 'detail'
        ? buildDefaultDetailNodes(sample, lengthCount, productFields, ws.brand?.name || '')
        : buildDefaultVideoCuts(durationSec, ws.brand?.name || '', productFields.usp || '', body.settings?.speechMode || '내레이션만');

      const project = {
        workspaceId,
        projectId,
        kind,
        title: String(body.title || productFields.productName || (kind === 'detail' ? '새 상세페이지' : '새 광고영상')).slice(0, 120),
        selectedRecipeId: sample?.id || null,
        style,
        productRevisionId: body.productRevisionId || null,
        productFields,
        settings: {
          ...(kind === 'detail'
            ? {
                sampleId: sample?.id || null,
                sampleVersion: sample?.sampleVersion || '1.0',
                layoutVersion: DETAIL_STYLE.version || '1.1',
                heroVariant: sample?.heroVariant || (style === 'modern' ? 'large_product' : 'story_photo'),
                accentColor: body.settings?.accentColor || sample?.accentColor || (style === 'modern' ? '#f29a1f' : '#7fb7c4'),
                lengthCount
              }
            : {
                aspectRatio,
                durationSec,
                resolution: body.settings?.resolution || '720p',
                audience: body.settings?.audience || '알아서',
                mood: body.settings?.mood || '알아서',
                speechMode: body.settings?.speechMode || '내레이션만',
                modelRef: body.settings?.modelRef || 'none',
                logoUrl: body.settings?.logoUrl || '',
                productImages: Array.isArray(body.settings?.productImages) ? body.settings.productImages.slice(0, 6) : [],
                usp: String(body.settings?.usp || '').slice(0, 150),
                pronunciation: body.settings?.pronunciation || {}
              }),
          ...(body.settings || {})
        },
        nodes,
        headVersion: 1,
        approvedVersion: null,
        state: 'draft',
        favorite: false,
        exports: [],
        createdBy: userId,
        createdAt: now,
        updatedAt: now
      };
      m.projects.push(project);
      db.save();
      sendJson(res, 201, { ok: true, project });
      return true;
    }
  }

  // 8. GET / PATCH / DELETE /projects/:id
  const projMatch = subPath.match(/^\/marketing\/projects\/([^/]+)$/);
  if (projMatch) {
    const project = m.projects.find(p => p.projectId === projMatch[1] && p.workspaceId === workspaceId);
    if (!project) throw new HttpError(404, '프로젝트를 찾을 수 없습니다.', 'PROJECT_NOT_FOUND');

    if (method === 'GET') {
      requireWorkspaceAccess(db, userId, workspaceId, 'viewer');
      const jobs = m.jobs.filter(j => j.projectId === project.projectId && j.workspaceId === workspaceId);
      sendJson(res, 200, { ok: true, project, jobs });
      return true;
    }

    if (method === 'PATCH') {
      requireWorkspaceAccess(db, userId, workspaceId, 'editor');
      const body = await readBody(req);
      if (body.expectedVersion !== undefined && Number(body.expectedVersion) !== project.headVersion) {
        throw new HttpError(409, '다른 탭이나 작업에서 프로젝트가 먼저 수정되었습니다. 새로고침 후 다시 시도하세요.', 'VERSION_CONFLICT');
      }
      if (body.title !== undefined) project.title = String(body.title).slice(0, 120);
      if (body.style !== undefined && ['modern', 'editorial'].includes(body.style)) project.style = body.style;
      if (body.favorite !== undefined) project.favorite = Boolean(body.favorite);
      if (body.settings && typeof body.settings === 'object') {
        project.settings = { ...project.settings, ...body.settings };
      }
      if (body.productFields && typeof body.productFields === 'object') {
        project.productFields = { ...project.productFields, ...body.productFields };
      }
      if (Array.isArray(body.nodes)) {
        project.nodes = body.nodes;
      }
      if (body.state) project.state = String(body.state);
      project.headVersion += 1;
      project.approvedVersion = null; // invalidate prior approval on edit
      project.updatedAt = new Date().toISOString();
      db.save();
      sendJson(res, 200, { ok: true, project, paidApiCalled: false });
      return true;
    }

    if (method === 'DELETE') {
      requireWorkspaceAccess(db, userId, workspaceId, 'editor');
      m.projects = m.projects.filter(p => !(p.projectId === project.projectId && p.workspaceId === workspaceId));
      db.save();
      sendJson(res, 200, { ok: true, deleted: project.projectId });
      return true;
    }
  }

  // 9. POST /projects/:id/estimates
  const estMatch = subPath.match(/^\/marketing\/projects\/([^/]+)\/estimates$/);
  if (method === 'POST' && estMatch) {
    requireWorkspaceAccess(db, userId, workspaceId, 'viewer');
    const project = m.projects.find(p => p.projectId === estMatch[1] && p.workspaceId === workspaceId);
    if (!project) throw new HttpError(404, '프로젝트를 찾을 수 없습니다.', 'PROJECT_NOT_FOUND');
    const body = await readBody(req);
    const est = estimateCost({
      kind: project.kind,
      action: body.action || 'plan',
      lengthCount: project.settings?.lengthCount || project.nodes.length,
      resolution: body.resolution || project.settings?.resolution || '720p',
      cutCount: project.nodes.length,
      targetCount: Array.isArray(body.targetIds) && body.targetIds.length ? body.targetIds.length : 1
    });
    sendJson(res, 200, { ok: true, estimate: est });
    return true;
  }

  // 10. POST /projects/:id/jobs (idempotent, real API calls, atomic budget check)
  const jobCreateMatch = subPath.match(/^\/marketing\/projects\/([^/]+)\/jobs$/);
  if (method === 'POST' && jobCreateMatch) {
    requireWorkspaceAccess(db, userId, workspaceId, 'editor');
    const project = m.projects.find(p => p.projectId === jobCreateMatch[1] && p.workspaceId === workspaceId);
    if (!project) throw new HttpError(404, '프로젝트를 찾을 수 없습니다.', 'PROJECT_NOT_FOUND');
    const body = await readBody(req);
    const action = String(body.action || 'plan');
    const requestKey = String(req.headers['idempotency-key'] || body.requestKey || makeId('rk'));

    // Idempotency check
    const existingJob = m.jobs.find(j => j.workspaceId === workspaceId && j.requestKey === requestKey);
    if (existingJob) {
      sendJson(res, 200, { ok: true, deduplicated: true, job: existingJob, project });
      return true;
    }

    const est = estimateCost({
      kind: project.kind,
      action,
      lengthCount: project.settings?.lengthCount || project.nodes.length,
      resolution: body.resolution || project.settings?.resolution || '720p',
      cutCount: project.nodes.length,
      targetCount: Array.isArray(body.targetIds) && body.targetIds.length ? body.targetIds.length : 1
    });

    const jobId = makeId('mjob');
    const job = {
      workspaceId,
      jobId,
      requestKey,
      projectId: project.projectId,
      revision: project.headVersion,
      action,
      targetIds: Array.isArray(body.targetIds) ? body.targetIds : [],
      provider: 'auto',
      state: 'running',
      progress: 10,
      estimate: est,
      resultRef: null,
      lastError: null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    m.jobs.push(job);

    const hasOpenAi = Boolean(getApiKey('OpenAI'));
    const hasGoogle = Boolean(getApiKey('Google'));

    try {
      if (action === 'plan' || action === 'compare3') {
        if (!hasOpenAi && !hasGoogle) {
          throw new HttpError(400, '실제 AI 기획안 생성을 위해 OPENAI_API_KEY 또는 GOOGLE_API_KEY 환경변수가 필요합니다.', 'MISSING_API_KEY');
        }
        const sysPrompt = action === 'compare3'
          ? '선택한 상세페이지 스타일을 유지하면서 3가지 다른 설득 흐름(제품 중심, 문제 중심, 전환 중심)을 JSON으로 반환하세요: {"plans":[{"angle":"","hook":"","summary":"","orderedTitles":["..."],"cta":""}]}'
          : `당신은 대한민국 최상위 커머스 상세페이지 카피라이터이자 아트 디렉터입니다. 스타일은 "${project.style}"이고 총 ${project.settings?.lengthCount || project.nodes.length}장입니다.
규칙:
- "을(를)", "이(가)" 같은 기계식 조사 절대 금지. 자연스럽고 감각적인 한국어 구어체로 작성하세요.
- title은 1~2줄(20자 내외)의 강렬한 후킹 문장, emphasis는 색/굵기로 강조할 핵심 2~6단어.
- chips는 2~6자의 짧은 명사형 뱃지(예: "120겹", "필링 9종", "1:1 교육"). 절대 문장을 자르지 마세요.
- 근거 없는 가격·후기·실적은 지어내지 마세요.
- problem·summary·howto·faq·spec 섹션은 반드시 rows 배열(2~4개)을 채우세요.
- 각 섹션에 영문 imagePrompt(글자/로고 없는 고급 상업 스튜디오 사진 설명)를 포함하세요.
JSON 형식: {"sections":[{"type":"hero|problem|story|summary|point|detail|scene|howto|faq|spec|policy|cta","label":"영문 KICKER","title":"","emphasis":"","body":"","chips":["짧은칩"],"rows":[{"key":"","value":""}],"imagePrompt":"clean studio commercial photography prompt, no text, no logo"}]}`;
        const llm = await generateStructuredJson({
          provider: 'auto',
          systemPrompt: sysPrompt,
          userPrompt: `브랜드: ${ws.brand?.name || ''}\n상품 정보: ${JSON.stringify(project.productFields || {})}\n현재 제목: ${project.title}`,
          temperature: action === 'compare3' ? 0.6 : 0.35
        });
        job.provider = llm.provider;
        job.model = llm.model;
        if (action === 'plan' && Array.isArray(llm.data?.sections) && llm.data.sections.length) {
          project.nodes = llm.data.sections.map((s, idx) => ({
            nodeId: `sec-${String(idx + 1).padStart(3, '0')}`,
            type: s.type || 'point',
            locked: idx === 0 || idx === llm.data.sections.length - 1,
            mediaState: 'pending',
            mediaMode: 'image',
            payload: {
              label: s.label || '',
              title: s.title || '',
              emphasis: s.emphasis || '',
              body: s.body || '',
              chips: Array.isArray(s.chips) ? s.chips : [],
              rows: Array.isArray(s.rows) ? s.rows : [],
              imageUrl: project.productFields?.images?.[0] && idx === 0 ? project.productFields.images[0] : '',
              imagePrompt: s.imagePrompt || '',
              videoUrl: '',
              ctaText: s.ctaText || project.productFields?.ctaText || '지금 확인하기'
            },
            history: []
          }));
          project.headVersion += 1;
          project.state = 'planned';
          project.updatedAt = new Date().toISOString();
        }
        job.resultRef = llm.data;
        job.state = 'succeeded';
        job.progress = 100;
      } else if (action === 'section' || action === 'hero') {
        if (!hasOpenAi && !hasGoogle) {
          throw new HttpError(400, '실제 AI 이미지 생성을 위해 OPENAI_API_KEY 또는 GOOGLE_API_KEY 환경변수가 필요합니다.', 'MISSING_API_KEY');
        }
        const targetId = job.targetIds[0] || project.nodes[0]?.nodeId;
        const node = project.nodes.find(n => n.nodeId === targetId);
        const prompt = body.prompt || node?.payload?.imagePrompt || `Clean high-end commercial studio product photography for "${project.title}", editorial lighting, soft natural shadows, shallow depth of field, minimalist background, NO text, NO typography, NO watermark, NO logos, NO banners.`;
        const img = await generateLiveImage({
          provider: body.provider || (hasOpenAi ? 'OpenAI' : 'Google'),
          prompt,
          brandName: ws.brand?.name || '',
          aspectRatio: project.kind === 'video' ? (project.settings?.aspectRatio || '9:16') : '3:4'
        });
        if (node) {
          if (node.payload?.imageUrl) {
            node.history = Array.isArray(node.history) ? node.history : [];
            node.history.push({ imageUrl: node.payload.imageUrl, at: new Date().toISOString() });
          }
          if (project.kind === 'detail') {
            node.payload.imageUrl = img.imageUrl;
          } else {
            node.imageUrl = img.imageUrl;
          }
          node.mediaState = 'ready';
        }
        if (action === 'hero' && project.kind === 'video') {
          project.settings.heroImageUrl = img.imageUrl;
        }
        project.headVersion += 1;
        project.updatedAt = new Date().toISOString();
        job.provider = img.provider;
        job.model = img.model;
        job.resultRef = { targetId, model: img.model, provider: img.provider };
        job.state = 'succeeded';
        job.progress = 100;
      } else if (action === 'storyboard') {
        if (!hasOpenAi && !hasGoogle) {
          throw new HttpError(400, '실제 스토리보드 AI 생성을 위해 OPENAI_API_KEY 또는 GOOGLE_API_KEY 환경변수가 필요합니다.', 'MISSING_API_KEY');
        }
        const dur = Number(project.settings?.durationSec || 20);
        const llm = await generateStructuredJson({
          provider: 'auto',
          systemPrompt: `당신은 TVC 광고 감독입니다. ${dur}초 광고 콘티를 JSON으로 작성하세요. 실제 제품 모양·로고·인쇄물은 변형 금지. 형식: {"concept":"","cuts":[{"startSec":0,"endSec":4,"scene":"","camera":"","transition":"","narration":"","dialogue":"","sound":"","caption":"","mode":"generated|composite|footage|endcard"}]}`,
          userPrompt: `브랜드: ${ws.brand?.name || ''}\n제품: ${project.title}\n특장점: ${project.settings?.usp || ''}\n비율: ${project.settings?.aspectRatio || '9:16'}\n대상: ${project.settings?.audience || '알아서'}\n분위기: ${project.settings?.mood || '알아서'}\n말하기: ${project.settings?.speechMode || '내레이션만'}`,
          temperature: 0.4
        });
        if (Array.isArray(llm.data?.cuts) && llm.data.cuts.length) {
          project.settings.concept = llm.data.concept || '';
          project.nodes = llm.data.cuts.map((c, idx) => ({
            nodeId: `cut-${String(idx + 1).padStart(2, '0')}`,
            cutNo: idx + 1,
            startSec: Number(c.startSec ?? idx * 4),
            endSec: Number(c.endSec ?? (idx + 1) * 4),
            inFrame: Math.round(Number(c.startSec ?? idx * 4) * 30),
            outFrame: Math.round(Number(c.endSec ?? (idx + 1) * 4) * 30),
            mode: c.mode || 'generated',
            scene: c.scene || '',
            camera: c.camera || '',
            transition: c.transition || '',
            narration: c.narration || '',
            dialogue: c.dialogue || '',
            sound: c.sound || '',
            caption: c.caption || '',
            mediaState: 'pending',
            videoUrl: '',
            imageUrl: '',
            locked: idx === llm.data.cuts.length - 1
          }));
          project.headVersion += 1;
          project.state = 'storyboarded';
          project.updatedAt = new Date().toISOString();
        }
        job.provider = llm.provider;
        job.model = llm.model;
        job.resultRef = llm.data;
        job.state = 'succeeded';
        job.progress = 100;
      } else if (action === 'clip') {
        if (!hasGoogle) {
          throw new HttpError(400, '실제 동영상 생성을 위해 GOOGLE_API_KEY 또는 GEMINI_API_KEY 환경변수가 필요합니다.', 'MISSING_API_KEY');
        }
        const targetId = job.targetIds[0] || project.nodes[0]?.nodeId;
        const cut = project.nodes.find(n => n.nodeId === targetId);
        const prompt = body.prompt || `${cut?.scene || project.title}. Camera: ${cut?.camera || 'smooth push-in'}. Keep real product silhouette and printed logo intact. No new text, no added logo.`;
        const videoRes = await generateLiveVideo({
          prompt,
          aspectRatio: project.settings?.aspectRatio || '9:16',
          durationSec: cut ? Math.max(3, Math.round(cut.endSec - cut.startSec)) : 5,
          resolution: body.resolution || project.settings?.resolution || '720p'
        });
        job.provider = 'Google';
        job.model = videoRes.model;
        job.externalId = videoRes.operationId;
        job.state = videoRes.status === 'succeeded' ? 'succeeded' : 'waiting_provider';
        job.progress = videoRes.status === 'succeeded' ? 100 : 40;
        if (cut) cut.mediaState = job.state === 'succeeded' ? 'ready' : 'waiting_provider';
      } else if (action === 'voice') {
        if (!hasOpenAi) {
          throw new HttpError(400, '실제 한국어 음성 합성을 위해 OPENAI_API_KEY 환경변수가 필요합니다.', 'MISSING_API_KEY');
        }
        const lines = project.nodes.map(c => c.narration || c.dialogue || '').filter(Boolean);
        const combined = body.text || lines.join(' ');
        const spoken = applyPronunciationDict(combined, project.settings?.pronunciation || {});
        const tts = await generateLiveTts({ text: spoken, voice: body.voice || 'coral' });
        const fileName = `${workspaceId}-${project.projectId}-narration-v${project.headVersion}.mp3`.replace(/[^a-zA-Z0-9._-]/g, '_');
        const outPath = path.join(RENDER_DIR, fileName);
        fs.writeFileSync(outPath, tts.buffer);
        const exportId = makeId('exp');
        m.exports.push({
          exportId, workspaceId, projectId: project.projectId, revision: project.headVersion,
          variant: 'narration_mp3', fileName, filePath: outPath, mimeType: 'audio/mpeg',
          byteSize: tts.byteSize, checksum: sha256Hex(tts.buffer), createdAt: new Date().toISOString()
        });
        job.provider = 'OpenAI';
        job.model = tts.model;
        job.resultRef = { exportId, fileName, spokenText: tts.spokenText };
        job.state = 'succeeded';
        job.progress = 100;
      } else if (action === 'revise') {
        if (!hasOpenAi && !hasGoogle) {
          throw new HttpError(400, 'AI 수정을 위해 OPENAI_API_KEY 또는 GOOGLE_API_KEY 환경변수가 필요합니다.', 'MISSING_API_KEY');
        }
        const targetIds = job.targetIds.length ? job.targetIds : project.nodes.map(n => n.nodeId);
        const selected = project.nodes.filter(n => targetIds.includes(n.nodeId) && !n.locked);
        const llm = await generateStructuredJson({
          provider: 'auto',
          systemPrompt: '요청한 항목과 칩 지시에 맞게 선택된 컷/섹션만 최소 수정하세요. 승인 사실과 잠긴 필드는 변경하지 마세요. JSON 반환: {"updates":[{"nodeId":"","patch":{}}]}',
          userPrompt: `지시: ${body.instruction || ''}\n칩: ${(body.chips || []).join(', ')}\n대상: ${JSON.stringify(selected)}`,
          temperature: 0.3
        });
        if (Array.isArray(llm.data?.updates)) {
          for (const u of llm.data.updates) {
            const target = project.nodes.find(n => n.nodeId === u.nodeId && !n.locked);
            if (!target || !u.patch) continue;
            if (project.kind === 'detail') Object.assign(target.payload, u.patch);
            else Object.assign(target, u.patch);
          }
          project.headVersion += 1;
          project.updatedAt = new Date().toISOString();
        }
        job.provider = llm.provider;
        job.model = llm.model;
        job.resultRef = llm.data;
        job.state = 'succeeded';
        job.progress = 100;
      } else {
        throw new HttpError(400, `지원하지 않는 작업 유형입니다: ${action}`, 'UNSUPPORTED_ACTION');
      }
      job.updatedAt = new Date().toISOString();
      db.save();
      sendJson(res, job.state === 'waiting_provider' ? 202 : 200, { ok: true, job, project });
      return true;
    } catch (err) {
      job.state = 'failed';
      job.progress = 0;
      job.lastError = err.message;
      job.updatedAt = new Date().toISOString();
      db.save();
      throw err;
    }
  }

  // 11. GET /jobs/:id, POST /jobs/:id/cancel, POST /jobs/:id/retry
  const jobMatch = subPath.match(/^\/marketing\/jobs\/([^/]+)(\/cancel|\/retry)?$/);
  if (jobMatch) {
    const job = m.jobs.find(j => j.jobId === jobMatch[1] && j.workspaceId === workspaceId);
    if (!job) throw new HttpError(404, '작업을 찾을 수 없습니다.', 'JOB_NOT_FOUND');
    const tail = jobMatch[2] || '';
    if (method === 'GET' && !tail) {
      requireWorkspaceAccess(db, userId, workspaceId, 'viewer');
      sendJson(res, 200, { ok: true, job });
      return true;
    }
    if (method === 'POST' && tail === '/cancel') {
      requireWorkspaceAccess(db, userId, workspaceId, 'editor');
      job.state = 'canceled';
      job.updatedAt = new Date().toISOString();
      db.save();
      sendJson(res, 200, { ok: true, job });
      return true;
    }
    if (method === 'POST' && tail === '/retry') {
      requireWorkspaceAccess(db, userId, workspaceId, 'editor');
      job.state = 'queued';
      job.lastError = null;
      job.updatedAt = new Date().toISOString();
      db.save();
      sendJson(res, 202, { ok: true, job });
      return true;
    }
  }

  // 12. POST /projects/:id/approve
  const approveMatch = subPath.match(/^\/marketing\/projects\/([^/]+)\/approve$/);
  if (method === 'POST' && approveMatch) {
    requireWorkspaceAccess(db, userId, workspaceId, 'editor');
    const project = m.projects.find(p => p.projectId === approveMatch[1] && p.workspaceId === workspaceId);
    if (!project) throw new HttpError(404, '프로젝트를 찾을 수 없습니다.', 'PROJECT_NOT_FOUND');
    project.approvedVersion = project.headVersion;
    project.state = 'approved';
    project.updatedAt = new Date().toISOString();
    db.save();
    sendJson(res, 200, { ok: true, project });
    return true;
  }

  // 13. POST /projects/:id/export (HTML / ZIP / Webpages link / SRT / Subtitled & Clean MP4)
  const exportMatch = subPath.match(/^\/marketing\/projects\/([^/]+)\/export$/);
  if (method === 'POST' && exportMatch) {
    requireWorkspaceAccess(db, userId, workspaceId, 'editor');
    const project = m.projects.find(p => p.projectId === exportMatch[1] && p.workspaceId === workspaceId);
    if (!project) throw new HttpError(404, '프로젝트를 찾을 수 없습니다.', 'PROJECT_NOT_FOUND');
    const body = await readBody(req);
    const variant = String(body.variant || (project.kind === 'detail' ? 'html' : 'srt'));

    if (variant === 'html' || variant === 'static_html') {
      const html = buildDetailPageHtml({
        title: project.title,
        brandName: ws.brand?.name || '',
        style: project.style || 'editorial',
        accentColor: project.settings?.accentColor,
        nodes: project.nodes,
        ctaText: project.productFields?.ctaText || ws.brand?.cta || '지금 확인하기',
        ctaUrl: project.productFields?.ctaUrl || '#cta',
        renderStatic: variant === 'static_html'
      });
      const buf = Buffer.from(html, 'utf8');
      const fileName = `${project.projectId}-v${project.headVersion}.html`;
      const filePath = path.join(RENDER_DIR, fileName);
      fs.writeFileSync(filePath, buf);
      const exportId = makeId('exp');
      const rec = {
        exportId, workspaceId, projectId: project.projectId, revision: project.headVersion,
        variant, fileName, filePath, mimeType: 'text/html; charset=utf-8',
        byteSize: buf.length, checksum: sha256Hex(buf), createdAt: new Date().toISOString()
      };
      m.exports.push(rec);
      project.exports.push({ exportId, variant, fileName, createdAt: rec.createdAt });
      db.save();
      sendJson(res, 200, { ok: true, export: rec, downloadUrl: `/api/workspaces/${workspaceId}/marketing/exports/${exportId}` });
      return true;
    }

    if (variant === 'zip') {
      const html = buildDetailPageHtml({
        title: project.title,
        brandName: ws.brand?.name || '',
        style: project.style || 'editorial',
        accentColor: project.settings?.accentColor,
        nodes: project.nodes,
        ctaText: project.productFields?.ctaText || ws.brand?.cta || '지금 확인하기',
        ctaUrl: project.productFields?.ctaUrl || '#cta'
      });
      const manifest = {
        projectId: project.projectId,
        title: project.title,
        style: project.style,
        version: project.headVersion,
        sectionCount: project.nodes.length,
        exportedAt: new Date().toISOString(),
        sections: project.nodes.map((n, i) => ({
          order: i + 1,
          nodeId: n.nodeId,
          type: n.type,
          title: n.payload?.title || '',
          mediaMode: n.mediaMode || 'image'
        }))
      };
      const entries = [
        { name: 'index.html', data: html },
        { name: 'manifest.json', data: JSON.stringify(manifest, null, 2) }
      ];
      project.nodes.forEach((n, i) => {
        const prefix = `${String(i + 1).padStart(3, '0')}-${n.type}`;
        entries.push({
          name: `sections/${prefix}.json`,
          data: JSON.stringify(n, null, 2)
        });
      });
      const zipBuf = buildZipBuffer(entries);
      const fileName = `${project.projectId}-v${project.headVersion}.zip`;
      const filePath = path.join(RENDER_DIR, fileName);
      fs.writeFileSync(filePath, zipBuf);
      const exportId = makeId('exp');
      const rec = {
        exportId, workspaceId, projectId: project.projectId, revision: project.headVersion,
        variant: 'zip', fileName, filePath, mimeType: 'application/zip',
        byteSize: zipBuf.length, checksum: sha256Hex(zipBuf), createdAt: new Date().toISOString()
      };
      m.exports.push(rec);
      project.exports.push({ exportId, variant: 'zip', fileName, createdAt: rec.createdAt });
      db.save();
      sendJson(res, 200, { ok: true, export: rec, downloadUrl: `/api/workspaces/${workspaceId}/marketing/exports/${exportId}` });
      return true;
    }

    if (variant === 'srt') {
      const srt = buildSrtSubtitles(project.nodes);
      const buf = Buffer.from(srt, 'utf8');
      const fileName = `${project.projectId}-v${project.headVersion}.srt`;
      const filePath = path.join(RENDER_DIR, fileName);
      fs.writeFileSync(filePath, buf);
      const exportId = makeId('exp');
      const rec = {
        exportId, workspaceId, projectId: project.projectId, revision: project.headVersion,
        variant: 'srt', fileName, filePath, mimeType: 'text/plain; charset=utf-8',
        byteSize: buf.length, checksum: sha256Hex(buf), createdAt: new Date().toISOString()
      };
      m.exports.push(rec);
      project.exports.push({ exportId, variant: 'srt', fileName, createdAt: rec.createdAt });
      db.save();
      sendJson(res, 200, { ok: true, export: rec, downloadUrl: `/api/workspaces/${workspaceId}/marketing/exports/${exportId}` });
      return true;
    }

    if (variant === 'mp4_subtitled' || variant === 'mp4_clean') {
      const fileName = `${project.projectId}-${variant}-v${project.headVersion}.mp4`;
      const filePath = path.join(RENDER_DIR, fileName);
      const renderRes = await renderRealMp4WithFfmpeg({
        outputPath: filePath,
        aspectRatio: project.settings?.aspectRatio || '9:16',
        resolution: body.resolution || project.settings?.resolution || '720p',
        durationSec: project.settings?.durationSec || 20,
        fps: 30,
        brandColor: ws.brand?.color || '#1c1d22',
        includeAudio: true
      });
      if (!renderRes.ok) {
        throw new HttpError(501, renderRes.error, renderRes.code);
      }
      const exportId = makeId('exp');
      const rec = {
        exportId, workspaceId, projectId: project.projectId, revision: project.headVersion,
        variant, fileName, filePath, mimeType: 'video/mp4',
        byteSize: renderRes.byteSize, checksum: renderRes.sha256,
        mediaInfo: renderRes, createdAt: new Date().toISOString()
      };
      m.exports.push(rec);
      project.exports.push({ exportId, variant, fileName, createdAt: rec.createdAt });
      db.save();
      sendJson(res, 200, { ok: true, export: rec, downloadUrl: `/api/workspaces/${workspaceId}/marketing/exports/${exportId}` });
      return true;
    }

    throw new HttpError(400, `지원하지 않는 내보내기 형식입니다: ${variant}`, 'UNSUPPORTED_EXPORT');
  }

  // 14. GET /exports/:id (file download)
  const expGetMatch = subPath.match(/^\/marketing\/exports\/([^/]+)$/);
  if (method === 'GET' && expGetMatch) {
    requireWorkspaceAccess(db, userId, workspaceId, 'viewer');
    const rec = m.exports.find(e => e.exportId === expGetMatch[1] && e.workspaceId === workspaceId);
    if (!rec) throw new HttpError(404, '내보내기 파일을 찾을 수 없습니다.', 'EXPORT_NOT_FOUND');
    if (!fs.existsSync(rec.filePath)) throw new HttpError(404, '저장된 파일이 존재하지 않습니다.', 'FILE_MISSING');
    const data = fs.readFileSync(rec.filePath);
    res.writeHead(200, {
      'Content-Type': rec.mimeType || 'application/octet-stream',
      'Content-Disposition': `attachment; filename="${rec.fileName}"`,
      'Content-Length': data.length,
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff'
    });
    res.end(data);
    return true;
  }

  return false;
}
