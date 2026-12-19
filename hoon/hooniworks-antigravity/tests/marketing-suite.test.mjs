import assert from 'node:assert/strict';
import os from 'node:os';
import fs from 'node:fs';
import path from 'node:path';
import { createHooniServer } from '../src/server/app-server.mjs';
import { HooniDatabase } from '../src/server/db.mjs';
import { getProviderConnectionStatus } from '../src/server/config.mjs';
import { applyPronunciationDict } from '../src/server/providers.mjs';
import { normalizeProductUrl } from '../src/server/product-importer.mjs';
import { buildZipBuffer } from '../src/server/zip-builder.mjs';

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'hw-marketing-test-'));
const dbFile = path.join(tmpDir, 'db.json');
const db = new HooniDatabase(dbFile);
const server = createHooniServer(db);

await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const { port } = server.address();
const baseUrl = `http://127.0.0.1:${port}`;

async function api(urlPath, { method = 'GET', body, user = 'user-jh', headers = {}, raw = false } = {}) {
  const res = await fetch(`${baseUrl}${urlPath}`, {
    method,
    headers: {
      'X-Hooni-User': user,
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...headers
    },
    body: body !== undefined ? JSON.stringify(body) : undefined
  });
  if (raw) return { status: res.status, buffer: Buffer.from(await res.arrayBuffer()), headers: res.headers };
  const data = await res.json();
  return { status: res.status, data };
}

try {
  // 1. Deprecated models replaced
  const status = getProviderConnectionStatus();
  assert.notEqual(status.OpenAI.imageModel, 'dall-e-3', 'dall-e-3 must be replaced');
  assert.notEqual(status.Google.imageModel, 'imagen-3.0-generate-002', 'imagen-3.0-generate-002 must be replaced');
  assert.notEqual(status.Google.videoModel, 'imagen-3.0-generate-002', 'videoModel must not be an image model');
  assert.equal(status.OpenAI.deprecatedReplaced, true);
  assert.equal(status.Google.deprecatedReplaced, true);

  // 2. Pronunciation dict works accurately
  assert.equal(
    applyPronunciationDict('지금 120PIE&COFFEE를 만나보세요', { '120PIE&COFFEE': '백이십파이앤커피' }),
    '지금 백이십파이앤커피를 만나보세요'
  );

  // 3. URL normalization & SSRF blocking
  assert.throws(() => normalizeProductUrl('http://127.0.0.1/admin'), /사설|내부/);
  assert.throws(() => normalizeProductUrl('http://169.254.169.254/latest/meta-data'), /사설|내부/);
  assert.throws(() => normalizeProductUrl('http://localhost/secret'), /내부|로컬/);
  assert.throws(() => normalizeProductUrl('http://example.com:8080/secret'), /포트/);
  assert.throws(() => normalizeProductUrl('https://user:pass@example.com/item'), /인증/);
  assert.equal(
    normalizeProductUrl('https://example.com/item?id=42&utm_source=test&fbclid=abc#frag'),
    'https://example.com/item?id=42'
  );

  // 4. ZIP builder emits valid PK archive
  const z = buildZipBuffer([{ name: 'index.html', data: '<h1>hi</h1>' }, { name: 'manifest.json', data: '{}' }]);
  assert.equal(z.subarray(0, 2).toString('ascii'), 'PK');
  assert.ok(z.length > 50);

  // 5. Create workspace
  const wsRes = await api('/api/workspaces', {
    method: 'POST',
    body: { id: 'ws-mk-test', name: '테스트 브랜드', category: '음식·음료', color: '#f29a1f' }
  });
  assert.equal(wsRes.status, 201);
  const wsId = wsRes.data.workspace.id;

  // 6. Capabilities honest reporting
  const capRes = await api(`/api/workspaces/${wsId}/marketing/capabilities`);
  assert.equal(capRes.status, 200);
  assert.equal(capRes.data.ok, true);
  assert.equal(typeof capRes.data.ffmpeg.available, 'boolean');
  assert.ok(capRes.data.resolutionMatrix['9:16']['1080p'][0] === 1080);

  // 7. Templates gallery (12 detail, 30 video, 12 industries)
  const dtTpl = await api(`/api/workspaces/${wsId}/marketing/templates?kind=detail`);
  assert.equal(dtTpl.status, 200);
  assert.equal(dtTpl.data.totalAll, 12);

  const vdTpl = await api(`/api/workspaces/${wsId}/marketing/templates?kind=video`);
  assert.equal(vdTpl.status, 200);
  assert.equal(vdTpl.data.totalAll, 30);
  assert.equal(vdTpl.data.industries.length, 12);

  // 8. Product import (SSRF blocked URL returns 422, manual text fallback succeeds)
  const ssrfRes = await api(`/api/workspaces/${wsId}/marketing/imports`, {
    method: 'POST',
    body: { url: 'http://127.0.0.1:8080/internal' }
  });
  assert.equal(ssrfRes.status, 422);
  assert.equal(ssrfRes.data.ok, false);

  const manualImp = await api(`/api/workspaces/${wsId}/marketing/imports`, {
    method: 'POST',
    body: { rawText: '생 오렌지 착즙 주스 500ml. 물 한 방울 없이 오렌지만 담았습니다.' }
  });
  assert.equal(manualImp.status, 200);
  assert.equal(manualImp.data.ok, true);

  // 9. Detail Page create (20 sections) + optimistic locking + HTML & ZIP export
  const dpCreate = await api(`/api/workspaces/${wsId}/marketing/projects`, {
    method: 'POST',
    body: {
      kind: 'detail',
      title: '생 오렌지 착즙 주스',
      style: 'modern',
      settings: { lengthCount: 20 },
      productFields: { productName: '생 오렌지 착즙 주스', features: ['무가당', '냉장 배송'], price: '19,800원' }
    }
  });
  assert.equal(dpCreate.status, 201);
  const dp = dpCreate.data.project;
  assert.equal(dp.nodes.length, 20);
  assert.equal(dp.style, 'modern');

  // Optimistic lock conflict returns 409
  const conflictRes = await api(`/api/workspaces/${wsId}/marketing/projects/${dp.projectId}`, {
    method: 'PATCH',
    body: { expectedVersion: 999, title: '충돌 테스트' }
  });
  assert.equal(conflictRes.status, 409);

  // HTML export
  const htmlExp = await api(`/api/workspaces/${wsId}/marketing/projects/${dp.projectId}/export`, {
    method: 'POST',
    body: { variant: 'html' }
  });
  assert.equal(htmlExp.status, 200);
  const htmlFile = await api(htmlExp.data.downloadUrl, { raw: true });
  assert.equal(htmlFile.status, 200);
  const htmlText = htmlFile.buffer.toString('utf8');
  assert.ok(htmlText.includes('Pretendard'));
  assert.ok(htmlText.includes('생 오렌지 착즙 주스'));
  assert.ok(!htmlText.includes('OPENAI_API_KEY'));

  // ZIP export
  const zipExp = await api(`/api/workspaces/${wsId}/marketing/projects/${dp.projectId}/export`, {
    method: 'POST',
    body: { variant: 'zip' }
  });
  assert.equal(zipExp.status, 200);
  const zipFile = await api(zipExp.data.downloadUrl, { raw: true });
  assert.equal(zipFile.status, 200);
  assert.equal(zipFile.buffer.subarray(0, 2).toString('ascii'), 'PK');

  // 10. Ad Video create (9:16, 30s) + pronunciation save + SRT export
  const avCreate = await api(`/api/workspaces/${wsId}/marketing/projects`, {
    method: 'POST',
    body: {
      kind: 'video',
      title: '120PIE&COFFEE 도입 광고',
      settings: { aspectRatio: '9:16', durationSec: 30, pronunciation: { '120PIE&COFFEE': '백이십파이앤커피' } }
    }
  });
  assert.equal(avCreate.status, 201);
  const av = avCreate.data.project;
  assert.equal(av.nodes.length, 6);
  assert.equal(av.nodes[av.nodes.length - 1].outFrame, 900);

  const srtExp = await api(`/api/workspaces/${wsId}/marketing/projects/${av.projectId}/export`, {
    method: 'POST',
    body: { variant: 'srt' }
  });
  assert.equal(srtExp.status, 200);
  const srtFile = await api(srtExp.data.downloadUrl, { raw: true });
  assert.ok(srtFile.buffer.toString('utf8').includes('00:00:00,000 -->'));

  // 11. Preset save/load
  const presetPut = await api(`/api/workspaces/${wsId}/marketing/presets`, {
    method: 'PUT',
    body: { defaultUsp: '120겹 수제 파이', pronunciation: { '120PIE&COFFEE': '백이십파이앤커피' } }
  });
  assert.equal(presetPut.status, 200);
  const presetGet = await api(`/api/workspaces/${wsId}/marketing/presets`);
  assert.equal(presetGet.data.preset.defaultUsp, '120겹 수제 파이');

  // 12. Real API job fails honestly (no fake success) when keys are unset
  if (!process.env.OPENAI_API_KEY && !process.env.GOOGLE_API_KEY && !process.env.GEMINI_API_KEY) {
    const failJob = await api(`/api/workspaces/${wsId}/marketing/projects/${dp.projectId}/jobs`, {
      method: 'POST',
      headers: { 'Idempotency-Key': 'test-key-1' },
      body: { action: 'plan' }
    });
    assert.equal(failJob.status, 400);
    assert.equal(failJob.data.code, 'MISSING_API_KEY');
  }

  console.log('PASS: marketing-suite (models, pronunciation, SSRF, ZIP/HTML/SRT export, 20-section detail, 30s/900-frame ad video, 409 lock, honest capability errors).');
} finally {
  server.close();
  fs.rmSync(tmpDir, { recursive: true, force: true });
}
