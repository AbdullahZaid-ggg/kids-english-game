import test from 'node:test';
import assert from 'node:assert/strict';
import { getAIConfigStatus, generateKidContent } from '../server/aiProvider.js';

test('getAIConfigStatus reports disabled when keys are empty and never leaks keys', () => {
  const prevProvider = process.env.AI_PROVIDER;
  const prevGemini = process.env.GEMINI_API_KEY;
  const prevNvidia = process.env.NVIDIA_API_KEY;

  process.env.AI_PROVIDER = 'gemini';
  process.env.GEMINI_API_KEY = '';
  process.env.NVIDIA_API_KEY = '';

  const status = getAIConfigStatus();
  assert.equal(status.aiEnabled, false);
  assert.equal(status.provider, 'gemini');
  assert.equal(JSON.stringify(status).includes('AIza'), false);

  process.env.AI_PROVIDER = 'nvidia';
  process.env.NVIDIA_API_KEY = 'nvapi-dummy-secret-test';
  const statusNvidia = getAIConfigStatus();
  assert.equal(statusNvidia.aiEnabled, true);
  assert.equal(statusNvidia.provider, 'nvidia');
  assert.equal(JSON.stringify(statusNvidia).includes('nvapi-dummy-secret-test'), false);

  process.env.AI_PROVIDER = prevProvider ?? '';
  process.env.GEMINI_API_KEY = prevGemini ?? '';
  process.env.NVIDIA_API_KEY = prevNvidia ?? '';
});

test('generateKidContent throws AI_DISABLED when no key is configured', async () => {
  const prevGemini = process.env.GEMINI_API_KEY;
  const prevProvider = process.env.AI_PROVIDER;
  process.env.AI_PROVIDER = 'gemini';
  process.env.GEMINI_API_KEY = '';

  await assert.rejects(
    () => generateKidContent({ level: 1, topic: 'Animals' }),
    (err) => err && err.code === 'AI_DISABLED'
  );

  process.env.AI_PROVIDER = prevProvider ?? '';
  process.env.GEMINI_API_KEY = prevGemini ?? '';
});
