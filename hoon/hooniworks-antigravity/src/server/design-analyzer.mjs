import dns from 'node:dns/promises';
import net from 'node:net';
import { HttpError } from './security.mjs';
import { normalizeProductUrl } from './product-importer.mjs';
import { generateStructuredJson } from './providers.mjs';
import { getApiKey } from './config.mjs';

const MAX_REDIRECTS = 3;
const FETCH_TIMEOUT_MS = 10000;
const MAX_BYTES = 5 * 1024 * 1024;

function isPrivateIp(ip) {
  if (!ip) return true;
  if (net.isIPv4(ip)) {
    const [a, b] = ip.split('.').map(Number);
    return a === 10 || a === 127 || a === 0 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127);
  }
  if (net.isIPv6(ip)) {
    const l = ip.toLowerCase();
    return l === '::1' || l === '::' || l.startsWith('fc') || l.startsWith('fd') || l.startsWith('fe80:') || (l.startsWith('::ffff:') && isPrivateIp(l.slice(7)));
  }
  return true;
}

async function safeFetchText(startUrl) {
  let currentUrl = normalizeProductUrl(startUrl);
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    const parsed = new URL(currentUrl);
    if (!net.isIP(parsed.hostname)) {
      const records = await dns.lookup(parsed.hostname, { all: true, verbatim: true });
      if (!records?.length || records.some(r => isPrivateIp(r.address))) {
        throw new HttpError(403, '내부망 주소는 분석할 수 없습니다.', 'SSRF_BLOCKED');
      }
    } else if (isPrivateIp(parsed.hostname)) {
      throw new HttpError(403, '사설 IP 주소는 분석할 수 없습니다.', 'SSRF_BLOCKED');
    }
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), FETCH_TIMEOUT_MS);
    let resp;
    try {
      resp = await fetch(currentUrl, {
        method: 'GET',
        redirect: 'manual',
        signal: ctrl.signal,
        headers: {
          'User-Agent': 'Mozilla/5.0 (compatible; HooniWorksDesignAnalyzer/1.0)',
          'Accept': 'text/html,text/css,*/*;q=0.5',
          'Accept-Language': 'ko-KR,ko;q=0.9,en;q=0.7'
        }
      });
    } catch (err) {
      clearTimeout(timer);
      throw new HttpError(502, `참고 URL 연결 실패: ${err?.name === 'AbortError' ? '응답 시간 초과' : err.message}`, 'DESIGN_FETCH_FAILED');
    }
    clearTimeout(timer);
    if ([301, 302, 303, 307, 308].includes(resp.status)) {
      const loc = resp.headers.get('location');
      if (!loc) throw new HttpError(502, '리디렉션 주소가 비어 있습니다.', 'INVALID_REDIRECT');
      currentUrl = normalizeProductUrl(new URL(loc, currentUrl).toString());
      continue;
    }
    if (!resp.ok) throw new HttpError(422, `참고 페이지 접근 실패 (HTTP ${resp.status}).`, 'DESIGN_HTTP_ERROR');
    const buf = Buffer.from(await resp.arrayBuffer());
    if (buf.length > MAX_BYTES) throw new HttpError(413, '참고 페이지 용량 제한(5MB)을 초과했습니다.', 'HTML_TOO_LARGE');
    return { finalUrl: currentUrl, text: buf.toString('utf8') };
  }
  throw new HttpError(422, '리디렉션 횟수 제한을 초과했습니다.', 'TOO_MANY_REDIRECTS');
}

function validHex(c) {
  return /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(String(c || '').trim()) ? String(c).trim() : null;
}

function expandHex(c) {
  const h = validHex(c);
  if (!h) return null;
  if (h.length === 4) return `#${h[1]}${h[1]}${h[2]}${h[2]}${h[3]}${h[3]}`.toLowerCase();
  return h.toLowerCase();
}

function hexBrightness(hex) {
  const h = expandHex(hex);
  if (!h) return 128;
  const r = parseInt(h.slice(1, 3), 16);
  const g = parseInt(h.slice(3, 5), 16);
  const b = parseInt(h.slice(5, 7), 16);
  return (r * 299 + g * 587 + b * 114) / 1000;
}

function extractCssVars(text) {
  const vars = {};
  const re = /--([a-z0-9_-]+)\s*:\s*(#[0-9a-f]{3,6})\b/gi;
  let m;
  while ((m = re.exec(text))) {
    const k = m[1].toLowerCase();
    if (!vars[k]) vars[k] = expandHex(m[2]);
  }
  return vars;
}

function extractTailwindColors(text) {
  const counts = {};
  const re = /(?:bg|text|border|from|to)-\[(#[0-9a-f]{3,6})\]/gi;
  let m;
  while ((m = re.exec(text))) {
    const hex = expandHex(m[1]);
    if (hex) counts[hex] = (counts[hex] || 0) + 1;
  }
  const styleRe = /(?:background(?:-color)?|color|border-color)\s*:\s*(#[0-9a-f]{3,6})\b/gi;
  while ((m = styleRe.exec(text))) {
    const hex = expandHex(m[1]);
    if (hex) counts[hex] = (counts[hex] || 0) + 1;
  }
  return Object.entries(counts)
    .sort((a, b) => b[1] - a[1])
    .map(([hex]) => hex);
}

function extractSectionCues(html) {
  const cues = [];
  const secRe = /<section([^>]*)>([\s\S]*?)<\/section>/gi;
  let m;
  while ((m = secRe.exec(html)) && cues.length < 28) {
    const attrs = m[1] || '';
    const inner = m[2] || '';
    const idMatch = attrs.match(/\bid=["']([^"']+)["']/i);
    const clsMatch = attrs.match(/\bclass=["']([^"']+)["']/i);
    const hMatch = inner.match(/<h[1-3][^>]*>([\s\S]*?)<\/h[1-3]>/i);
    const labelMatch = inner.match(/class=["'][^"']*(?:lab|eyebrow|kicker|tracking-)[^"']*["'][^>]*>([\s\S]*?)<\/[^>]+>/i);
    const clean = s => String(s || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60);
    const hasTable = /<table/i.test(inner);
    const hasGrid = /grid-cols-|g2|metric/i.test(inner);
    cues.push({
      id: idMatch?.[1] || '',
      cls: (clsMatch?.[1] || '').slice(0, 80),
      label: clean(labelMatch?.[1]),
      heading: clean(hMatch?.[1]),
      hasTable,
      hasGrid
    });
  }
  return cues;
}

function mapCueToBlockType(cue, index, total) {
  if (index === 0) return 'hero';
  if (index === total - 1) return 'cta';
  const hay = `${cue.id} ${cue.cls} ${cue.label} ${cue.heading}`.toLowerCase();
  if (/s03|problem|고민|걱정|pain/.test(hay)) return 'problem';
  if (/s04|story|스토리|브랜드/.test(hay)) return 'story';
  if (/s05|glance|benefit|핵심 혜택|요약|3 point/.test(hay)) return 'summary';
  if (/s09|compare|비교|plan|플랜|구좌|요금|할인/.test(hay)) return 'comparison';
  if (/howto|step|방법|이용|절차|진행|timeline|full care/.test(hay)) return 'howto';
  if (/faq|질문/.test(hay)) return 'faq';
  if (/spec|정보|고지|유의|상세 정보|규격/.test(hay)) return 'spec';
  if (/detail|디테일|자세히|서비스|hybrid|하이브리드|membership|멤버십/.test(hay)) return 'detail';
  if (/scene|순간|함께|일상|gift|선물/.test(hay)) return 'scene';
  if (/s02|intro|소개/.test(hay)) return 'intro';
  if (cue.hasTable) return 'comparison';
  return 'point';
}

/**
 * Safely analyzes a reference URL's visual design DNA (colors, fonts, typography hierarchy,
 * stage width, and section flow blueprint) without copying any source brand text/images.
 */
export async function analyzeReferenceDesign(rawUrl) {
  const { finalUrl, text: mainHtml } = await safeFetchText(rawUrl);
  let targetHtml = mainHtml;
  let embeddedUrl = null;

  // Detect embedded same-origin detail iframe (e.g. bbanana.ai HTML embedded via iframe like /landing/...detail.html)
  const iframeMatch = mainHtml.match(/<iframe[^>]+src=["']([^"']+\.html[^"']*)["']/i)
    || mainHtml.match(/["'](\/landing\/[^"']+\.html)["']/i);
  if (iframeMatch?.[1]) {
    try {
      const candidate = new URL(iframeMatch[1], finalUrl).toString();
      if (new URL(candidate).origin === new URL(finalUrl).origin) {
        const sub = await safeFetchText(candidate);
        if (sub.text.length > 1000) {
          targetHtml = sub.text;
          embeddedUrl = sub.finalUrl;
        }
      }
    } catch {}
  }

  const vars = extractCssVars(targetHtml);
  const topHex = extractTailwindColors(targetHtml);
  const cues = extractSectionCues(targetHtml);

  // Detect font family
  let fontFamily = 'Pretendard';
  if (/Noto\s*Sans\s*KR/i.test(targetHtml) && !/Pretendard/i.test(targetHtml)) fontFamily = 'Noto Sans KR';
  else if (/GmarketSans/i.test(targetHtml)) fontFamily = 'GmarketSans';
  else if (/NanumSquare/i.test(targetHtml)) fontFamily = 'NanumSquare';

  // Detect dual-weight editorial (300 + 900) vs uniform bold modern
  const hasDualWeight = /font-weight\s*:\s*300/i.test(targetHtml) && /font-weight\s*:\s*(?:800|900)/i.test(targetHtml);
  const isWarm = Boolean(vars.bg && /^#[ef][0-9a-f][de][0-9a-f]/i.test(vars.bg)) || topHex.some(h => /^#(f6efe4|e9dfd1|fbfaf6|f3f1ea|c8a96a|2b2119)$/.test(h));
  const baseStyle = (hasDualWeight || isWarm) ? 'editorial' : 'modern';

  // Detect stage width
  let stageWidth = 860;
  const wMatch = targetHtml.match(/max-w-\[(\d{3,4})px\]|max-width\s*:\s*(\d{3,4})px/i);
  if (wMatch) {
    const w = Number(wMatch[1] || wMatch[2]);
    if (w >= 640 && w <= 960) stageWidth = w;
  }

  // Classify extracted colors into light/dark/accent
  const lightColors = topHex.filter(h => hexBrightness(h) > 215);
  const darkColors = topHex.filter(h => hexBrightness(h) < 75);
  const midAccentColors = topHex.filter(h => {
    const b = hexBrightness(h);
    return b >= 65 && b <= 215;
  });

  const defaultEd = {
    outer: '#e9dfd1', bg: '#f6efe4', bg2: '#eee3d3', panel: '#fbf6ee', line: '#dccfbc',
    fg: '#2b2119', muted: '#76675a', acc: '#c8a96a', accText: '#74623d', gold: '#c8a96a',
    deepBg: '#22382b', invBg: '#2b2119', ctaBg: '#c8a96a', ctaFg: '#211912'
  };
  const defaultMd = {
    outer: '#eef3fa', bg: '#ffffff', bg2: '#f4f7fb', panel: '#ffffff', line: '#dbe4f0',
    fg: '#0f172a', muted: '#475569', acc: '#2563eb', accText: '#1d4ed8', gold: '#f5c451',
    deepBg: '#13294b', invBg: '#0f172a', ctaBg: '#2563eb', ctaFg: '#ffffff'
  };
  const basePal = baseStyle === 'editorial' ? defaultEd : defaultMd;

  let palette = {
    outer: vars.outer || lightColors[2] || basePal.outer,
    bg: vars.bg || lightColors[0] || basePal.bg,
    bg2: vars.bg2 || lightColors[1] || basePal.bg2,
    panel: vars.panel || lightColors[0] || basePal.panel,
    line: vars.line || basePal.line,
    fg: vars.fg || darkColors[0] || basePal.fg,
    muted: vars.muted || basePal.muted,
    acc: vars.acc || midAccentColors[0] || basePal.acc,
    accText: vars['acc-text'] || midAccentColors[0] || basePal.accText,
    gold: vars.gold || vars.acc || basePal.gold,
    deepBg: darkColors[1] || basePal.deepBg,
    invBg: darkColors[0] || basePal.invBg,
    ctaBg: vars.acc || midAccentColors[0] || basePal.ctaBg,
    ctaFg: hexBrightness(vars.acc || midAccentColors[0] || basePal.ctaBg) > 155 ? '#1c1610' : '#ffffff'
  };

  let sectionBlueprint = cues.length >= 4
    ? cues.map((c, i) => mapCueToBlockType(c, i, cues.length))
    : (baseStyle === 'editorial'
        ? ['hero', 'intro', 'problem', 'story', 'summary', 'point', 'howto', 'comparison', 'detail', 'faq', 'spec', 'cta']
        : ['hero', 'summary', 'comparison', 'point', 'detail', 'howto', 'spec', 'cta']);

  // Deduplicate consecutive identical non-point blocks and ensure hero first / cta last
  sectionBlueprint[0] = 'hero';
  sectionBlueprint[sectionBlueprint.length - 1] = 'cta';

  let designNotes = `${baseStyle === 'editorial' ? '에디토리얼(이중 굵기·스토리형)' : '모던(신뢰감·카탈로그형)'} · ${stageWidth}px 캔버스 · ${fontFamily} · ${sectionBlueprint.length}개 섹션 리듬`;

  // Optional AI polish of extracted palette & structure (strictly from CSS/DOM metadata, zero brand copying)
  if (getApiKey('OpenAI') || getApiKey('Google')) {
    try {
      const llm = await generateStructuredJson({
        provider: 'auto',
        systemPrompt: '당신은 웹 상세페이지 디자인 시스템 분석가입니다. 추출된 색상 코드, 폰트, 섹션 단서만 보고 디자인 프로필 JSON을 정제하세요. 원본 회사의 상호·상품명·문구는 절대 포함하지 마세요. JSON: {"baseStyle":"editorial|modern","stageWidth":860,"dualWeight":true,"summary":"한줄 디자인 특징 요약","palette":{"outer":"#...","bg":"#...","bg2":"#...","panel":"#...","line":"#...","fg":"#...","muted":"#...","acc":"#...","accText":"#...","gold":"#...","deepBg":"#...","invBg":"#...","ctaBg":"#...","ctaFg":"#..."},"sectionBlueprint":["hero","intro","problem","story","summary","point","howto","comparison","detail","faq","spec","cta"]}',
        userPrompt: `추출된 CSS 변수: ${JSON.stringify(vars)}\n상위 색상: ${JSON.stringify(topHex.slice(0, 14))}\n감지 폰트: ${fontFamily}\n이중 굵기(300/900): ${hasDualWeight}\n캔버스 폭: ${stageWidth}px\n감지 섹션 흐름(${sectionBlueprint.length}개): ${JSON.stringify(sectionBlueprint)}\n감지 섹션 라벨(참고용): ${JSON.stringify(cues.map(c => c.label || c.id).filter(Boolean).slice(0, 20))}`
      });
      const d = llm.data || {};
      if (d.palette && typeof d.palette === 'object') {
        for (const k of Object.keys(palette)) {
          const valid = expandHex(d.palette[k]);
          if (valid) palette[k] = valid;
        }
      }
      if (Array.isArray(d.sectionBlueprint) && d.sectionBlueprint.length >= 5) {
        const allowed = new Set(['hero', 'intro', 'problem', 'story', 'summary', 'point', 'detail', 'comparison', 'price', 'scene', 'howto', 'process', 'faq', 'spec', 'policy', 'cta']);
        const cleanBp = d.sectionBlueprint.filter(t => allowed.has(t)).slice(0, 24);
        if (cleanBp.length >= 5) {
          cleanBp[0] = 'hero';
          cleanBp[cleanBp.length - 1] = 'cta';
          sectionBlueprint = cleanBp;
        }
      }
      if (d.summary) designNotes = String(d.summary).slice(0, 140);
    } catch {}
  }

  return {
    ok: true,
    referenceUrl: finalUrl,
    embeddedUrl,
    designProfile: {
      sourceUrl: finalUrl,
      baseStyle,
      stageWidth,
      fontFamily,
      dualWeight: hasDualWeight || baseStyle === 'editorial',
      palette,
      sectionBlueprint,
      summary: designNotes,
      analyzedAt: new Date().toISOString()
    }
  };
}

/**
 * Analyzes a reference design screenshot / Behance / Pinterest image via Vision AI
 * to extract exact color palette, typography feel, and section layout blueprint.
 * Works even for sites that block HTTP fetches (HTTP 403: Behance, Pinterest, Smartstore, etc.).
 */
export async function analyzeReferenceDesignImage(imageDataUrl, sourceHint = '') {
  const raw = String(imageDataUrl || '').trim();
  const match = raw.match(/^data:(image\/(?:png|jpeg|jpg|webp));base64,([A-Za-z0-9+/=]+)$/i);
  if (!match) {
    throw new HttpError(400, 'PNG, JPG 또는 WEBP 형식의 참고 디자인 이미지를 올려 주세요.', 'INVALID_IMAGE_DATA');
  }
  const mimeType = match[1].toLowerCase() === 'image/jpg' ? 'image/jpeg' : match[1].toLowerCase();
  const base64Data = match[2];
  if (!getApiKey('OpenAI') && !getApiKey('Google')) {
    throw new HttpError(400, '참고 이미지 디자인 분석을 위해 OpenAI 또는 Google API 키가 필요합니다.', 'MISSING_API_KEY');
  }

  const llm = await generateStructuredJson({
    provider: 'auto',
    images: [{ mimeType, data: base64Data }],
    systemPrompt: `당신은 대한민국 최상위 UI/UX 아트 디렉터입니다. 첨부된 참고 랜딩/상세페이지 디자인 시안 이미지에서 오직 시각적 디자인 DNA(색상 팔레트, 타이포 분위기, 섹션 리듬)만 추출하세요. 원본 이미지의 상호·상품명·문구·인물은 절대 복사하지 마세요.
반드시 아래 JSON 형식만 반환하세요:
{
  "baseStyle": "editorial" 또는 "modern",
  "stageWidth": 860 또는 760,
  "fontFamily": "Pretendard",
  "dualWeight": true 또는 false,
  "summary": "이 디자인의 색감·타이포·분위기 한 줄 요약 (한국어)",
  "palette": {
    "outer": "#hex (바깥 배경)",
    "bg": "#hex (주 섹션 배경)",
    "bg2": "#hex (교차 섹션 배경)",
    "panel": "#hex (카드 표면색)",
    "line": "#hex (테두리 선색)",
    "fg": "#hex (주 본문 글자색)",
    "muted": "#hex (보조 설명 글자색)",
    "acc": "#hex (메인 포인트 색상)",
    "accText": "#hex (가독성 좋은 포인트 텍스트색)",
    "gold": "#hex (하이라이트 강조색)",
    "deepBg": "#hex (어두운 포인트 배너 배경)",
    "invBg": "#hex (다크 반전 섹션 배경)",
    "ctaBg": "#hex (CTA 버튼 배경색)",
    "ctaFg": "#hex (CTA 버튼 글자색)"
  },
  "sectionBlueprint": ["hero","intro","problem","story","summary","point","howto","comparison","detail","faq","spec","cta"]
}`,
    userPrompt: `이 참고 디자인 이미지의 실제 색감(배경색, 다크 섹션색, 포인트 컬러, 버튼색)과 레이아웃 흐름을 정밀하게 추출해 주세요.${sourceHint ? ` (참고 출처 메모: ${sourceHint.slice(0, 120)})` : ''}`
  });

  const d = llm.data || {};
  const baseStyle = d.baseStyle === 'modern' ? 'modern' : 'editorial';
  const defaultPal = baseStyle === 'editorial'
    ? {
        outer: '#e9dfd1', bg: '#f6efe4', bg2: '#eee3d3', panel: '#fbf6ee', line: '#dccfbc',
        fg: '#2b2119', muted: '#76675a', acc: '#c8a96a', accText: '#74623d', gold: '#c8a96a',
        deepBg: '#22382b', invBg: '#2b2119', ctaBg: '#c8a96a', ctaFg: '#211912'
      }
    : {
        outer: '#eef3fa', bg: '#ffffff', bg2: '#f4f7fb', panel: '#ffffff', line: '#dbe4f0',
        fg: '#0f172a', muted: '#475569', acc: '#2563eb', accText: '#1d4ed8', gold: '#f5c451',
        deepBg: '#13294b', invBg: '#0f172a', ctaBg: '#2563eb', ctaFg: '#ffffff'
      };
  const palette = { ...defaultPal };
  if (d.palette && typeof d.palette === 'object') {
    for (const k of Object.keys(palette)) {
      const valid = expandHex(d.palette[k]);
      if (valid) palette[k] = valid;
    }
  }
  const allowed = new Set(['hero', 'intro', 'problem', 'story', 'summary', 'point', 'detail', 'comparison', 'price', 'scene', 'howto', 'process', 'faq', 'spec', 'policy', 'cta']);
  let sectionBlueprint = Array.isArray(d.sectionBlueprint) ? d.sectionBlueprint.filter(t => allowed.has(t)).slice(0, 20) : [];
  if (sectionBlueprint.length < 5) {
    sectionBlueprint = ['hero', 'intro', 'problem', 'story', 'summary', 'point', 'howto', 'comparison', 'detail', 'faq', 'spec', 'cta'];
  }
  sectionBlueprint[0] = 'hero';
  sectionBlueprint[sectionBlueprint.length - 1] = 'cta';

  return {
    ok: true,
    sourceType: 'image',
    provider: llm.provider,
    model: llm.model,
    designProfile: {
      sourceUrl: sourceHint || 'uploaded-reference-image',
      baseStyle,
      stageWidth: Number(d.stageWidth) >= 640 && Number(d.stageWidth) <= 960 ? Number(d.stageWidth) : 860,
      fontFamily: d.fontFamily || 'Pretendard',
      dualWeight: d.dualWeight !== undefined ? Boolean(d.dualWeight) : baseStyle === 'editorial',
      palette,
      sectionBlueprint,
      summary: String(d.summary || '업로드한 참고 이미지에서 추출한 맞춤 디자인').slice(0, 140),
      analyzedAt: new Date().toISOString()
    }
  };
}
