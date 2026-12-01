import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { readConfig } from '../../apps/worker/src/config';
import { tokenMeAdapter } from '../../apps/worker/src/providers';

/**
 * ทดสอบ contract จริงกับ TokenMe — ข้ามโดยอัตโนมัติ เว้นแต่ตั้ง TOKENME_LIVE=1
 * อ่าน credential จาก apps/worker/.dev.vars (ไม่ commit) เท่านั้น ไม่ใช้ secret จาก CI
 * รันด้วย: TOKENME_LIVE=1 npx vitest run tests/live/tokenme.live.test.ts
 */
function readDevVars(): Record<string, string> {
  try {
    return Object.fromEntries(readFileSync(new URL('../../apps/worker/.dev.vars', import.meta.url), 'utf8')
      .split('\n').filter(line => line.includes('=') && !line.trimStart().startsWith('#'))
      .map(line => [line.slice(0, line.indexOf('=')).trim(), line.slice(line.indexOf('=') + 1).trim()]));
  } catch {
    return {};
  }
}

const vars = readDevVars();
const live = process.env.TOKENME_LIVE === '1' && Boolean(vars.TOKENME_API_KEY);

describe.skipIf(!live)('TokenMe live contract', () => {
  it('creates a chat completion through our adapter with a real key', async () => {
    const config = readConfig({...vars, AI_ENABLED: 'true'});
    expect(config.ai.providers.tokenme.apiKey).toBeTruthy();
    const job = await tokenMeAdapter.createJob({prompt: 'ตอบเป็นตัวเลขเท่านั้น: 2+3', maxTokens: 16}, config.ai.providers.tokenme);
    expect(job.status).toBe('succeeded');
    expect(job.remoteId).toMatch(/^chatcmpl-/);
    expect(typeof job.units).toBe('number');
    console.log('live TokenMe:', JSON.stringify({id: job.remoteId, units: job.units, output: job.output?.slice(0, 120)}));
  }, 60000);
});
