import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const ROOT_DIR = path.resolve(__dirname, '../..');
export const DIST_DIR = path.join(ROOT_DIR, 'dist');

const isServerless = Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME);
const runtimeBaseDir = isServerless ? path.join(os.tmpdir(), 'hooniworks-runtime') : ROOT_DIR;

export const DATA_DIR = process.env.HOONI_DATA_DIR || path.join(runtimeBaseDir, 'local-data');
export const UPLOADS_DIR = process.env.HOONI_UPLOADS_DIR || path.join(runtimeBaseDir, 'uploads');
export const RENDER_DIR = process.env.HOONI_RENDER_DIR || path.join(runtimeBaseDir, 'render-output');

// Convex Dual Deployment Configuration: Development (311) vs Production (248)
export const CONVEX_DEV_URL = 'https://zealous-ferret-311.convex.cloud';
export const CONVEX_PROD_URL = 'https://bold-labrador-248.convex.cloud';
export const IS_PRODUCTION = process.env.VERCEL_ENV === 'production' || process.env.NODE_ENV === 'production' || (process.env.VERCEL === '1' && process.env.VERCEL_ENV !== 'preview');
export const DEFAULT_CONVEX_URL = process.env.CONVEX_URL || (IS_PRODUCTION ? CONVEX_PROD_URL : CONVEX_DEV_URL);

for (const dir of [DATA_DIR, UPLOADS_DIR, RENDER_DIR]) {
  fs.mkdirSync(dir, { recursive: true });
}

// Load .env if present on server (never exposed to browser)
const envPath = path.join(ROOT_DIR, '.env');
const serverEnv = { ...process.env };
if (fs.existsSync(envPath)) {
  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq > 0) {
      const key = trimmed.slice(0, eq).trim();
      const val = trimmed.slice(eq + 1).trim().replace(/^['"]|['"]$/g, '');
      if (!(key in serverEnv)) serverEnv[key] = val;
    }
  }
}

// Secret encryption key management (never logged or sent to client)
const secretKeyFile = path.join(DATA_DIR, '.secret-key');
function getEncryptionKey() {
  if (serverEnv.TOKEN_ENCRYPTION_KEY && serverEnv.TOKEN_ENCRYPTION_KEY.length >= 32) {
    return crypto.createHash('sha256').update(serverEnv.TOKEN_ENCRYPTION_KEY).digest();
  }
  if (fs.existsSync(secretKeyFile)) {
    return Buffer.from(fs.readFileSync(secretKeyFile, 'utf8').trim(), 'hex');
  }
  const generated = crypto.randomBytes(32);
  fs.writeFileSync(secretKeyFile, generated.toString('hex'), { mode: 0o600 });
  return generated;
}

const ENCRYPTION_KEY = getEncryptionKey();

export function encryptSecret(plainText) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', ENCRYPTION_KEY, iv);
  const encrypted = Buffer.concat([cipher.update(String(plainText), 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString('hex')}:${tag.toString('hex')}:${encrypted.toString('hex')}`;
}

export function decryptSecret(cipherText) {
  const [ivHex, tagHex, dataHex] = String(cipherText).split(':');
  if (!ivHex || !tagHex || !dataHex) throw new Error('Invalid secret payload');
  const decipher = crypto.createDecipheriv('aes-256-gcm', ENCRYPTION_KEY, Buffer.from(ivHex, 'hex'));
  decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
  return Buffer.concat([decipher.update(Buffer.from(dataHex, 'hex')), decipher.final()]).toString('utf8');
}

export function signStatePayload(payloadObj) {
  const data = Buffer.from(JSON.stringify(payloadObj), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', ENCRYPTION_KEY).update(data).digest('base64url');
  return `${data}.${sig}`;
}

export function verifyStatePayload(token) {
  const [data, sig] = String(token || '').split('.');
  if (!data || !sig) throw new Error('유효하지 않은 OAuth state 서명입니다.');
  const expected = crypto.createHmac('sha256', ENCRYPTION_KEY).update(data).digest('base64url');
  if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) {
    throw new Error('OAuth state 서명 검증에 실패했습니다.');
  }
  const parsed = JSON.parse(Buffer.from(data, 'base64url').toString('utf8'));
  if (parsed.expiresAt && Date.now() > parsed.expiresAt) {
    throw new Error('OAuth 인증 요청 시간이 만료되었습니다.');
  }
  return parsed;
}

// Encrypted admin API key store (AES-256-GCM, never returns plaintext to browser)
const adminKeysFile = path.join(DATA_DIR, '.api-keys.enc.json');
let adminKeysCache = null;

function readAdminKeysFile() {
  if (adminKeysCache) return adminKeysCache;
  try {
    if (fs.existsSync(adminKeysFile)) {
      adminKeysCache = JSON.parse(fs.readFileSync(adminKeysFile, 'utf8'));
      return adminKeysCache;
    }
  } catch {}
  adminKeysCache = {};
  return adminKeysCache;
}

function writeAdminKeysFile(obj) {
  adminKeysCache = obj;
  fs.writeFileSync(adminKeysFile, JSON.stringify(obj, null, 2), { mode: 0o600 });
}

function maskKey(k) {
  const s = String(k || '');
  if (!s) return '';
  if (s.length <= 10) return '••••••';
  return `${s.slice(0, 5)}…${s.slice(-4)}`;
}

export function setAdminApiKey(provider, plainKey) {
  const p = provider === 'Google' ? 'Google' : provider === 'OpenAI' ? 'OpenAI' : null;
  if (!p) throw new Error('지원하지 않는 공급자입니다.');
  const trimmed = String(plainKey || '').trim();
  if (!trimmed) throw new Error('API 키를 입력해 주세요.');
  const store = readAdminKeysFile();
  store[p] = {
    cipher: encryptSecret(trimmed),
    masked: maskKey(trimmed),
    updatedAt: new Date().toISOString(),
    verifiedAt: null,
    lastStatus: 'saved_unverified',
    lastError: null
  };
  writeAdminKeysFile(store);
  return { provider: p, masked: store[p].masked, source: 'admin', updatedAt: store[p].updatedAt };
}

export function clearAdminApiKey(provider) {
  const p = provider === 'Google' ? 'Google' : provider === 'OpenAI' ? 'OpenAI' : null;
  if (!p) throw new Error('지원하지 않는 공급자입니다.');
  const store = readAdminKeysFile();
  if (store[p]) {
    delete store[p].cipher;
    delete store[p].masked;
    delete store[p].verifiedAt;
    store[p].lastStatus = 'unconfigured';
  }
  writeAdminKeysFile(store);
  return { provider: p, cleared: true };
}

export function setAdminModels(provider, models = {}) {
  const p = provider === 'Google' ? 'Google' : provider === 'OpenAI' ? 'OpenAI' : null;
  if (!p) throw new Error('지원하지 않는 공급자입니다.');
  const store = readAdminKeysFile();
  store[p] = store[p] || {};
  const allowed = p === 'OpenAI'
    ? ['textModel', 'imageModel', 'voiceModel']
    : ['textModel', 'imageModel', 'videoModel', 'voiceModel'];
  const next = { ...(store[p].models || {}) };
  for (const key of allowed) {
    if (key in models) {
      const val = String(models[key] || '').trim();
      if (val) next[key] = val.slice(0, 80);
      else delete next[key];
    }
  }
  store[p].models = next;
  store[p].modelsUpdatedAt = new Date().toISOString();
  writeAdminKeysFile(store);
  return { provider: p, models: next, updatedAt: store[p].modelsUpdatedAt };
}

export function getAdminModels(provider) {
  const p = provider === 'Google' ? 'Google' : provider === 'OpenAI' ? 'OpenAI' : null;
  if (!p) return {};
  return readAdminKeysFile()[p]?.models || {};
}

export function recordProviderVerification(provider, { ok, error = null, models = [], latencyMs = null }) {
  const p = provider === 'Google' ? 'Google' : provider === 'OpenAI' ? 'OpenAI' : null;
  if (!p) return;
  const store = readAdminKeysFile();
  if (!store[p]) store[p] = {};
  store[p].verifiedAt = ok ? new Date().toISOString() : store[p].verifiedAt || null;
  store[p].lastStatus = ok ? 'verified' : 'error';
  store[p].lastError = ok ? null : String(error || '연결 실패').slice(0, 300);
  store[p].lastLatencyMs = latencyMs;
  store[p].detectedModels = Array.isArray(models) ? models.slice(0, 12) : [];
  writeAdminKeysFile(store);
}

function getEnvApiKey(name) {
  if (name === 'Google' || name === 'GOOGLE_API_KEY') {
    return process.env.GOOGLE_API_KEY || process.env.GEMINI_API_KEY || serverEnv.GOOGLE_API_KEY || serverEnv.GEMINI_API_KEY || '';
  }
  if (name === 'OpenAI' || name === 'OPENAI_API_KEY') {
    return process.env.OPENAI_API_KEY || serverEnv.OPENAI_API_KEY || '';
  }
  return process.env[name] || serverEnv[name] || '';
}

function getAdminDecryptedKey(name) {
  const p = (name === 'Google' || name === 'GOOGLE_API_KEY') ? 'Google' : (name === 'OpenAI' || name === 'OPENAI_API_KEY') ? 'OpenAI' : null;
  if (!p) return '';
  const entry = readAdminKeysFile()[p];
  if (!entry?.cipher) return '';
  try {
    return decryptSecret(entry.cipher);
  } catch {
    return '';
  }
}

export function getApiKey(name) {
  return getEnvApiKey(name) || getAdminDecryptedKey(name) || '';
}

export function getProviderKeyMeta() {
  const store = readAdminKeysFile();
  const build = (p) => {
    const envVal = getEnvApiKey(p);
    const adminEntry = store[p] || {};
    const adminVal = getAdminDecryptedKey(p);
    const activeVal = envVal || adminVal;
    return {
      configured: Boolean(activeVal),
      source: envVal ? 'env' : (adminVal ? 'admin' : 'none'),
      masked: activeVal ? maskKey(activeVal) : '',
      updatedAt: adminEntry.updatedAt || null,
      verifiedAt: adminEntry.verifiedAt || null,
      lastStatus: adminEntry.lastStatus || (activeVal ? 'saved_unverified' : 'unconfigured'),
      lastError: adminEntry.lastError || null,
      lastLatencyMs: adminEntry.lastLatencyMs ?? null,
      detectedModels: adminEntry.detectedModels || [],
      models: adminEntry.models || {},
      isServerless
    };
  };
  return {
    OpenAI: build('OpenAI'),
    Google: build('Google'),
    isServerless
  };
}

export function getProviderConnectionStatus() {
  const openaiKey = getApiKey('OpenAI');
  const googleKey = getApiKey('Google');
  const meta = getProviderKeyMeta();
  const oaModels = meta.OpenAI.models || {};
  const ggModels = meta.Google.models || {};
  return {
    OpenAI: {
      configured: Boolean(openaiKey),
      source: meta.OpenAI.source,
      masked: meta.OpenAI.masked,
      liveVerified: Boolean(meta.OpenAI.verifiedAt),
      verifiedAt: meta.OpenAI.verifiedAt,
      mode: openaiKey ? (meta.OpenAI.verifiedAt ? 'live_verified' : 'configured_unverified') : 'unconfigured',
      textModel: oaModels.textModel || process.env.TEXT_MODEL || serverEnv.TEXT_MODEL || 'gpt-4.1-mini',
      imageModel: oaModels.imageModel || process.env.IMAGE_MODEL || serverEnv.IMAGE_MODEL || 'gpt-image-1.5',
      voiceModel: oaModels.voiceModel || process.env.TTS_MODEL || serverEnv.TTS_MODEL || 'gpt-4o-mini-tts',
      deprecatedReplaced: true,
      priceCheckedDate: '2026-12-19',
      missingReason: openaiKey ? null : 'OPENAI_API_KEY 환경변수 또는 어드민 키가 설정되지 않았습니다.'
    },
    Google: {
      configured: Boolean(googleKey),
      source: meta.Google.source,
      masked: meta.Google.masked,
      liveVerified: Boolean(meta.Google.verifiedAt),
      verifiedAt: meta.Google.verifiedAt,
      mode: googleKey ? (meta.Google.verifiedAt ? 'live_verified' : 'configured_unverified') : 'unconfigured',
      textModel: ggModels.textModel || process.env.GEMINI_TEXT_MODEL || serverEnv.GEMINI_TEXT_MODEL || 'gemini-2.5-flash',
      imageModel: ggModels.imageModel || process.env.GEMINI_IMAGE_MODEL || serverEnv.GEMINI_IMAGE_MODEL || 'imagen-4.0-generate-001',
      videoModel: ggModels.videoModel || process.env.VIDEO_MODEL || serverEnv.VIDEO_MODEL || 'gemini-omni-1.2-flash',
      videoFallbackModel: process.env.VIDEO_FALLBACK_MODEL || serverEnv.VIDEO_FALLBACK_MODEL || 'veo-2.0-generate-001',
      voiceModel: ggModels.voiceModel || process.env.VOICE_MODEL || serverEnv.VOICE_MODEL || 'gemini-2.5-flash',
      deprecatedReplaced: true,
      priceCheckedDate: '2026-12-19',
      missingReason: googleKey ? null : 'GOOGLE_API_KEY 또는 어드민 키가 설정되지 않았습니다.'
    },
    OAuthMeta: {
      configured: Boolean((process.env.OAUTH_META_CLIENT_ID || serverEnv.OAUTH_META_CLIENT_ID) && (process.env.OAUTH_META_CLIENT_SECRET || serverEnv.OAUTH_META_CLIENT_SECRET))
    },
    OAuthGoogle: {
      configured: Boolean((process.env.OAUTH_GOOGLE_CLIENT_ID || serverEnv.OAUTH_GOOGLE_CLIENT_ID) && (process.env.OAUTH_GOOGLE_CLIENT_SECRET || serverEnv.OAUTH_GOOGLE_CLIENT_SECRET))
    }
  };
}
