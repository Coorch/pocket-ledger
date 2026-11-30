import { afterEach, expect, it, vi } from 'vitest';
import { generateId } from './id';

afterEach(() => vi.unstubAllGlobals());
const v4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

it('优先使用原生 UUID', () => {
  const id = '12345678-1234-4234-9234-0123456789ab';
  vi.stubGlobal('crypto', { randomUUID: () => id });
  expect(generateId()).toBe(id);
});
it('HTTP 环境使用随机字节并正确设置版本和 variant', () => {
  vi.stubGlobal('crypto', { getRandomValues: (bytes: Uint8Array) => bytes.fill(255) });
  expect(generateId()).toBe('ffffffff-ffff-4fff-bfff-ffffffffffff');
});
it('缺少 Web Crypto 仍可生成不同的 v4 UUID', () => {
  vi.stubGlobal('crypto', undefined);
  const ids = Array.from({ length: 20 }, generateId);
  expect(ids.every(id => v4.test(id))).toBe(true);
  expect(new Set(ids).size).toBe(ids.length);
});
