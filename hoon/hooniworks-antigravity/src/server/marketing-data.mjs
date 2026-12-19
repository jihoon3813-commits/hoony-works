import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.join(__dirname, 'data');

function loadJson(name, fallback) {
  try {
    return JSON.parse(fs.readFileSync(path.join(DATA_DIR, name), 'utf8'));
  } catch {
    return fallback;
  }
}

export const DETAIL_STYLE = loadJson('detail-style.json', { version: '1.1', output: { allowedStyles: ['modern', 'editorial'] } });
export const INDUSTRIES = loadJson('industries.json', []);
export const SECTION_TYPES = loadJson('section-types.json', ['hero', 'problem', 'solution', 'story', 'summary', 'point', 'detail', 'comparison', 'choices', 'price', 'scene', 'howto', 'process', 'tips', 'review', 'proof', 'spec', 'policy', 'faq', 'custom', 'cta']);
export const PAGE_RECIPES = loadJson('page-recipes.json', []);
export const VIDEO_RECIPES = loadJson('video-recipes.json', []);

// Enriched detail-page gallery samples (self-authored design seeds, zero bbanana.ai assets)
export const DETAIL_SAMPLES = PAGE_RECIPES.map((r, i) => {
  const style = r.style || (i % 2 === 0 ? 'modern' : 'editorial');
  const accent = style === 'modern'
    ? ['#f29a1f', '#3d7bfa', '#1b9c85', '#e5566d', '#7c5dfa', '#22242a'][i % 6]
    : ['#7fb7c4', '#b08968', '#5e7f6d', '#8e6b7c', '#6c7a89', '#9b7b56'][i % 6];
  return {
    id: r.id || `page-sample-${i + 1}`,
    sampleVersion: '1.0',
    layoutVersion: DETAIL_STYLE.version || '1.1',
    title: r.title || r.name || `샘플 ${i + 1}`,
    subtitle: r.subtitle || r.summary || r.audience || '모바일 세로형 상세페이지 구성',
    style,
    type: r.type || (r.category?.includes('서비스') ? 'service' : 'product'),
    industry: r.industry || INDUSTRIES[i % INDUSTRIES.length]?.label || '기타',
    heroVariant: style === 'modern' ? 'large_product' : 'story_photo',
    accentColor: accent,
    kicker: (r.industry || 'FEATURE').toUpperCase(),
    recipe: r,
    orderedBlocks: Array.isArray(r.slots || r.orderedBlocks) ? (r.slots || r.orderedBlocks) : ['hero', 'problem', 'story', 'summary', 'point', 'detail', 'faq', 'spec', 'cta'],
    isDesignSeed: true,
    verifiedMedia: false
  };
});

// Enriched video gallery samples (30 self-authored recipes, zero bbanana.ai assets)
export const VIDEO_SAMPLES = VIDEO_RECIPES.map((r, i) => ({
  id: r.id || `video-recipe-${i + 1}`,
  title: r.title || r.name || `광고 연출 ${i + 1}`,
  subtitle: r.hook || r.summary || r.opening || 'TVC급 시나리오 구성',
  type: r.type || (i % 2 === 0 ? 'product' : 'service'),
  industry: r.industry || INDUSTRIES[i % INDUSTRIES.length]?.label || '기타',
  durationSec: Number(r.durationSec) || 20,
  aspectRatio: r.aspectRatio || '9:16',
  mood: r.mood || '신뢰',
  speechMode: r.speechMode || '내레이션만',
  recipe: r,
  isDesignSeed: true,
  verifiedMedia: false
}));

// Default AI model presets (user-selectable, zero scraped bbanana.ai portraits)
export const AI_MODEL_PRESETS = [
  { id: 'none', name: '인물 없음 (제품 중심)', gender: 'all', style: '제품·장면 집중' },
  { id: 'hw-f-01', name: '서연 · 밝은 라이프스타일', gender: 'female', style: '20~30대 캐주얼' },
  { id: 'hw-f-02', name: '지민 · 카페·뷰티 에디토리얼', gender: 'female', style: '차분한 프리미엄' },
  { id: 'hw-f-03', name: '하은 · 주방·리빙 호스트', gender: 'female', style: '따뜻한 일상' },
  { id: 'hw-m-01', name: '도윤 · 모던 비즈니스', gender: 'male', style: '30~40대 신뢰감' },
  { id: 'hw-m-02', name: '민준 · 테크·가전 리뷰어', gender: 'male', style: '명쾌한 설명형' },
  { id: 'hw-m-03', name: '현우 · 카페 사장·장인', gender: 'male', style: '현장감 있는 시연' }
];

export function filterTemplates({ kind = 'detail', industry = '', type = '', style = '', q = '' }) {
  const ql = String(q || '').trim().toLowerCase();
  if (kind === 'video') {
    const items = VIDEO_SAMPLES.filter(t => {
      if (type && type !== 'all' && type !== '전체' && t.type !== type) return false;
      if (industry && industry !== 'all' && industry !== '모든 업종' && t.industry !== industry) return false;
      if (ql && !`${t.title} ${t.subtitle} ${t.industry}`.toLowerCase().includes(ql)) return false;
      return true;
    });
    const industryCounts = {};
    for (const s of VIDEO_SAMPLES) {
      if (type && type !== 'all' && type !== '전체' && s.type !== type) continue;
      industryCounts[s.industry] = (industryCounts[s.industry] || 0) + 1;
    }
    return {
      kind: 'video',
      total: items.length,
      totalAll: VIDEO_SAMPLES.length,
      productCount: VIDEO_SAMPLES.filter(s => s.type === 'product').length,
      serviceCount: VIDEO_SAMPLES.filter(s => s.type === 'service').length,
      industries: INDUSTRIES.map(ind => ({ label: ind.label, count: industryCounts[ind.label] || 0 })),
      items
    };
  }

  const items = DETAIL_SAMPLES.filter(t => {
    if (style && style !== 'all' && style !== '전체' && t.style !== style) return false;
    if (type && type !== 'all' && type !== '전체' && t.type !== type) return false;
    if (industry && industry !== 'all' && industry !== '모든 업종' && t.industry !== industry) return false;
    if (ql && !`${t.title} ${t.subtitle} ${t.industry}`.toLowerCase().includes(ql)) return false;
    return true;
  });
  return {
    kind: 'detail',
    total: items.length,
    totalAll: DETAIL_SAMPLES.length,
    modernCount: DETAIL_SAMPLES.filter(s => s.style === 'modern').length,
    editorialCount: DETAIL_SAMPLES.filter(s => s.style === 'editorial').length,
    styleSpec: DETAIL_STYLE,
    industries: INDUSTRIES.map(ind => ({ label: ind.label, count: DETAIL_SAMPLES.filter(s => s.industry === ind.label).length })),
    items
  };
}
