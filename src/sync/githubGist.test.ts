import { afterEach, expect, it, vi } from 'vitest';
import { testGithubGistConnection } from './githubGist';

afterEach(() => vi.unstubAllGlobals());
it.each([['', '/gists?per_page=1'], ['abc', '/gists/abc']])('测试连接只读取指定资源 %s', async (id, path) => {
  const fetch = vi.fn().mockResolvedValue(Response.json({}));
  vi.stubGlobal('fetch', fetch);
  await testGithubGistConnection(' test ', id);
  expect(fetch).toHaveBeenCalledTimes(1);
  expect(fetch.mock.calls[0][0]).toBe('https://api.github.com' + path);
  expect(fetch.mock.calls[0][1].method ?? 'GET').toBe('GET');
  expect(fetch.mock.calls[0][1].headers.Authorization).toBe('Bearer test');
});
it('测试连接显示鉴权失败', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(null, { status: 401 })));
  await expect(testGithubGistConnection('invalid', 'abc')).rejects.toThrow('Token 无效');
});
