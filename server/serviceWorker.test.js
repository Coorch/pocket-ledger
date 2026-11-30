import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { expect, it, vi } from 'vitest';

const script = readFileSync(new URL('../public/sw.js', import.meta.url), 'utf8');
const origin = 'https://ledger.test';
it.each([
  [origin + '/app.js', true, 'basic', true, true],
  [origin + '/missing', false, 'basic', true, false],
  [origin + '/redirect', true, 'cors', true, false],
  ['https://other.test/icon', true, 'basic', false, false],
  [origin + '/api/sync', true, 'basic', false, false],
])('GET %s，ok=%s，type=%s', async (url, ok, type, handled, cached) => {
  const listeners = {};
  const put = vi.fn();
  const response = { ok, type, clone: () => ({}) };
  runInNewContext(script, {
    URL, self: { location: { origin }, addEventListener: (name, fn) => { listeners[name] = fn; } },
    fetch: async () => response, caches: { open: async () => ({ put }) },
  });
  const respondWith = vi.fn();
  const writes = [];
  listeners.fetch({ request: { url, method: 'GET' }, respondWith, waitUntil: promise => writes.push(promise) });
  if (handled) expect(await respondWith.mock.calls[0][0]).toBe(response);
  else expect(respondWith).not.toHaveBeenCalled();
  await Promise.all(writes);
  expect(put).toHaveBeenCalledTimes(cached ? 1 : 0);
});
